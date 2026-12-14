import { setImmediate } from "node:timers/promises";
import type { StackDiagnostics, StackResourceTracker } from "@guardian/end-to-end-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startLocalStack, stopLocalStack } from "./index";

const mocks = vi.hoisted(() => ({
    startNetwork: vi.fn(),
    startMock: vi.fn(),
    startRestorer: vi.fn(),
    waitForRestorerExit: vi.fn(),
    startNginx: vi.fn(),
    startLocalStack: vi.fn(),
    removeFailedContainer: vi.fn(),
    writeMetadata: vi.fn(),
    clearMetadata: vi.fn(),
}));

const healthPath = vi.hoisted(() => "/management/healthcheck");

vi.mock("testcontainers", () => ({
    Network: class { start = mocks.startNetwork; },
    getContainerRuntimeClient: async () => ({
        container: { dockerode: { getContainer: () => ({ wait: mocks.waitForRestorerExit }) } },
    }),
}));

vi.mock("@guardian/end-to-end-testing", async (importOriginal) => ({
    ...await importOriginal<typeof import("@guardian/end-to-end-testing")>(),
    createTrackedContainerStarter: (resources: StackResourceTracker) =>
        (name: string, container: { start(): Promise<{ stop(): Promise<unknown> }> }) =>
            resources.startContainer(name, () => container.start(), mocks.removeFailedContainer),
}));

vi.mock("./containers", () => {
    const container = (start: typeof mocks.startMock) => () => ({ start });
    return {
        MOCK_API_PORT: 8080,
        RESTORER_PORT: 9000,
        RESTORER_HEALTH_PATH: healthPath,
        localStackContainer: container(mocks.startLocalStack),
        mockApiContainer: container(mocks.startMock),
        nginxContainer: container(mocks.startNginx),
        restorerContainer: container(mocks.startRestorer),
    };
});
vi.mock("./docker", () => ({ buildStackImages: async () => ({ mockApi: {}, nginx: {} }) }));
vi.mock("./seed-s3", () => ({ seedS3: async () => { } }));
vi.mock("../shared-stack", () => ({
    writeSharedStackInfo: mocks.writeMetadata,
    clearSharedStackInfo: mocks.clearMetadata,
}));

function deferred<Result>() {
    let resolve!: (value: Result) => void;
    const promise = new Promise<Result>((complete) => { resolve = complete; });
    return { promise, resolve };
}

const diagnostics: StackDiagnostics = {
    runId: "test-run",
    directory: "diagnostics",
    live: false,
    recordStep: async (_name, action) => action(),
    log: vi.fn(),
    error: vi.fn(),
    capture: vi.fn(),
    createExtraLogDirectory: vi.fn(),
    addSecrets: vi.fn(),
    flush: vi.fn(),
};

const stopNetwork = vi.fn();
const stopLocalStackContainer = vi.fn();
const stopMock = vi.fn();
const stopNginx = vi.fn();
const stopRestorer = vi.fn();
const start = (signal?: AbortSignal) => startLocalStack("test-root", { diagnostics, signal });

beforeEach(() => {
    vi.resetAllMocks();
    mocks.startNetwork.mockResolvedValue({ stop: stopNetwork });
    mocks.startLocalStack.mockResolvedValue({ stop: stopLocalStackContainer });
    mocks.startRestorer.mockResolvedValue({
        stop: stopRestorer, getId: () => "restorer", getHost: () => "localhost", getMappedPort: () => 9001,
    });
    mocks.waitForRestorerExit.mockImplementation(({ abortSignal }: { abortSignal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
            abortSignal.addEventListener("abort", () => reject(abortSignal.reason), { once: true });
        }));
    mocks.startMock.mockResolvedValue({ stop: stopMock, getHost: () => "localhost", getMappedPort: () => 8080 });
    mocks.startNginx.mockResolvedValue({ stop: stopNginx, getHost: () => "localhost", getMappedPort: () => 9000 });
    vi.stubEnv("TESTCONTAINERS_HOST_OVERRIDE", "localhost");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith(healthPath)
        ? new Response(null, { status: 200 })
        : new Response(null, { status: 302, headers: { "set-cookie": "gutoolsAuth-assym=test" } })));
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe("Restorer stack", () => {
    it("waits for a pending container to start, cleans it up, and preserves the original startup error", async () => {
        const lateStart = deferred<{ stop: ReturnType<typeof vi.fn> }>();
        const failure = new Error("application failed readiness");
        mocks.startMock.mockReturnValue(lateStart.promise);
        mocks.startRestorer.mockRejectedValue(failure);
        mocks.removeFailedContainer.mockRejectedValue(new Error("cleanup also failed"));

        const result = start().catch((error: unknown) => error);

        await setImmediate();

        expect(mocks.startMock).toHaveBeenCalledOnce();
        expect(mocks.startRestorer).toHaveBeenCalledOnce();
        expect(mocks.removeFailedContainer).not.toHaveBeenCalled();
        expect(stopNetwork).not.toHaveBeenCalled();

        lateStart.resolve({ stop: stopMock });

        expect(await result).toBe(failure);
        expect(mocks.removeFailedContainer).toHaveBeenCalledOnce();
        expect(stopMock).toHaveBeenCalledOnce();
        expect(stopNetwork).toHaveBeenCalledOnce();
        expect(mocks.startNginx).not.toHaveBeenCalled();
        expect(mocks.writeMetadata).not.toHaveBeenCalled();
    });

    it("attempts all container stops in parallel and removes the network last, even if a stop fails", async () => {
        const pendingStop = deferred<void>();
        stopMock.mockReturnValue(pendingStop.promise);
        stopRestorer.mockRejectedValue(new Error("stop failed"));
        const stack = await start();
        expect(mocks.waitForRestorerExit).toHaveBeenCalledExactlyOnceWith({ abortSignal: expect.objectContaining({ aborted: true }) });
        const cleanup = stopLocalStack(stack).catch((error: unknown) => error);

        await setImmediate();
        const containerStops = [stopLocalStackContainer, stopMock, stopNginx, stopRestorer];
        for (const stop of containerStops) expect(stop).toHaveBeenCalledOnce();
        expect(stopNetwork).not.toHaveBeenCalled();
        expect(mocks.clearMetadata).not.toHaveBeenCalled();

        pendingStop.resolve();

        expect(await cleanup).toBeInstanceOf(Error);
        await expect(stopLocalStack(stack)).rejects.toThrow("Stack cleanup failed");
        for (const stop of containerStops) expect(stop).toHaveBeenCalledOnce();
        expect(stopNetwork).toHaveBeenCalledOnce();
        expect(mocks.clearMetadata).toHaveBeenCalledExactlyOnceWith("test-root", "test-run");
        expect(diagnostics.flush).toHaveBeenCalledOnce();
    });

    it("cancels the Restorer readiness check and stops its container on interruption", async () => {
        const controller = new AbortController();
        const healthCheck = deferred<AbortSignal | null | undefined>();
        vi.mocked(fetch).mockImplementationOnce((_url, options) => {
            const signal = options?.signal;
            healthCheck.resolve(signal);
            return new Promise<Response>((_resolve, reject) => {
                signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
            });
        });

        const result = start(controller.signal).catch((error: unknown) => error);
        const requestSignal = await healthCheck.promise;
        const reason = new Error("interrupted during readiness");
        controller.abort(reason);

        expect(requestSignal?.aborted).toBe(true);
        expect(await result).toBe(reason);
        expect(fetch).toHaveBeenCalledExactlyOnceWith(`http://localhost:9001${healthPath}`, expect.any(Object));
        expect(stopRestorer).toHaveBeenCalledOnce();
        expect(stopNetwork).toHaveBeenCalledOnce();
        expect(mocks.startNginx).not.toHaveBeenCalled();
        expect(mocks.writeMetadata).not.toHaveBeenCalled();
    });

    it.each([
        { outcome: { StatusCode: 42 }, message: "Restorer container exited with status 42 during startup" },
        { outcome: { StatusCode: 0, Error: { Message: "daemon wait failed" } }, message: "Docker wait failed for Restorer: daemon wait failed" },
        { outcome: {}, message: "Docker wait did not report a Restorer exit status" },
        { outcome: new Error("Docker connection closed"), message: "Docker connection closed" },
    ])("reports $message and cleans up before readiness", async ({ outcome, message }) => {
        const healthCheck = deferred<void>();
        mocks.waitForRestorerExit.mockImplementationOnce(async () => {
            await healthCheck.promise;
            if (outcome instanceof Error) throw outcome;
            return outcome;
        });
        vi.mocked(fetch).mockImplementationOnce(async () => {
            healthCheck.resolve();
            return new Response(null, { status: 503 });
        });

        await expect(start()).rejects.toThrow(message);
        expect(fetch).toHaveBeenCalledOnce();
        expect(stopRestorer).toHaveBeenCalledOnce();
        expect(stopNetwork).toHaveBeenCalledOnce();
        expect(mocks.startNginx).not.toHaveBeenCalled();
        expect(mocks.writeMetadata).not.toHaveBeenCalled();
    });

    it("cleans up on interruption without publishing metadata", async () => {
        const controller = new AbortController();
        const earlyStart = deferred<void>();
        mocks.startLocalStack.mockImplementation(async () => {
            await earlyStart.promise;
            return { stop: stopMock };
        });
        const result = start(controller.signal).catch((error: unknown) => error);
        await setImmediate();
        expect(mocks.startLocalStack).toHaveBeenCalledOnce();

        const reason = new Error("interrupted");
        controller.abort(reason);
        earlyStart.resolve();

        expect(await result).toBe(reason);
        expect(stopMock).toHaveBeenCalledOnce();
        expect(stopNetwork).toHaveBeenCalledOnce();
        expect(mocks.startRestorer).not.toHaveBeenCalled();
        expect(mocks.writeMetadata).not.toHaveBeenCalled();
    });
});
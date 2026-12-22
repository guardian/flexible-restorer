import { setImmediate } from "node:timers/promises";
import type { ContainerExitWatchOptions, HttpReadinessOptions, StackDiagnostics, StackResourceTracker } from "@guardian/end-to-end-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startLocalStack, stopLocalStack } from "./index";

const mocks = vi.hoisted(() => ({
    startNetwork: vi.fn(),
    startMock: vi.fn(),
    startRestorer: vi.fn(),
    waitForHttpReady: vi.fn(),
    withContainerExitWatch: vi.fn(),
    startChekov: vi.fn(),
    startOidcProvider: vi.fn(),
    startLocalStack: vi.fn(),
    removeFailedContainer: vi.fn(),
    writeMetadata: vi.fn(),
    clearMetadata: vi.fn(),
}));

const healthPath = vi.hoisted(() => "/management/healthcheck");
const restorerUrl = vi.hoisted(() => "https://restorer.local.dev-gutools.co.uk");

vi.mock("node:child_process", async (importOriginal) => ({
    ...await importOriginal<typeof import("node:child_process")>(),
    execFileSync: () => "/mkcert-root\n",
}));

vi.mock("testcontainers", () => ({
    Network: class { start = mocks.startNetwork; },
}));

vi.mock("@guardian/end-to-end-testing", async (importOriginal) => ({
    ...await importOriginal<typeof import("@guardian/end-to-end-testing")>(),
    waitForHttpReady: mocks.waitForHttpReady,
    withContainerExitWatch: mocks.withContainerExitWatch,
    createTrackedContainerStarter: (resources: StackResourceTracker) =>
        (name: string, container: { start(): Promise<{ stop(): Promise<unknown> }> }) =>
            resources.startContainer(name, () => container.start(), mocks.removeFailedContainer),
}));

vi.mock("./containers", () => {
    const container = (start: typeof mocks.startMock) => () => ({ start });
    return {
        MOCK_API_URL: "https://mock-flexible-api.local.dev-gutools.co.uk",
        RESTORER_URL: restorerUrl,
        RESTORER_HEALTH_PATH: healthPath,
        RESTORER_PORT: 9000,
        chekovContainer: container(mocks.startChekov),
        localStackContainer: container(mocks.startLocalStack),
        mockApiContainer: container(mocks.startMock),
        oidcProviderContainer: container(mocks.startOidcProvider),
        restorerContainer: container(mocks.startRestorer),
    };
});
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
const stopChekov = vi.fn();
const stopOidcProvider = vi.fn();
const stopRestorer = vi.fn();
const start = (signal?: AbortSignal) => startLocalStack("test-root", { diagnostics, signal });

beforeEach(() => {
    vi.resetAllMocks();
    mocks.startNetwork.mockResolvedValue({ stop: stopNetwork });
    mocks.startLocalStack.mockResolvedValue({ stop: stopLocalStackContainer });
    mocks.startRestorer.mockResolvedValue({
        stop: stopRestorer, getId: () => "restorer", getHost: () => "localhost", getMappedPort: () => 9001,
    });
    mocks.waitForHttpReady.mockResolvedValue(undefined);
    mocks.withContainerExitWatch.mockImplementation((_container, { signal }: ContainerExitWatchOptions, run: (signal: AbortSignal) => Promise<void>) => run(signal));
    mocks.startMock.mockResolvedValue({ stop: stopMock });
    mocks.startChekov.mockResolvedValue({ stop: stopChekov });
    mocks.startOidcProvider.mockResolvedValue({ stop: stopOidcProvider });
    vi.stubEnv("TESTCONTAINERS_HOST_OVERRIDE", "localhost");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, {
        status: 302,
        headers: { "set-cookie": "gutoolsAuth-assym=test" },
    })));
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
        expect(mocks.writeMetadata).not.toHaveBeenCalled();
    });

    it("attempts all container stops in parallel and removes the network last, even if a stop fails", async () => {
        const pendingStop = deferred<void>();
        stopMock.mockReturnValue(pendingStop.promise);
        stopRestorer.mockRejectedValue(new Error("stop failed"));
        const stack = await start();
        const cleanup = stopLocalStack(stack).catch((error: unknown) => error);

        await setImmediate();
        const containerStops = [stopChekov, stopOidcProvider, stopLocalStackContainer, stopMock, stopRestorer];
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
        const healthCheck = deferred<HttpReadinessOptions>();
        mocks.waitForHttpReady.mockImplementationOnce((_url, options: HttpReadinessOptions) => {
            healthCheck.resolve(options);
            return new Promise<void>((_resolve, reject) => {
                options.signal.addEventListener("abort", () => reject(options.signal.reason), { once: true });
            });
        });

        const result = start(controller.signal).catch((error: unknown) => error);
        const options = await healthCheck.promise;
        const reason = new Error("interrupted during readiness");
        controller.abort(reason);

        expect(options.signal.aborted).toBe(true);
        expect(await result).toBe(reason);
        expect(mocks.withContainerExitWatch).toHaveBeenCalledOnce();
        expect(mocks.waitForHttpReady).toHaveBeenCalledExactlyOnceWith(`http://localhost:9001${healthPath}`, options);
        expect(options.timeoutMs).toBe(600_000);
        expect(options.acceptStatus?.(200)).toBe(true);
        expect(options.acceptStatus?.(204)).toBe(false);
        expect(stopRestorer).toHaveBeenCalledOnce();
        expect(stopNetwork).toHaveBeenCalledOnce();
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
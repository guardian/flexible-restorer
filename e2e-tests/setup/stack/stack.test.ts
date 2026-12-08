import { setImmediate } from "node:timers/promises";
import type { StackDiagnostics } from "@guardian/end-to-end-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startLocalStack, stopLocalStack } from "./index";

const mocks = vi.hoisted(() => ({
    startNetwork: vi.fn(),
    startMock: vi.fn(),
    startRestorer: vi.fn(),
    startNginx: vi.fn(),
    startLocalStack: vi.fn(),
    listContainers: vi.fn(),
    getContainer: vi.fn(),
    removeFailedContainer: vi.fn(),
    writeMetadata: vi.fn(),
    clearMetadata: vi.fn(),
}));

vi.mock("testcontainers", () => ({
    Network: class { start = mocks.startNetwork; },
    getContainerRuntimeClient: async () => ({
        container: {
            dockerode: {
                listContainers: mocks.listContainers,
                getContainer: mocks.getContainer,
            }
        },
    }),
}));

vi.mock("./containers", () => {
    const container = (start: typeof mocks.startMock) => () => ({
        withLogConsumer: vi.fn(),
        withLabels: (labels: Record<string, string>) => ({ start: () => start(labels) }),
    });
    return {
        MOCK_API_PORT: 8080,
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
    mocks.startRestorer.mockResolvedValue({ stop: stopRestorer });
    mocks.startMock.mockResolvedValue({ stop: stopMock, getHost: () => "localhost", getMappedPort: () => 8080 });
    mocks.startNginx.mockResolvedValue({ stop: stopNginx, getHost: () => "localhost", getMappedPort: () => 9000 });
    mocks.listContainers.mockResolvedValue([]);
    mocks.getContainer.mockReturnValue({ remove: mocks.removeFailedContainer });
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
        mocks.listContainers.mockResolvedValue([{ Id: "failed" }]);
        mocks.removeFailedContainer.mockRejectedValue(new Error("cleanup also failed"));

        const result = start().catch((error: unknown) => error);

        await setImmediate();

        expect(mocks.startMock).toHaveBeenCalledOnce();
        expect(mocks.startRestorer).toHaveBeenCalledOnce();
        expect(mocks.listContainers).not.toHaveBeenCalled();
        expect(stopNetwork).not.toHaveBeenCalled();

        lateStart.resolve({ stop: stopMock });

        expect(await result).toBe(failure);
        const [[labels]] = mocks.startRestorer.mock.calls;
        const label = Object.entries(labels).map(([key, value]) => `${key}=${value}`);
        expect(label).toEqual([expect.stringMatching(/^[^=]+=\S+$/)]);
        expect(mocks.listContainers).toHaveBeenCalledExactlyOnceWith({ all: true, filters: { label } });
        expect(mocks.getContainer).toHaveBeenCalledExactlyOnceWith("failed");
        expect(mocks.removeFailedContainer).toHaveBeenCalledExactlyOnceWith({ force: true, v: true });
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
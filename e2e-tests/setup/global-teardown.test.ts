import { setImmediate } from "node:timers/promises";
import { afterEach, expect, it, vi } from "vitest";
import globalSetup from "./global-setup";
import globalTeardown from "./global-teardown";
import { startLocalStack, stopLocalStack } from "./stack";

const logError = vi.hoisted(() => vi.fn());

vi.mock("@guardian/end-to-end-testing", () => ({ createStackDiagnostics: () => ({ error: logError }) }));
vi.mock("./shared-stack", () => ({ readSharedStackInfo: () => undefined }));
vi.mock("./stack", () => ({ startLocalStack: vi.fn(), stopLocalStack: vi.fn() }));

afterEach(() => vi.unstubAllEnvs());

it("waits for partial stack cleanup when startup is interrupted", async () => {
    vi.stubEnv("START_LOCAL_INFRA", "true");
    let finishCleanup!: () => void;
    const cleanup = new Promise<void>((resolve) => { finishCleanup = resolve; });
    vi.mocked(startLocalStack).mockImplementationOnce(async (_projectRoot, options) => {
        await cleanup;
        options?.signal?.throwIfAborted();
        throw new Error("Expected startup to be aborted");
    });

    const setup = expect(globalSetup()).rejects.toThrow("Local stack interrupted by SIGINT");
    process.emit("SIGINT", "SIGINT");
    const teardownFinished = vi.fn();
    const teardown = globalTeardown().then(teardownFinished);

    try {
        await setImmediate();
        expect(teardownFinished).not.toHaveBeenCalled();
    } finally {
        finishCleanup();
        await Promise.all([setup, teardown]);
    }

    expect(logError).toHaveBeenCalledWith("setup:stack", expect.objectContaining({
        message: "Local stack interrupted by SIGINT",
    }));
    expect(stopLocalStack).not.toHaveBeenCalled();
});
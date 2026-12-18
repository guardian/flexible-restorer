import { setImmediate } from "node:timers/promises";
import { afterEach, expect, it, vi } from "vitest";
import globalSetup from "./global-setup";
import globalTeardown from "./global-teardown";
import { checkSharedStack, readSharedStackInfo } from "./shared-stack";
import { startLocalStack, stopLocalStack } from "./stack";

const logError = vi.hoisted(() => vi.fn());

vi.mock("@guardian/end-to-end-testing", () => ({ createStackDiagnostics: () => ({ error: logError, log: vi.fn() }) }));
vi.mock("./shared-stack", () => ({ checkSharedStack: vi.fn(), readSharedStackInfo: vi.fn() }));
vi.mock("./stack", () => ({ startLocalStack: vi.fn(), stopLocalStack: vi.fn() }));

afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

it("refuses to replace a healthy stack whose signing key is missing", async () => {
    vi.stubEnv("CI", "");
    vi.stubEnv("START_LOCAL_INFRA", "true");
    vi.mocked(checkSharedStack).mockResolvedValueOnce("healthy");

    await expect(globalSetup()).rejects.toThrow("signing key is missing");
    expect(startLocalStack).not.toHaveBeenCalled();
});

it("requires a fresh stack in CI even if all endpoints are healthy", async () => {
    vi.stubEnv("CI", "true");
    vi.mocked(checkSharedStack).mockResolvedValueOnce("healthy");

    await expect(globalSetup()).rejects.toThrow("CI requires a fresh stack");
    expect(readSharedStackInfo).not.toHaveBeenCalled();
    expect(startLocalStack).not.toHaveBeenCalled();
});

it("waits for partial stack cleanup when startup is interrupted", async () => {
    vi.stubEnv("START_LOCAL_INFRA", "true");
    let finishCleanup!: () => void;
    vi.mocked(checkSharedStack).mockResolvedValueOnce("none");
    const cleanup = new Promise<void>((resolve) => { finishCleanup = resolve; });
    vi.mocked(startLocalStack).mockImplementationOnce(async (_projectRoot, options) => {
        await cleanup;
        options?.signal?.throwIfAborted();
        throw new Error("Expected startup to be aborted");
    });

    const setup = expect(globalSetup()).rejects.toThrow("Local stack interrupted by SIGINT");
    await setImmediate();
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
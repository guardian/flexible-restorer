import { setImmediate } from "node:timers/promises";
import { afterEach, expect, it, vi } from "vitest";
import { startLocalStack, stopLocalStack } from "./stack";

vi.mock("fs", () => ({ default: { mkdirSync: vi.fn() } }));
vi.mock("./stack", () => ({ startLocalStack: vi.fn(), stopLocalStack: vi.fn() }));
vi.mock("./pan-domain-cookie", () => ({ createPanDomainCookie: () => "cookie" }));

afterEach(() => vi.restoreAllMocks());

it("keeps handling SIGINT until dev stack cleanup finishes", async () => {
    const initialListeners = process.listenerCount("SIGINT");
    vi.spyOn(console, "log").mockImplementation(() => { });
    vi.spyOn(process.stdin, "resume").mockReturnThis();
    vi.spyOn(process.stdin, "pause").mockReturnThis();
    vi.mocked(startLocalStack, { partial: true }).mockResolvedValue({
        baseUrl: "https://restorer.local.dev-gutools.co.uk",
        panDomainPrivateKey: "key",
    });

    let finishCleanup!: () => void;
    const cleanup = new Promise<void>((resolve) => { finishCleanup = resolve; });
    vi.mocked(stopLocalStack).mockReturnValue(cleanup);

    await import("./dev.js");
    process.emit("SIGINT", "SIGINT");
    try {
        await setImmediate();
        expect(stopLocalStack).toHaveBeenCalledTimes(1);
        expect(process.listenerCount("SIGINT")).toBe(initialListeners + 1);
        process.emit("SIGINT", "SIGINT");
    } finally {
        finishCleanup();
        await setImmediate();
    }

    expect(stopLocalStack).toHaveBeenCalledTimes(1);
    expect(process.listenerCount("SIGINT")).toBe(initialListeners);
});
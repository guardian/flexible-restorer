import { afterEach, expect, it, vi } from "vitest";
import { checkSharedStack } from "./shared-stack";
import { stackUrls } from "./constants";

const stack = stackUrls();
const refused = () => new TypeError("fetch failed", {
    cause: Object.assign(new Error("connection refused"), { code: "ECONNREFUSED" }),
});

afterEach(() => vi.unstubAllGlobals());

it("does not reuse an otherwise healthy stack when LocalStack is down", async () => {
    vi.stubGlobal("fetch", vi.fn((url: URL) => url.origin === stack.localStackUrl
        ? Promise.reject(refused())
        : Promise.resolve(new Response(null, { status: 200 }))));

    await expect(checkSharedStack(new AbortController().signal)).rejects.toThrow("LocalStack: connection refused");
});

it("does not report an absent stack when one probe times out and the others refuse connections", async () => {
    vi.stubGlobal("fetch", vi.fn((url: URL) => Promise.reject(url.origin === stack.mockApiUrl
        ? new DOMException("The operation timed out", "TimeoutError")
        : refused())));

    await expect(checkSharedStack(new AbortController().signal)).rejects.toThrow("mock API: The operation timed out");
});
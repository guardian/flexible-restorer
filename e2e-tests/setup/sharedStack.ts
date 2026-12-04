import fs from "fs";
import path from "path";
import { randomUUID } from "node:crypto";

/**
 * Helpers for sharing a long-running local stack (started via
 * `mise run dev:local`) with the e2e tests.
 *
 * When `dev:local` boots, it writes the running stack's connection details to
 * a gitignored metadata file. The e2e fixture can then reuse that stack instead
 * of building images and booting fresh containers on every run, which makes the
 * inner dev loop much faster while iterating on tests.
 */

export type SharedStackInfo = {
    baseUrl: string;
    panDomainPrivateKey: string;
    mockApiUrl: string;
    runId?: string;
};

const SHARED_STACK_FILE = "tmp/e2e-local-stack.json";
const OWNER_READ_WRITE = 0o600;

function sharedStackFilePath(projectRoot: string): string {
    return path.join(projectRoot, SHARED_STACK_FILE);
}

export function writeSharedStackInfo(
    projectRoot: string,
    info: SharedStackInfo,
): void {
    const filePath = sharedStackFilePath(projectRoot);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const temporaryPath = `${filePath}.${randomUUID()}.tmp`;
    try {
        fs.writeFileSync(temporaryPath, JSON.stringify(info, null, 2), {
            encoding: "utf8",
            mode: OWNER_READ_WRITE,
            flag: "wx",
        });
        fs.renameSync(temporaryPath, filePath);
    } finally {
        fs.rmSync(temporaryPath, { force: true });
    }
}

export function clearSharedStackInfo(projectRoot: string, runId: string): void {
    if (readSharedStackInfo(projectRoot)?.runId === runId) {
        fs.rmSync(sharedStackFilePath(projectRoot), { force: true });
    }
}

export function readSharedStackInfo(
    projectRoot: string,
): SharedStackInfo | undefined {
    const filePath = sharedStackFilePath(projectRoot);

    try {
        const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
        if (
            parsed &&
            typeof parsed.baseUrl === "string" &&
            typeof parsed.panDomainPrivateKey === "string" &&
            typeof parsed.mockApiUrl === "string"
        ) {
            return parsed as SharedStackInfo;
        }
    } catch {
        // Treat a missing, corrupt or unreadable file as "no shared stack".
    }

    return undefined;
}

/**
 * Returns true if the given base URL responds to an HTTP request. Any HTTP
 * status (including 401/403 from auth) counts as reachable — we only care that
 * the stack is up and accepting connections.
 *
 * Retries a few times because a stack started with `mise run dev:local` runs Play
 * in dev mode (`sbt run`), which recompiles on the next request after a source
 * change. That first post-change request can take longer than a single attempt's
 * timeout, so a bare check would spuriously report the stack as down.
 */
export async function isStackReachable(
    baseUrl: string,
    { attemptTimeoutMs = 3000, attempts = 5 }: {
        attemptTimeoutMs?: number;
        attempts?: number;
    } = {},
): Promise<boolean> {
    for (let attempt = 0; attempt < attempts; attempt++) {
        try {
            await fetch(baseUrl, {
                method: "GET",
                redirect: "manual",
                signal: AbortSignal.timeout(attemptTimeoutMs),
            });
            return true;
        } catch {
            // Retry: a timeout here is most likely an in-progress recompile.
        }
    }
    return false;
}

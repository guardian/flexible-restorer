import fs from "fs";
import path from "path";
import { randomUUID } from "node:crypto";
import { stackUrls } from "./constants";

/**
 * Helpers for sharing a long-running local stack (started via
 * `mise run dev:local`) with the e2e tests.
 *
 * When `dev:local` boots, it writes the running stack's signing key to
 * a gitignored metadata file. The e2e fixture can then reuse that stack instead
 * of building images and booting fresh containers on every run, which makes the
 * inner dev loop much faster while iterating on tests.
 */

export type SharedStackInfo = {
    panDomainPrivateKey: string;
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
        if (typeof parsed?.panDomainPrivateKey === "string" && parsed.panDomainPrivateKey.length > 0) {
            return parsed as SharedStackInfo;
        }
    } catch {
        // Missing or unreadable credentials do not tell us whether the stack is running.
    }

    return undefined;
}

function connectionRefused(error: unknown): boolean {
    if (error instanceof AggregateError) {
        return error.errors.length > 0 && error.errors.every(connectionRefused);
    }
    return error instanceof Error && (
        ("code" in error && error.code === "ECONNREFUSED") || connectionRefused(error.cause)
    );
}

async function probeEndpoint(baseUrl: string, healthPath: string, signal: AbortSignal, attempts = 1) {
    let failure = "connection refused";
    let refused = true;
    for (let attempt = 0; attempt < attempts; attempt++) {
        signal.throwIfAborted();
        try {
            const response = await fetch(new URL(healthPath, baseUrl), {
                redirect: "manual",
                signal: AbortSignal.any([signal, AbortSignal.timeout(3_000)]),
            });
            await response.body?.cancel().catch(() => undefined);
            signal.throwIfAborted();
            if (response.status === 200) return { state: "healthy" as const };
            failure = `HTTP ${response.status}`;
        } catch (error) {
            signal.throwIfAborted();
            if (connectionRefused(error)) break;
            failure = error instanceof Error ? error.message : String(error);
        }
        refused = false;
    }
    return { state: refused ? "refused" as const : "unavailable" as const, failure };
}

export async function checkSharedStack(signal: AbortSignal): Promise<"healthy" | "none"> {
    const { baseUrl, mockApiUrl, localStackUrl } = stackUrls();
    const [restorer, mockApi, localStack] = await Promise.all([
        probeEndpoint(baseUrl, "/management/healthcheck", signal, 5),
        probeEndpoint(mockApiUrl, "/__admin/health", signal),
        probeEndpoint(localStackUrl, "/_localstack/health", signal),
    ]);
    if (restorer.state === "healthy" && mockApi.state === "healthy" && localStack.state === "healthy") return "healthy";
    if (restorer.state === "refused" && mockApi.state === "refused" && localStack.state === "refused") return "none";

    const failures = [
        restorer.state === "healthy" ? undefined : `Restorer via nginx: ${restorer.failure}`,
        mockApi.state === "healthy" ? undefined : `mock API: ${mockApi.failure}`,
        localStack.state === "healthy" ? undefined : `LocalStack: ${localStack.failure}`,
    ].filter(Boolean).join(", ");
    throw new Error(`Existing local stack is not healthy (${failures}). Wait for it or stop it before retrying.`);
}

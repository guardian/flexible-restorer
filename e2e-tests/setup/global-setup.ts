import { createStackDiagnostics, type StackDiagnostics } from "@guardian/end-to-end-testing";
import path from "path";
import { E2E_LOG_ROOT } from "./constants";
import {
    isStackReachable,
    readSharedStackInfo,
} from "./shared-stack";
import { startLocalStack, type LocalStack } from "./stack";
import { trackSetup } from "./state";

/**
 * Playwright global setup: boot a SINGLE local stack for the whole test run and
 * publish its connection details, so every worker reuses that one stack instead
 * of each booting its own in parallel.
 *
 * Behaviour:
 *   - If a stack started via `mise run dev:local` is already running, reuse it
 *     and leave its lifecycle to that process (we do not stop it in teardown).
 *   - Otherwise, only start a stack here when `START_LOCAL_INFRA` is set (as
 *     `mise run test` does). Without it, skip the run when no local stack is
 *     available rather than booting one. A stack
 *     started here is stopped by global teardown. Its details
 *     are written to the shared metadata file the worker fixture reads.
 */
async function prepareStack(signal: AbortSignal, diagnostics: StackDiagnostics): Promise<LocalStack | undefined> {
    const projectRoot = path.resolve(__dirname, "../..");

    const existing = readSharedStackInfo(projectRoot);
    if (existing && (await isStackReachable(existing.baseUrl))) {
        diagnostics.log(
            `Reusing already-running local stack at ${existing.baseUrl}; teardown will leave it running`,
        );
        return;
    }

    signal.throwIfAborted();
    const shouldStartInfra = process.env.START_LOCAL_INFRA === "true";
    if (!shouldStartInfra) {
        diagnostics.log(
            "[globalSetup] No local stack is running and START_LOCAL_INFRA is not set — skipping the test run.\n" +
            "  From the repository root, start a stack with `mise run dev:local` first, or run `mise run test` to boot one automatically.",
        );
        // Exit cleanly without running any tests
        // (and without global teardown trying to stop a stack we never owned).
        process.exit(0);
    }

    return startLocalStack(projectRoot, { diagnostics, signal });
}

export default async function globalSetup(): Promise<void> {
    const diagnostics = createStackDiagnostics(E2E_LOG_ROOT);
    const shutdown = new AbortController();
    const interrupt = (signal: NodeJS.Signals) => shutdown.abort(new Error(`Local stack interrupted by ${signal}`));
    process.on("SIGINT", interrupt);
    process.on("SIGTERM", interrupt);

    try {
        await trackSetup(prepareStack(shutdown.signal, diagnostics));
    } catch (error) {
        diagnostics.error("setup:stack", error);
        throw error;
    } finally {
        process.off("SIGINT", interrupt);
        process.off("SIGTERM", interrupt);
    }
}

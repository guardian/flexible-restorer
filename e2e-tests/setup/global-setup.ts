import { createStackDiagnostics, type StackDiagnostics } from "@guardian/end-to-end-testing";
import path from "path";
import { E2E_LOG_ROOT, stackUrls } from "./constants";
import {
    checkSharedStack,
    readSharedStackInfo,
} from "./shared-stack";
import { startLocalStack, type LocalStack } from "./stack";
import { trackSetup } from "./state";

/**
 * Probe before reading metadata. Reuse a healthy stack only outside CI and
 * with its signing key. If every probe gets a connection refusal, start a
 * stack only when START_LOCAL_INFRA is true; otherwise skip the run.
 * Fail on any other probe result.
 * Teardown stops only a stack started here.
 */
async function prepareStack(signal: AbortSignal, diagnostics: StackDiagnostics): Promise<LocalStack | undefined> {
    const projectRoot = path.resolve(__dirname, "../..");

    if (await checkSharedStack(signal) === "healthy") {
        if (process.env.CI) throw new Error("A healthy Restorer stack is already running. CI requires a fresh stack.");
        if (!readSharedStackInfo(projectRoot)) {
            throw new Error("The Restorer stack is healthy but its PanDomain signing key is missing or unreadable. Restart the local stack before retrying.");
        }
        diagnostics.log(
            `Reusing already-running local stack at ${stackUrls().baseUrl}; teardown will leave it running`,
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

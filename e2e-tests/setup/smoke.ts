import path from "node:path";
import { RESTORER_HEALTH_PATH } from "./stack/containers";
import { startLocalStack, stopLocalStack, type LocalStack } from "./stack";

async function main() {
    const packagedImageId = process.argv[2];
    if (!packagedImageId || !/^sha256:[a-f0-9]{64}$/.test(packagedImageId)) {
        throw new Error("Pass the resolved local image ID via ./smoke/run");
    }

    const projectRoot = path.resolve(__dirname, "../..");
    const shutdown = new AbortController();
    const onSignal = () => shutdown.abort(new Error("Packaged Restorer smoke interrupted"));
    const startupDeadline = setTimeout(() => shutdown.abort(new Error("Smoke startup exceeded 12 minutes")), 12 * 60_000);
    let stack: LocalStack | undefined;

    process.on("SIGINT", onSignal);
    process.on("SIGTERM", onSignal);
    try {
        stack = await startLocalStack(projectRoot, { packagedImageId, signal: shutdown.signal });
        console.log(`Packaged Restorer ${packagedImageId}: ${RESTORER_HEALTH_PATH} returned HTTP 200`);
    } finally {
        clearTimeout(startupDeadline);
        try {
            await stopLocalStack(stack);
        } finally {
            process.off("SIGINT", onSignal);
            process.off("SIGTERM", onSignal);
        }
    }
    shutdown.signal.throwIfAborted();
}

main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
});

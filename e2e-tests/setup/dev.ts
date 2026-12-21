import fs from "fs";
import path from "path";
import { once } from "node:events";

import { BASE_DOMAIN } from "./constants";
import { createPanDomainCookie } from "./pan-domain-cookie";
import { startLocalStack, stopLocalStack } from "./stack";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

async function main() {
    const projectRoot = path.resolve(__dirname, "../..");
    const mode = process.env.APP_MODE === "prod" ? "prod" : "dev";
    let stack: Awaited<ReturnType<typeof startLocalStack>> | undefined;

    // Create the mount target up front so Docker doesn't create it as root.
    fs.mkdirSync(path.join(projectRoot, "logs"), { recursive: true });
    const shutdown = new AbortController();
    const termination = once(shutdown.signal, "abort");
    const onSignal = () => shutdown.abort(new Error("Local stack interrupted"));

    process.on("SIGINT", onSignal);
    process.on("SIGTERM", onSignal);

    try {
        stack = await startLocalStack(projectRoot, {
            publishPorts: true,
            // Surface the restorer's logs/application.log on the host.
            mountLogs: true,
            mode,
            signal: shutdown.signal,
        });

        const cookie = createPanDomainCookie(stack.panDomainPrivateKey, "default", ONE_DAY_MS);
        console.log(`\nLocal stack (${mode} mode) started at ${stack.baseUrl}`);
        console.log("To sign in, run this in the browser console on that page, then reload:");
        console.log(`document.cookie = "gutoolsAuth-assym=${cookie}; domain=.${BASE_DOMAIN}; path=/; secure"`);
        console.log("Press Ctrl+C to stop.");
        process.stdin.resume();
        await termination;
    } finally {
        try {
            process.stdin.pause();
            await stopLocalStack(stack);
        } finally {
            process.off("SIGINT", onSignal);
            process.off("SIGTERM", onSignal);
        }
    }
}

main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
});

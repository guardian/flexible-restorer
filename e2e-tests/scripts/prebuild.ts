import path from "node:path";
import { createStackDiagnostics, createStartupTaskRunner, parallel } from "@guardian/end-to-end-testing";
import { E2E_LOG_ROOT } from "../setup/constants";
import { buildStackImages, LOCALSTACK_IMAGE, runCommand } from "../setup/stack/docker";

async function main(): Promise<void> {
    const projectRoot = path.resolve(__dirname, "../..");
    const diagnostics = createStackDiagnostics(E2E_LOG_ROOT);
    const { step, run } = createStartupTaskRunner(diagnostics, new AbortController());

    try {
        await run([parallel("Prebuild", [
            step("build:images", () => buildStackImages(projectRoot, { diagnostics, prebuild: true })),
            step("pull:localstack", () => runCommand("docker", ["pull", LOCALSTACK_IMAGE], {
                cwd: projectRoot,
                diagnostics,
                stepName: "pull:localstack",
            })),
        ])], {});
    } finally {
        diagnostics.flush();
        diagnostics.log(`Diagnostics retained: ${diagnostics.directory}`);
    }
}

main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
});
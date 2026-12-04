import path from "node:path";
import { createStackDiagnostics } from "@guardian/end-to-end-testing";
import { E2E_LOG_ROOT } from "../setup/constants";
import { buildStackImages, LOCALSTACK_IMAGE, runCommand } from "../setup/stack/docker";
import { settleAll } from "../setup/stack/lifecycle";

async function main(): Promise<void> {
    const projectRoot = path.resolve(__dirname, "../..");
    const diagnostics = createStackDiagnostics(E2E_LOG_ROOT);

    try {
        await diagnostics.recordStep("prebuild", () => settleAll([
            () => buildStackImages(projectRoot, { diagnostics, prebuild: true }),
            () => runCommand("docker", ["pull", LOCALSTACK_IMAGE], {
                cwd: projectRoot,
                diagnostics,
                stepName: "pull:localstack",
            }),
        ]));
    } finally {
        diagnostics.flush();
        diagnostics.log(`Diagnostics retained: ${diagnostics.directory}`);
    }
}

main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
});
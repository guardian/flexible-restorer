import path from "node:path";
import { createStackDiagnostics } from "../setup/stack/diagnostics";
import { buildStackImages, LOCALSTACK_IMAGE, runCommand } from "../setup/stack/docker";
import { settleAll } from "../setup/stack/lifecycle";

async function main(): Promise<void> {
    const projectRoot = path.resolve(__dirname, "../..");
    const diagnostics = createStackDiagnostics(projectRoot);

    try {
        await diagnostics.step("prebuild", () => settleAll([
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
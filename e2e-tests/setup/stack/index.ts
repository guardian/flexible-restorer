import { createStackDiagnostics, formatDuration, type StackDiagnostics } from "@guardian/end-to-end-testing";
import { Network } from "testcontainers";
import { E2E_LOG_ROOT } from "../constants";
import { generatePanDomainKeys } from "../pan-domain-keys";
import { clearSharedStackInfo, writeSharedStackInfo } from "../shared-stack";
import { localStackContainer, mockApiContainer, nginxContainer, restorerContainer, MOCK_API_PORT } from "./containers";
import { buildStackImages } from "./docker";
import { settleAll, createStackResources, type StackResources } from "./lifecycle";
import { seedS3 } from "./seed-s3";

export type LocalStack = {
    baseUrl: string;
    cookieUrl: string;
    panDomainPrivateKey: string;
    /**
     * Base URL of the configurable mock flexible-content API, mapped to the
     * host. POST to `${mockApiUrl}/__admin/state` to change what restore
     * destination/restore calls return at runtime.
     */
    mockApiUrl: string;
    resources: StackResources;
    diagnostics: StackDiagnostics;
    projectRoot: string;
};

export async function startLocalStack(
    projectRoot: string,
    options: { hostPort?: number; mountLogs?: boolean; mode?: "dev" | "prod"; diagnostics?: StackDiagnostics; signal?: AbortSignal } = {},
): Promise<LocalStack> {
    const { hostPort, mountLogs = false, mode = "dev" } = options;
    const diagnostics = options.diagnostics ?? createStackDiagnostics(E2E_LOG_ROOT);
    const resources = createStackResources({ step: diagnostics.recordStep });

    // In the Docker-in-Docker dev container the daemon runs inside this
    // container, so published ports are reachable on localhost. Testcontainers
    // otherwise resolves an unreachable bridge-gateway IP and fails to connect
    // to the Ryuk reaper ("Failed to connect to Reaper"). Pin the host unless a
    // caller/CI has set it explicitly.
    process.env.TESTCONTAINERS_HOST_OVERRIDE ??= "localhost";

    return diagnostics.recordStep("startup", async () => {
        options.signal?.throwIfAborted();
        const panDomainKeys = generatePanDomainKeys();
        diagnostics.addSecrets([panDomainKeys.privateKeyPem]);
        const network = await resources.startNetwork(() => new Network().start());
        const context = { network, diagnostics };
        const [images] = await settleAll([
            () => buildStackImages(projectRoot, { diagnostics }),
            async () => {
                const s3Container = await resources.startContainer("localstack", () =>
                    localStackContainer(projectRoot, context).start());
                await diagnostics.recordStep("seed:s3", () => seedS3(s3Container, projectRoot, panDomainKeys));
            },
        ]);

        options.signal?.throwIfAborted();
        const [mockContentAPIContainer] = await settleAll([
            () => resources.startContainer("mock-api", () => mockApiContainer(images.mockApi, context).start()),
            () => resources.startContainer("restorer", () =>
                restorerContainer(projectRoot, { ...context, mountLogs, mode }).start()),
        ]);

        const mockApiUrl = `http://${mockContentAPIContainer.getHost()}:${mockContentAPIContainer.getMappedPort(MOCK_API_PORT)}`;
        options.signal?.throwIfAborted();
        const proxy = await resources.startContainer("nginx", () =>
            nginxContainer(images.nginx, { ...context, hostPort }).start());

        const baseUrl = `http://${proxy.getHost()}:${proxy.getMappedPort(80)}`;
        await diagnostics.recordStep("check:cookie", async () => {
            const response = await fetch(`${baseUrl}/cookie`, {
                redirect: "manual",
                signal: AbortSignal.timeout(10_000),
            });
            await response.body?.cancel();
            if (response.status !== 302 || !response.headers.get("set-cookie")?.includes("gutoolsAuth-assym=")) {
                throw new Error("Proxy cookie endpoint did not set an authentication cookie and redirect");
            }
        });
        options.signal?.throwIfAborted();
        await diagnostics.recordStep("publish:stack", async () => writeSharedStackInfo(projectRoot, {
            baseUrl,
            panDomainPrivateKey: panDomainKeys.privateKeyPem,
            mockApiUrl,
            runId: diagnostics.runId,
        }));
        diagnostics.log(`stack ready at ${baseUrl}`);

        return {
            baseUrl,
            // Visiting this endpoint sets the prebaked auth cookie then redirects
            // to the app, so no cookie needs to be injected into the browser.
            cookieUrl: `${baseUrl}/cookie`,
            panDomainPrivateKey: panDomainKeys.privateKeyPem,
            mockApiUrl,
            resources,
            diagnostics,
            projectRoot,
        };
    }).catch(async (error) => {
        await cleanupLocalStack(projectRoot, resources, diagnostics);
        throw error;
    });
}

async function cleanupLocalStack(
    projectRoot: string,
    resources: StackResources,
    diagnostics: StackDiagnostics,
): Promise<void> {
    const label = "cleanup".padEnd(24);
    const started = performance.now();
    let failures = 0;

    diagnostics.log(`${label} STARTED`);

    try {
        failures = await resources.stopAll();
    } catch (error) {
        failures++;
        throw error;
    } finally {
        await diagnostics.recordStep("remove:metadata", async () => {
            clearSharedStackInfo(projectRoot, diagnostics.runId);
        }).catch(() => { failures++; });

        diagnostics.flush();

        const duration = (performance.now() - started) / 1000;

        diagnostics.log(`${label} ${"DONE".padEnd(7)} [${formatDuration(duration)}] failures=${failures}`);
        diagnostics.log(`diagnostics retained: ${diagnostics.directory}`);
    }
}

export async function stopLocalStack(stack?: LocalStack): Promise<void> {
    if (stack) {
        await cleanupLocalStack(stack.projectRoot, stack.resources, stack.diagnostics);
    }
}

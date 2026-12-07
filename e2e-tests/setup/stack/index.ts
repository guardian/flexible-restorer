import { randomUUID } from "node:crypto";
import {
    createCleanupTaskRunner, createStackDiagnostics, createStackResourceTracker,
    createStartupTaskRunner, parallel, sequence, type StackDiagnostics,
} from "@guardian/end-to-end-testing";
import { getContainerRuntimeClient, Network, type GenericContainer, type StartedNetwork, type StartedTestContainer } from "testcontainers";
import { E2E_LOG_ROOT } from "../constants";
import { generatePanDomainKeys } from "../pan-domain-keys";
import { clearSharedStackInfo, writeSharedStackInfo } from "../shared-stack";
import { localStackContainer, mockApiContainer, nginxContainer, restorerContainer, MOCK_API_PORT } from "./containers";
import { buildStackImages } from "./docker";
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
    stop: () => Promise<void>;
};

type StartupContext = {
    network?: StartedNetwork;
    images?: Awaited<ReturnType<typeof buildStackImages>>;
    localStack?: StartedTestContainer;
    mockApiUrl?: string;
    baseUrl?: string;
};

function requireStartupValue<Value>(value: Value | undefined, name: string): Value {
    if (value === undefined) throw new Error(`Stack startup did not provide ${name}`);
    return value;
}

export async function startLocalStack(
    projectRoot: string,
    options: { hostPort?: number; mountLogs?: boolean; mode?: "dev" | "prod"; diagnostics?: StackDiagnostics; signal?: AbortSignal } = {},
): Promise<LocalStack> {
    const { hostPort, mountLogs = false, mode = "dev" } = options;
    const diagnostics = options.diagnostics ?? createStackDiagnostics(E2E_LOG_ROOT);
    const resources = createStackResourceTracker();
    const startup = new AbortController();
    const shutdown = options.signal;
    const onAbort = () => startup.abort(shutdown?.reason);
    const { step, run } = createStartupTaskRunner<StartupContext>(diagnostics, startup);

    // In the Docker-in-Docker dev container the daemon runs inside this
    // container, so published ports are reachable on localhost. Testcontainers
    // otherwise resolves an unreachable bridge-gateway IP and fails to connect
    // to the Ryuk reaper ("Failed to connect to Reaper"). Pin the host unless a
    // caller/CI has set it explicitly.
    process.env.TESTCONTAINERS_HOST_OVERRIDE ??= "localhost";

    const panDomainKeys = generatePanDomainKeys();
    diagnostics.addSecrets([panDomainKeys.privateKeyPem]);
    const containerContext = (ctx: StartupContext) => ({
        network: requireStartupValue(ctx.network, "network"),
        diagnostics,
    });
    const startContainer = (name: string, container: GenericContainer) => {
        const label = "com.gu.restorer.e2e-start";
        const attempt = randomUUID();
        return resources.startContainer(name, () => container.withLabels({ [label]: attempt }).start(), async () => {
            const { dockerode } = (await getContainerRuntimeClient()).container;
            const matches = await dockerode.listContainers({ all: true, filters: { label: [`${label}=${attempt}`] } });
            for (const match of matches) {
                await dockerode.getContainer(match.Id).remove({ force: true, v: true }).catch((error: unknown) => {
                    if (!(error instanceof Error && "statusCode" in error && error.statusCode === 404)) throw error;
                });
            }
        });
    };

    let cleanup: Promise<void> | undefined;
    const stop = () => cleanup ??= cleanupLocalStack(projectRoot, resources, diagnostics);

    if (shutdown?.aborted) onAbort();
    else shutdown?.addEventListener("abort", onAbort, { once: true });

    try {
        if (diagnostics.live) console.log();
        const ctx = await run([sequence("Startup", [
            step("create:network", async (ctx) => {
                ctx.network = await resources.startNetwork(() => new Network().start());
            }),
            parallel("Images and infrastructure", [
                step("build:images", async (ctx) => {
                    ctx.images = await buildStackImages(projectRoot, { diagnostics });
                }),
                sequence("LocalStack", [
                    step("start:localstack", async (ctx) => {
                        ctx.localStack = await startContainer("localstack", localStackContainer(projectRoot, containerContext(ctx)));
                    }),
                    step("seed:s3", (ctx) => seedS3(requireStartupValue(ctx.localStack, "LocalStack"), projectRoot, panDomainKeys)),
                ]),
            ]),
            parallel("Application and mock", [
                step("start:mock-api", async (ctx) => {
                    const images = requireStartupValue(ctx.images, "images");
                    const mock = await startContainer("mock-api", mockApiContainer(images.mockApi, containerContext(ctx)));
                    ctx.mockApiUrl = `http://${mock.getHost()}:${mock.getMappedPort(MOCK_API_PORT)}`;
                }),
                step("start:restorer", (ctx) => startContainer("restorer",
                    restorerContainer(projectRoot, { ...containerContext(ctx), mountLogs, mode }))),
            ]),
            step("start:nginx", async (ctx) => {
                const images = requireStartupValue(ctx.images, "images");
                const proxy = await startContainer("nginx", nginxContainer(images.nginx, { ...containerContext(ctx), hostPort }));
                ctx.baseUrl = `http://${proxy.getHost()}:${proxy.getMappedPort(80)}`;
            }),
            step("check:cookie", async (ctx) => {
                const baseUrl = requireStartupValue(ctx.baseUrl, "base URL");
                const response = await fetch(`${baseUrl}/cookie`, {
                    redirect: "manual",
                    signal: AbortSignal.any([startup.signal, AbortSignal.timeout(10_000)]),
                });
                await response.body?.cancel();
                if (response.status !== 302 || !response.headers.get("set-cookie")?.includes("gutoolsAuth-assym=")) {
                    throw new Error("Proxy cookie endpoint did not set an authentication cookie and redirect");
                }
            }),
            step("publish:stack", async (ctx) => writeSharedStackInfo(projectRoot, {
                baseUrl: requireStartupValue(ctx.baseUrl, "base URL"),
                panDomainPrivateKey: panDomainKeys.privateKeyPem,
                mockApiUrl: requireStartupValue(ctx.mockApiUrl, "mock API URL"),
                runId: diagnostics.runId,
            })),
        ])], {}, shutdown);
        const baseUrl = requireStartupValue(ctx.baseUrl, "base URL");
        diagnostics.log(`stack ready at ${baseUrl}`);

        return {
            baseUrl,
            // Visiting this endpoint sets the prebaked auth cookie then redirects
            // to the app, so no cookie needs to be injected into the browser.
            cookieUrl: `${baseUrl}/cookie`,
            panDomainPrivateKey: panDomainKeys.privateKeyPem,
            mockApiUrl: requireStartupValue(ctx.mockApiUrl, "mock API URL"),
            stop,
        };
    } catch (error) {
        await stop().catch((cleanupError: unknown) => diagnostics.error("cleanup:stack", cleanupError));
        throw error;
    } finally {
        shutdown?.removeEventListener("abort", onAbort);
    }
}

async function cleanupLocalStack(
    projectRoot: string,
    resources: ReturnType<typeof createStackResourceTracker>,
    diagnostics: StackDiagnostics,
): Promise<void> {
    const { containers, network } = resources.getOwnedResources();
    const { step, run } = createCleanupTaskRunner(diagnostics);
    try {
        if (diagnostics.live) console.log();
        const failures = await run([sequence("Cleanup", [
            {
                ...parallel("Stop containers", containers.map(({ name, stop }) => step(`stop:${name}`, stop))),
                enabled: containers.length > 0
            },
            { ...step("remove:network", async () => network?.stop()), enabled: network !== undefined },
            step("remove:metadata", async () => clearSharedStackInfo(projectRoot, diagnostics.runId)),
        ])], {});
        if (failures > 0) throw new Error(`Stack cleanup failed. See ${diagnostics.directory}/stack.log`);
    } finally {
        diagnostics.flush();
        if (diagnostics.live) console.log();
        diagnostics.log(`diagnostics retained: ${diagnostics.directory}`);
    }
}

export async function stopLocalStack(stack?: LocalStack): Promise<void> {
    await stack?.stop();
}

import { setTimeout as delay } from "node:timers/promises";
import {
    createCleanupTaskRunner, createStackDiagnostics, createStackResourceTracker,
    createStartupTaskRunner, createTrackedContainerStarter, parallel, sequence, type StackDiagnostics,
} from "@guardian/end-to-end-testing";
import { getContainerRuntimeClient, Network, type StartedNetwork, type StartedTestContainer } from "testcontainers";
import { E2E_LOG_ROOT } from "../constants";
import { generatePanDomainKeys } from "../pan-domain-keys";
import { clearSharedStackInfo, writeSharedStackInfo } from "../shared-stack";
import {
    localStackContainer, mockApiContainer, nginxContainer, restorerContainer,
    MOCK_API_PORT, RESTORER_HEALTH_PATH, RESTORER_PORT,
} from "./containers";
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
    restorer?: StartedTestContainer;
    mockApiUrl?: string;
    baseUrl?: string;
};

function requireStartupValue<Value>(value: Value | undefined, name: string): Value {
    if (value === undefined) throw new Error(`Stack startup did not provide ${name}`);
    return value;
}

// TODO: Extract the cancellable Docker exit watcher to @guardian/end-to-end-testing.
async function watchRestorerExit(container: StartedTestContainer, signal: AbortSignal, exit: AbortController): Promise<void> {
    try {
        const { dockerode } = (await getContainerRuntimeClient()).container;
        signal.throwIfAborted();
        const result = await dockerode.getContainer(container.getId()).wait({ abortSignal: signal });
        if (signal.aborted) return;
        if (result?.Error?.Message) throw new Error(`Docker wait failed for Restorer: ${result.Error.Message}`);
        if (!Number.isInteger(result?.StatusCode)) throw new Error("Docker wait did not report a Restorer exit status");
        exit.abort(new Error(`Restorer container exited with status ${result.StatusCode} during startup`));
    } catch (error) {
        if (!signal.aborted) exit.abort(error);
    }
}

// TODO: Extract abortable HTTP readiness polling to @guardian/end-to-end-testing; keep the endpoint and expected status here.
async function waitForRestorer(container: StartedTestContainer, signal: AbortSignal): Promise<void> {
    const url = `http://${container.getHost()}:${container.getMappedPort(RESTORER_PORT)}${RESTORER_HEALTH_PATH}`;
    const timeoutMs = 10 * 60 * 1_000;
    const exit = new AbortController();
    const readiness = AbortSignal.any([signal, exit.signal, AbortSignal.timeout(timeoutMs)]);
    void watchRestorerExit(container, readiness, exit);

    try {
        while (true) {
            readiness.throwIfAborted();
            const response = await fetch(url, {
                redirect: "manual",
                signal: AbortSignal.any([readiness, AbortSignal.timeout(2_000)]),
            }).catch(() => undefined);
            await response?.body?.cancel();
            if (response?.status === 200) return readiness.throwIfAborted();
            await delay(1_000, undefined, { signal: readiness });
        }
    } catch (error) {
        signal.throwIfAborted();
        exit.signal.throwIfAborted();
        if (readiness.aborted) throw new Error(`Restorer health check did not pass within ${timeoutMs / 1_000}s: ${url}`);
        throw error;
    } finally {
        exit.abort();
    }
}

export async function startLocalStack(
    projectRoot: string,
    options: {
        hostPort?: number;
        mountLogs?: boolean;
        mode?: "dev" | "prod";
        packagedImageId?: string;
        diagnostics?: StackDiagnostics;
        signal?: AbortSignal;
    } = {},
): Promise<LocalStack> {
    const { hostPort, mountLogs = false, mode = "dev", packagedImageId } = options;
    const shareStack = packagedImageId === undefined;
    const diagnostics = options.diagnostics ?? createStackDiagnostics(E2E_LOG_ROOT);
    const resources = createStackResourceTracker();
    const startup = new AbortController();
    const startContainer = createTrackedContainerStarter(resources, diagnostics, startup.signal);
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
    });

    let cleanup: Promise<void> | undefined;
    const stop = () => cleanup ??= cleanupLocalStack(projectRoot, resources, diagnostics, shareStack);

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
                sequence("Restorer", [
                    step("start:restorer", async (ctx) => {
                        ctx.restorer = await startContainer("restorer",
                            restorerContainer(projectRoot, { ...containerContext(ctx), mountLogs, mode, packagedImageId }));
                    }),
                    step("check:restorer", (ctx) =>
                        waitForRestorer(requireStartupValue(ctx.restorer, "Restorer container"), startup.signal)),
                ]),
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
            ...(shareStack ? [step("publish:stack", async (ctx) => writeSharedStackInfo(projectRoot, {
                baseUrl: requireStartupValue(ctx.baseUrl, "base URL"),
                panDomainPrivateKey: panDomainKeys.privateKeyPem,
                mockApiUrl: requireStartupValue(ctx.mockApiUrl, "mock API URL"),
                runId: diagnostics.runId,
            }))] : []),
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
    shareStack: boolean,
): Promise<void> {
    const { step, run, ownedResourceSteps } = createCleanupTaskRunner(diagnostics);
    try {
        if (diagnostics.live) console.log();
        const failures = await run([sequence("Cleanup", [
            ...ownedResourceSteps(resources),
            ...(shareStack ? [step("remove:metadata", async () => clearSharedStackInfo(projectRoot, diagnostics.runId))] : []),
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

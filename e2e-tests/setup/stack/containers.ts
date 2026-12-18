import path from "node:path";
import { ApplicationContainer, MockApiContainer } from "@guardian/end-to-end-testing";
import { GenericContainer, Wait, type StartedNetwork } from "testcontainers";
import { LOCALSTACK_IMAGE } from "./docker";

const LOCALSTACK_PORT = 4566;
const S3_ENDPOINT_HOST = "s3.localstack";
export const MOCK_API_PORT = 8080;
export const RESTORER_PORT = 9000;
export const RESTORER_HEALTH_PATH = "/management/healthcheck";
const MOCK_API_HOSTNAMES = [
    "flexible-api.CODE.flexible.gudiscovery",
    "apiv2.CODE.flexible-secondary.gudiscovery",
    "flexible-api.DEV.flexible.gudiscovery",
];

type ContainerContext = {
    network: StartedNetwork;
};

export function localStackContainer(projectRoot: string, { network }: ContainerContext) {
    return new GenericContainer(LOCALSTACK_IMAGE)
        .withNetwork(network)
        // LocalStack extracts the bucket from virtual-hosted requests containing `.s3.`.
        .withNetworkAliases(
            S3_ENDPOINT_HOST,
            `permissions-cache.${S3_ENDPOINT_HOST}`,
            `pan-domain-auth-settings.${S3_ENDPOINT_HOST}`,
            `flexible-snapshotter-code.${S3_ENDPOINT_HOST}`,
            `flexible-secondary-snapshotter-code.${S3_ENDPOINT_HOST}`,
        )
        .withEnvironment({ SERVICES: "s3", AWS_DEFAULT_REGION: "eu-west-1" })
        .withBindMounts([
            { source: path.join(projectRoot, "e2e-tests/fixtures"), target: "/fixtures", mode: "ro" },
        ])
        .withExposedPorts(LOCALSTACK_PORT)
        .withWaitStrategy(Wait.forSuccessfulCommand("awslocal s3api list-buckets"))
        .withStartupTimeout(5 * 60 * 1000);
}

export function mockApiContainer(projectRoot: string, { network }: ContainerContext) {
    return new MockApiContainer({
        name: "mock-flexible-api",
        network,
        fixtureDir: path.join(projectRoot, "e2e-tests/fixtures/mock-flexible-api"),
        hostnames: MOCK_API_HOSTNAMES,
    })
        // Match the app's CODE/DEV hostnames so it reaches the mock without URL overrides.
        .withNetworkAliases(...MOCK_API_HOSTNAMES)
        // MockApiContainer listens on 80, but the app hard-codes 8080 for the CODE stacks.
        .withCommand(["--root-dir", "/wiremock-root", "--port", String(MOCK_API_PORT), "--verbose"])
        .withExposedPorts(MOCK_API_PORT)
        .withLabels({ "devcontainer.application.port": String(MOCK_API_PORT) })
        .withWaitStrategy(Wait.forHttp("/__admin/health", MOCK_API_PORT).forStatusCode(200));
}

export function restorerContainer(
    projectRoot: string,
    { network, mountLogs, mode }: ContainerContext & { mountLogs: boolean; mode: "dev" | "prod" },
) {
    return new ApplicationContainer({
        name: "restorer",
        network,
        exposedPorts: [{ port: RESTORER_PORT }, { port: 5173 }],
        healthCheckPort: RESTORER_PORT,
        healthCheckPath: RESTORER_HEALTH_PATH,
        projectHostPath: projectRoot,
        projectContainerPath: "/app",
        projectExcludePaths: [
            "node_modules",
            "target",
            "project/target",
            "project/project",
            "public/dist",
            ...(!mountLogs ? ["logs"] : []),
        ],
        npmCacheDir: process.env.E2E_NPM_CACACHE_DIR,
    })
        .withWaitStrategy(Wait.forAll([]))
        .withNetworkAliases("restorer")
        .withCommand([
            "bash",
            mode === "prod"
                ? "/app/e2e-tests/container-images/entrypoint-prod.sh"
                : "/app/e2e-tests/container-images/entrypoint-dev.sh",
        ])
        .withEnvironment({
            AWS_ENDPOINT_URL_S3: `http://${S3_ENDPOINT_HOST}:${LOCALSTACK_PORT}`,
            AWS_ACCESS_KEY_ID: "test",
            AWS_SECRET_ACCESS_KEY: "test",
            LOCAL: "true",
            LOCAL_FLEXIBLE_API_PREFIX: `http://flexible-api.DEV.flexible.gudiscovery:${MOCK_API_PORT}`,
        });
}

export function nginxContainer(
    image: GenericContainer,
    { network, hostPort }: ContainerContext & { hostPort?: number },
) {
    return image
        .withNetwork(network)
        // CI uses a dynamic port; local dev uses the port forwarded by the devcontainer.
        .withExposedPorts(hostPort ? { container: 80, host: hostPort } : 80)
        .withStartupTimeout(2 * 60 * 1000)
        .withWaitStrategy(Wait.forHttp("/management/healthcheck", 80).forStatusCode(200));
}
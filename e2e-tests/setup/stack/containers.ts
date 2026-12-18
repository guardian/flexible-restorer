import { randomUUID } from "node:crypto";
import path from "node:path";
import { ApplicationContainer } from "@guardian/end-to-end-testing";
import { GenericContainer, PullPolicy, Wait, type StartedNetwork } from "testcontainers";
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
const RESTORER_LOCAL_ENV = {
    AWS_ENDPOINT_URL_S3: `http://${S3_ENDPOINT_HOST}:${LOCALSTACK_PORT}`,
    AWS_ACCESS_KEY_ID: "test",
    AWS_SECRET_ACCESS_KEY: "test",
    LOCAL: "true",
    LOCAL_FLEXIBLE_API_PREFIX: `http://flexible-api.DEV.flexible.gudiscovery:${MOCK_API_PORT}`,
};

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

export function mockApiContainer(image: GenericContainer, { network }: ContainerContext) {
    return image
        .withNetwork(network)
        // Match the app's CODE/DEV hostnames so it reaches the mock without URL overrides.
        .withNetworkAliases(...MOCK_API_HOSTNAMES)
        .withExposedPorts(MOCK_API_PORT)
        .withWaitStrategy(Wait.forHttp("/__admin/health", MOCK_API_PORT).forStatusCode(200))
        .withStartupTimeout(2 * 60 * 1000);
}

export function restorerContainer(
    projectRoot: string,
    { network, mountLogs, mode, packagedImageId }: ContainerContext & {
        mountLogs: boolean;
        mode: "dev" | "prod";
        packagedImageId?: string;
    },
) {
    if (packagedImageId !== undefined) {
        if (!/^sha256:[a-f0-9]{64}$/.test(packagedImageId)) {
            throw new Error("Packaged Restorer requires a full local image ID");
        }
        // Testcontainers recognizes a local image ID as bare hex.
        return new GenericContainer(packagedImageId.slice("sha256:".length))
            .withPullPolicy(PullPolicy.neverPull())
            .withNetwork(network)
            .withNetworkAliases("restorer")
            .withExposedPorts(RESTORER_PORT)
            .withWaitStrategy(Wait.forAll([]))
            .withEnvironment({
                ...RESTORER_LOCAL_ENV,
                AWS_REGION: "eu-west-1",
                AWS_EC2_METADATA_DISABLED: "true",
                JAVA_TOOL_OPTIONS: "-Dlocal=true -Dplay.http.secret.key=local-prod-mode-secret-not-for-real-use-0123456789",
            });
    }

    return new ApplicationContainer({
        image: "ghcr.io/guardian/end-to-end-testing/application:sha-69217896554ab5dfef37c78f4a52128d72197777",
        name: `restorer-${randomUUID()}`,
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
        coursierCacheDir: process.env.DEVENV_COURSIER_CACHE_MOUNT_DIR,
        ivyCacheDir: process.env.DEVENV_IVY_CACHE_MOUNT_DIR,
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
        .withEnvironment(RESTORER_LOCAL_ENV);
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

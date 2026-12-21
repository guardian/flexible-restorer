import os from "node:os";
import path from "node:path";
import { ApplicationContainer, ChekovContainer, LocalAwsContainer, MockApiContainer, OidcProviderContainer } from "@guardian/end-to-end-testing";
import { BASE_DOMAIN, HOST_PORTS } from "../constants";
import { Wait, type StartedNetwork } from "testcontainers";

const LOCALSTACK_PORT = 4566;
const LOCALSTACK_HOSTNAME = "localstack.restorer";
export const MOCK_API_PORT = 8080;
const MOCK_API_HOSTNAME = "mock-flexible-api";
export const RESTORER_PORT = 9000;
const VITE_PORT = 5173;
const RESTORER_HOSTNAME = "restorer";
const VITE_HOSTNAME = "restorer-vite";
const OIDC_HOSTNAME = "oidc.restorer";
const OIDC_PORT = 8080;
// Published for the host's dev-nginx in dev:local; see nginx/nginx-mapping.yml.
const OIDC_HOST_PORT = 9015;
// Must match clientId, clientSecret and multifactorGroupId in fixtures/pan-domain-settings.
const OIDC_CLIENT_ID = "test-clientId";
const OIDC_CLIENT_SECRET = "test-clientSecret";
const TWO_FACTOR_AUTH_GROUP_ID = "2fa_enforce@guardian.co.uk";
export const RESTORER_HEALTH_PATH = "/management/healthcheck";
const MOCK_API_HOSTNAMES = [
    "flexible-api.CODE.flexible.gudiscovery",
    "apiv2.CODE.flexible-secondary.gudiscovery",
    "flexible-api.DEV.flexible.gudiscovery",
];

const routeUrl = (hostname: string) => `https://${hostname}.${BASE_DOMAIN}`;
export const RESTORER_URL = routeUrl(RESTORER_HOSTNAME);
export const MOCK_API_URL = routeUrl(MOCK_API_HOSTNAME);

const MKCERT_ROOT_DIR = path.join(os.homedir(), ".local/share/mkcert");
const CA_ROOT_CERT_FILE = path.join(MKCERT_ROOT_DIR, "rootCA.pem");
const CA_ROOT_KEY_FILE = path.join(MKCERT_ROOT_DIR, "rootCA-key.pem");

type ContainerContext = {
    network: StartedNetwork;
};

export function chekovContainer({ network, logsDir }: ContainerContext & { logsDir: string }) {
    return new ChekovContainer({
        name: "chekov",
        network,
        hostnames: ["chekov.restorer"],
        baseDomain: BASE_DOMAIN,
        mkcertRootCertDir: MKCERT_ROOT_DIR,
        logsDir,
    });
}

export function localStackContainer(projectRoot: string, { network }: ContainerContext) {
    return new LocalAwsContainer({
        name: "localstack",
        network,
        hostname: LOCALSTACK_HOSTNAME,
        containerPort: LOCALSTACK_PORT,
    })
        .withEnvironment({ SERVICES: "s3" })
        .withBindMounts([
            { source: path.join(projectRoot, "e2e-tests/fixtures"), target: "/fixtures", mode: "ro" },
        ])
        .withExposedPorts({ container: LOCALSTACK_PORT, host: HOST_PORTS.localStack })
}

export function mockApiContainer(projectRoot: string, { network }: ContainerContext) {
    return new MockApiContainer({
        name: "mock-flexible-api",
        network,
        fixtureDir: path.join(projectRoot, "e2e-tests/fixtures/mock-flexible-api"),
        hostnames: MOCK_API_HOSTNAMES,
    })
        // The restorer calls the mock directly under its CODE/DEV hostnames.
        .withNetworkAliases(...MOCK_API_HOSTNAMES)
        // MockApiContainer listens on 80, but the app hard-codes 8080 for the CODE stacks.
        .withCommand(["--root-dir", "/wiremock-root", "--port", String(MOCK_API_PORT), "--verbose"])
        .withExposedPorts({ container: MOCK_API_PORT, host: HOST_PORTS.mockApi })
        // Name the 8080 route; Chekov otherwise prefixes routes with host ports when several are exposed.
        .withLabels({
            "devcontainer.metadata": JSON.stringify([{
                forwardPorts: [MOCK_API_PORT],
                portsAttributes: { [MOCK_API_PORT]: { label: MOCK_API_HOSTNAME } },
            }]),
        })
        .withWaitStrategy(Wait.forHttp("/__admin/health", MOCK_API_PORT).forStatusCode(200));
}

export function oidcProviderContainer(
    projectRoot: string,
    { network, publishPorts }: ContainerContext & { publishPorts: boolean },
) {
    const container = new OidcProviderContainer({
        name: "oidc-provider",
        network,
        hostname: OIDC_HOSTNAME,
        domain: BASE_DOMAIN,
        userListPath: path.join(projectRoot, "e2e-tests/fixtures/oidc-provider/users.json"),
        allowedRedirectUris: [`${RESTORER_URL}/oauthCallback`],
        clientId: OIDC_CLIENT_ID,
        clientSecret: OIDC_CLIENT_SECRET,
        twoFactorAuthGroupId: TWO_FACTOR_AUTH_GROUP_ID,
        caRootCertFile: CA_ROOT_CERT_FILE,
        caRootKeyFile: CA_ROOT_KEY_FILE,
    });
    return publishPorts ? container.withExposedPorts({ container: OIDC_PORT, host: OIDC_HOST_PORT }) : container;
}

export function restorerContainer(
    projectRoot: string,
    { network, mountLogs, mode, publishPorts }: ContainerContext & { mountLogs: boolean; mode: "dev" | "prod"; publishPorts: boolean },
) {
    // Published for the host's dev-nginx, which proxies the same hostnames in dev:local.
    const port = (container: number) => publishPorts ? { container, host: container } : container;
    return new ApplicationContainer({
        name: "restorer",
        network,
        exposedPorts: [
            { port: port(RESTORER_PORT), hostNames: [RESTORER_HOSTNAME] },
            { port: port(VITE_PORT), hostNames: [VITE_HOSTNAME] },
        ],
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
        caRootCertFile: CA_ROOT_CERT_FILE,
        baseDomain: BASE_DOMAIN,
        npmCacheDir: process.env.E2E_NPM_CACACHE_DIR,
    })
        .withWaitStrategy(Wait.forAll([]))
        .withCommand([
            "bash",
            mode === "prod"
                ? "/app/e2e-tests/container-images/entrypoint-prod.sh"
                : "/app/e2e-tests/container-images/entrypoint-dev.sh",
        ])
        .withEnvironment({
            AWS_ENDPOINT_URL_S3: routeUrl(`s3.${LOCALSTACK_HOSTNAME}`),
            AWS_ACCESS_KEY_ID: "test",
            AWS_SECRET_ACCESS_KEY: "test",
            LOCAL: "true",
            LOCAL_FLEXIBLE_API_PREFIX: `http://flexible-api.DEV.flexible.gudiscovery:${MOCK_API_PORT}`,
            ...(mode === "dev" ? {
                VITE_DEV_SERVER: routeUrl(VITE_HOSTNAME),
                VITE_PUBLIC_HOST: `${VITE_HOSTNAME}.${BASE_DOMAIN}`,
            } : {}),
        });
}

import path from "node:path";

export const E2E_LOG_ROOT = path.resolve(__dirname, "..", "target", "logs");

export const BASE_DOMAIN = "local.dev-gutools.co.uk";

export const HOST_PORTS = { nginx: 9000, localStack: 10020, mockApi: 10024 } as const;

export function stackUrls() {
    const host = process.env.TESTCONTAINERS_HOST_OVERRIDE ?? "localhost";
    return {
        baseUrl: `http://${host}:${HOST_PORTS.nginx}`,
        localStackUrl: `http://${host}:${HOST_PORTS.localStack}`,
        mockApiUrl: `http://${host}:${HOST_PORTS.mockApi}`,
    };
}
import path from "node:path";

export const E2E_LOG_ROOT = path.resolve(__dirname, "..", "target", "logs");

export const BASE_DOMAIN = "local.dev-gutools.co.uk";
export const RESTORER_HOSTNAME = "restorer";
export const OIDC_HOSTNAME = "oidc.restorer";
// Login only works on this origin: the OIDC callback and auth cookies are bound to it.
export const RESTORER_URL = `https://${RESTORER_HOSTNAME}.${BASE_DOMAIN}`;
export const OIDC_URL = `https://${OIDC_HOSTNAME}.${BASE_DOMAIN}`;

// The app and oidc ports must match nginx/nginx-mapping.yml.
export const HOST_PORTS = { localStack: 10020, mockApi: 10024, app: 9000, oidc: 9015 } as const;

export function stackUrls() {
    const host = process.env.TESTCONTAINERS_HOST_OVERRIDE ?? "localhost";
    return {
        baseUrl: RESTORER_URL,
        directBaseUrl: `http://${host}:${HOST_PORTS.app}`,
        localStackUrl: `http://${host}:${HOST_PORTS.localStack}`,
        mockApiUrl: `http://${host}:${HOST_PORTS.mockApi}`,
        oidcUrl: OIDC_URL,
        directOidcUrl: `http://${host}:${HOST_PORTS.oidc}`,
    };
}
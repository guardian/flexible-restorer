import { stackUrls } from "./constants";

function connectionRefused(error: unknown): boolean {
    if (error instanceof AggregateError) {
        return error.errors.length > 0 && error.errors.every(connectionRefused);
    }
    return error instanceof Error && (
        ("code" in error && error.code === "ECONNREFUSED") || connectionRefused(error.cause)
    );
}

async function probeEndpoint(baseUrl: string, healthPath: string, signal: AbortSignal, attempts = 1) {
    let failure = "connection refused";
    let refused = true;
    for (let attempt = 0; attempt < attempts; attempt++) {
        signal.throwIfAborted();
        try {
            const response = await fetch(new URL(healthPath, baseUrl), {
                redirect: "manual",
                signal: AbortSignal.any([signal, AbortSignal.timeout(3_000)]),
            });
            await response.body?.cancel().catch(() => undefined);
            signal.throwIfAborted();
            if (response.status === 200) return { state: "healthy" as const };
            failure = `HTTP ${response.status}`;
        } catch (error) {
            signal.throwIfAborted();
            if (connectionRefused(error)) break;
            failure = error instanceof Error ? error.message : String(error);
        }
        refused = false;
    }
    return { state: refused ? "refused" as const : "unavailable" as const, failure };
}

export async function checkSharedStack(signal: AbortSignal): Promise<"healthy" | "none"> {
    const { baseUrl, directBaseUrl, mockApiUrl, localStackUrl, oidcUrl, directOidcUrl } = stackUrls();
    const [restorer, mockApi, localStack, oidc] = await Promise.all([
        probeEndpoint(baseUrl, "/management/healthcheck", signal, 5),
        probeEndpoint(mockApiUrl, "/__admin/health", signal),
        probeEndpoint(localStackUrl, "/_localstack/health", signal),
        probeEndpoint(oidcUrl, "/.well-known/openid-configuration", signal),
    ]);
    if (restorer.state === "healthy" && mockApi.state === "healthy" && localStack.state === "healthy" && oidc.state === "healthy") return "healthy";

    const [directRestorer, directOidc] = await Promise.all([
        probeEndpoint(directBaseUrl, "/management/healthcheck", signal, 5),
        probeEndpoint(directOidcUrl, "/.well-known/openid-configuration", signal),
    ]);
    if (restorer.state === "refused" && 
        mockApi.state === "refused" && 
        localStack.state === "refused" && 
        oidc.state === "refused" && 
        directRestorer.state === "refused" &&
        directOidc.state === "refused"
    ) return "none";

    const failures = [
        restorer.state === "healthy" ? undefined : `Restorer via Chekov: ${restorer.failure}`,
        mockApi.state === "healthy" ? undefined : `mock API: ${mockApi.failure}`,
        localStack.state === "healthy" ? undefined : `LocalStack: ${localStack.failure}`,
        oidc.state === "healthy" ? undefined : `OIDC via Chekov: ${oidc.failure}`,
        directRestorer.state === "healthy" ? undefined : `Restorer (direct access): ${directRestorer.failure}`,
        directOidc.state === "healthy" ? undefined : `OIDC (direct access): ${directOidc.failure}`,
    ].filter(Boolean).join(", ");
    throw new Error(`Existing local stack is not healthy (${failures}). Wait for it or stop it before retrying.`);
}

import { expect, type APIRequestContext } from "@playwright/test";

/** Metadata for stubs added by `@state-modifying` scenarios. */
export const SCENARIO_STUB_METADATA = { stateModifying: true };

/** Remove stubs tagged with `SCENARIO_STUB_METADATA` from the shared mock. */
export async function resetMockState(
    request: APIRequestContext,
    mockApiUrl: string,
): Promise<void> {
    // Both WireMock reset endpoints also clear the request journal, which other workers may be reading.
    const response = await request.post(`${mockApiUrl}/__admin/mappings/remove-by-metadata`, {
        data: { matchesJsonPath: { expression: "$.stateModifying", equalTo: "true" } },
    });
    expect(response.ok()).toBe(true);
}

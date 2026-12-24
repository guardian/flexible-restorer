import type { Page } from "@playwright/test";

/**
 * Maps test roles to the users the local OIDC provider signs in.
 *
 * Each email must be listed in `fixtures/oidc-provider/users.json` (so the
 * provider accepts it and the mock directory API's 2FA check passes) and correspond to
 * a userId override in `fixtures/permissions/permissions.json`, which grants or
 * denies `restorer_access` for that user.
 *
 * - `default`: `composer.application@guardian.co.uk` — has `restorer_access`.
 * - `NoRestoreAccess`: `no.restore@guardian.co.uk` — does NOT have `restorer_access`.
 * - `RestoreSingleStack`: `restore.single.stack@guardian.co.uk` — has `restore_content`
 *   but NOT `restore_content_to_any_stack`, so can only restore to the snapshot's own system.
 * - `RestorerAccessOnly`: `restorer.access.only@guardian.co.uk` — listed in the
 *   fixture with `restorer_access` granted but NOT `restore_content` (which the
 *   client resolves to its default of `false` when the user is not listed for
 *   it). Use it to exercise a signed-in user who cannot restore at all.
 */
export const roles = {
    default: "composer.application@guardian.co.uk",
    NoRestoreAccess: "no.restore@guardian.co.uk",
    RestoreSingleStack: "restore.single.stack@guardian.co.uk",
    RestorerAccessOnly: "restorer.access.only@guardian.co.uk",
} as const;

export type Role = keyof typeof roles;

/**
 * Signs in as `role` through the restorer's OIDC login flow and returns to the
 * current restorer page, or to `returnTo` when given.
 *
 * Users without `restorer_access` get no pan-domain cookie and end on `/authError`.
 */
export async function signIn(
    page: Page,
    baseUrl: string,
    role: Role = "default",
    returnTo?: string,
): Promise<void> {
    const current = page.url();
    const destination = returnTo
        ?? (current.startsWith(baseUrl) && !current.includes("/authError") ? current : `${baseUrl}/`);

    // Drop the previous user's pan-domain cookie and OIDC provider session.
    await page.context().clearCookies();
    await page.goto(destination, { waitUntil: "domcontentloaded" });

    await page.locator('input[name="login"]').fill(roles[role]);
    // The provider accepts any password for a configured user.
    await page.locator('input[name="password"]').fill("password");
    await page.getByRole("button", { name: "Sign-in" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL((url) => url.href.startsWith(baseUrl), { waitUntil: "domcontentloaded" });
}

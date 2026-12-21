import type { Page } from "@playwright/test";
import { Given, When, Then, expect } from "./fixtures";
import { createPanDomainCookie, panDomainCookieScope } from "../setup/pan-domain-cookie";
import { checkControl } from "./support/react-aria";

/**
 * Steps for e2e-tests/features/content-snapshot-content.feature, including the
 * version-history and restore-modal steps reused by other features.
 * Stack and sign-in Background steps live in content-search.steps.ts; the
 * localStack fixture provides connection details but does not sign in for us.
 * playwright-bdd shares definitions across files; do not register duplicates.
 */
// --- Background ---------------------------------------------------------------

let timeout = 5 * 1000;

// Destination queries run concurrently, but the response waits for every stack
// to respond or fail. Allow headroom under multi-worker load on the shared stack.
// Keep this wait bounded so missing destinations fail before the full test timeout.
let destinationsLoadTimeout = 25 * 1000;

// On a successful restore the app opens the destination Composer content URL in
// a new tab. That host redirects to Google auth, so the navigation is intercepted
// and aborted; the steps assert on the captured URL and tab instead.
let capturedRedirectUrl: string | undefined;
let composerTab: Page | undefined;
let restorerUrlBeforeRestore: string | undefined;

Given(
    "I have opened the version history page for a piece of content",
    async ( {page , localStack  }) => {
        await page.goto(localStack.baseUrl + '/content/568c4110e4b0c73bdb0e52df/versions' , { waitUntil: "domcontentloaded" });
    },
);

// --- HTML content is shown by default in the content panel --------------------

Given("snapshot content has loaded", async ({ page }) => {
    // Once the first snapshot has been fetched and rendered, its body prose is
    // shown on the page. Wait for a known line of that text to appear. The same
    // text also exists in the (hidden) JSON view, so match the prose paragraph.
    await expect(
        page.getByRole("paragraph").filter({ hasText: "Borne on a wave of tears" }),
    ).toBeVisible({ timeout: timeout });
});

When("I view the content panel initially", async () => {
    // Viewing the panel in its initial state is a no-op — the assertions about
    // the default (HTML) view are made in the Then steps.
});

Then("HTML content should be visible", async ({ page }) => {
    // In the HTML view the snapshot renders as readable prose, so the body text
    // is visible on the page. Scope to the prose paragraph since the same text
    // also appears in the (hidden) JSON view.
    await expect(
        page.getByRole("paragraph").filter({ hasText: "Borne on a wave of tears" }),
    ).toBeVisible({ timeout: timeout });
});

Then("the display toggle label should be Show JSON", async ({ page }) => {
    await expect(page.getByText("Show JSON", { exact: true })).toBeVisible({ timeout: timeout });
});

// --- Snapshot furniture: headline, standfirst, trail text ---------------------

When("I view the content panel furniture", async () => {
    // Viewing the furniture is a no-op — the headline/standfirst/trail text
    // assertions are made in the Then steps below.
});

Then("I should see the snapshot headline", async ({ page }) => {
    // The headline also appears as the sidebar article title (an <h1>), so scope
    // to the furniture paragraph to assert specifically on the furniture value.
    await expect(
        page
            .getByRole("paragraph")
            .filter({ hasText: "Irish fury at Thierry Henry" }),
    ).toBeVisible({ timeout: timeout });
});

Then("I should see the snapshot standfirst", async ({ page }) => {
    await expect(
        page
            .getByRole("paragraph")
            .filter({ hasText: "Politicians and fans seek replay amid" }),
    ).toBeVisible({ timeout: timeout });
});

Then("I should see the snapshot trail text", async ({ page }) => {
    await expect(
        page
            .getByRole("paragraph")
            .filter({ hasText: "politicians and football fans call for replay" }),
    ).toBeVisible({ timeout: timeout });
});

// --- Switch to JSON view and back to text view --------------------------------

When("I use the display toggle to show JSON", async ({ page }) => {
    // While HTML is showing, the toggle is labelled "Show JSON".
    await page.getByText("Show JSON", { exact: true }).click();
});

Then("JSON content should be visible", async ({ page }) => {
    // The JSON pane renders the pretty-printed snapshot, so JSON-only keys (which
    // never appear in the prose/furniture) are present once JSON is shown.
    await expect(
        page.getByText("contentChangeDetails").first(),
    ).toBeVisible({ timeout: timeout });
});

Then("the display toggle label should be Show TEXT", async ({ page }) => {
    await expect(page.getByText("Show TEXT", { exact: true })).toBeVisible({
        timeout: timeout,
    });
});

When("I use the display toggle again", async ({ page }) => {
    // After switching to JSON the toggle is labelled "Show TEXT"; clicking it
    // returns to the HTML view.
    await page.getByText("Show TEXT", { exact: true }).click();
});

// --- Right and left keyboard keys switch JSON and HTML displays ---------------

Given("the restore modal is not open", async () => {
    // Precondition: after navigating to the version history page the restore
    // modal starts closed, and nothing in these scenarios has opened it. The
    // arrow-key handler only acts while the modal is closed, so no action is
    // needed here — this documents the assumed state.
});

When("I press the right arrow key", async ({ page }) => {
    await page.keyboard.press("ArrowRight");
});

Then("JSON content should be displayed", async ({ page }) => {
    // The right arrow switches the panel to JSON, which flips the toggle label
    // to "Show TEXT" — the reliable signal that the JSON view is now active.
    await expect(page.getByText("Show TEXT", { exact: true })).toBeVisible({
        timeout: timeout,
    });
});

When("I press the left arrow key", async ({ page }) => {
    await page.keyboard.press("ArrowLeft");
});

Then("HTML content should be displayed", async ({ page }) => {
    // The left arrow switches the panel back to HTML, which flips the toggle
    // label to "Show JSON" — the reliable signal that the HTML view is active.
    await expect(page.getByText("Show JSON", { exact: true })).toBeVisible({
        timeout: timeout,
    });
});

// --- Copy JSON content and receive feedback -----------------------------------

Given("JSON content is available in the panel", async ({ page }) => {
    // The panel always renders the pretty-printed snapshot JSON once content has
    // loaded; a JSON-only key confirms it is present and ready to copy.
    await expect(page.getByText("contentChangeDetails").first()).toBeVisible({
        timeout: timeout,
    });
});

When("I use the Copy JSON action", async ({ page }) => {
    // The app copies via the async Clipboard API (navigator.clipboard.writeText)
    // in secure contexts, which localhost is. Grant clipboard permissions so the
    // write succeeds and can be read back in the assertion below.
    await page
        .context()
        .grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByText("Copy JSON", { exact: true }).click();
});

Then("the snapshot JSON should be copied to the clipboard", async ({ page }) => {
    // The copied text is the pretty-printed snapshot JSON, so it contains the
    // content id and JSON-only keys.
    const clipboard = await page.evaluate(() =>
        navigator.clipboard.readText(),
    );
    expect(clipboard).toContain("contentChangeDetails");
    expect(clipboard).toContain("568c4110e4b0c73bdb0e52df");
});

Then("the copy button label should change to Copied!", async ({ page }) => {
    await expect(page.getByText("Copied!", { exact: true })).toBeVisible({
        timeout: timeout,
    });
});

// --- JSON copy label resets when another snapshot is loaded -------------------

Given("I previously copied snapshot JSON", async ({ page }) => {
    // Copy the current snapshot's JSON so the button shows the "Copied!" state.
    await page
        .context()
        .grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByText("Copy JSON", { exact: true }).click();
    await expect(page.getByText("Copied!", { exact: true })).toBeVisible({
        timeout: timeout,
    });
});

When("a different snapshot is loaded into the content panel", async ({ page }) => {
    // The down arrow makes the next snapshot active, which reloads the content
    // panel — a deterministic way to load a different snapshot.
    await page.keyboard.press("ArrowDown");
});

Then("the copy button label should reset to Copy JSON", async ({ page }) => {
    await expect(page.getByText("Copy JSON", { exact: true })).toBeVisible({
        timeout: timeout,
    });
});

// --- Export actions target the current content id -----------------------------

When("I inspect snapshot content export actions", async () => {
    // Inspecting the export actions is a no-op — the assertions about each
    // export link are made in the Then steps below.
});

Then(
    "I should see an export as Git Repo action for the current content id",
    async ({ page }) => {
        const gitExport = page.getByRole("link", {
            name: "Export all as Git Repo",
        });
        await expect(gitExport).toBeVisible({ timeout: timeout });
        await expect(gitExport).toHaveAttribute(
            "href",
            "/export/568c4110e4b0c73bdb0e52df/git",
        );
    },
);

Then(
    "I should see an export as Zip action for the current content id",
    async ({ page }) => {
        const zipExport = page.getByRole("link", { name: "Export all as Zip" });
        await expect(zipExport).toBeVisible({ timeout: timeout });
        await expect(zipExport).toHaveAttribute(
            "href",
            "/export/568c4110e4b0c73bdb0e52df/zip",
        );
    },
);

// --- Restore action shown only for users with restore permission --------------

Given("the user permissions are loaded", async () => {
    // TODO: implement step
});

When("the user has restore_content permission", async ( {page , localStack}) => {
    // Sign in with the default test role for this scenario.
    const { panDomainPrivateKey } = localStack;
    const cookieData = createPanDomainCookie(panDomainPrivateKey);
    
    await page.context().addCookies([
        {
            name: "gutoolsAuth-assym",
            value: cookieData,
            ...panDomainCookieScope,
        },
    ]); 
});

Then(
    "the Restore action should be visible in the snapshot content panel",
    async ({ page }) => {
        // The restore action renders as a button labelled "Restore" in the
        // snapshot content panel header (shown only when the user has
        // restore_content permission). Match the text exactly so it is not
        // confused with the modal's "Restore Version" button.
        await expect(page.getByText("Restore", { exact: true })).toBeVisible({
            timeout: timeout,
        });
    },
);

When("the user does not have restore_content permission", async ( {page, localStack}) => {
    const { panDomainPrivateKey } = localStack;
    const cookieData = createPanDomainCookie(panDomainPrivateKey, "NoRestoreAccess");
    
    await page.context().addCookies([
        {
            name: "gutoolsAuth-assym",
            value: cookieData,
            ...panDomainCookieScope,
        },
    ]); 

    await page.reload({ waitUntil: "domcontentloaded" });
});

Then(
    "the Restore action should not be visible in the snapshot content panel",
    async ({ page }) => {
        // Inverse of the visible case: when the user lacks restore_content
        // permission the "Restore" button is not rendered,
        // so the exact-matched label must be hidden. Match the text exactly so
        // it is not confused with the modal's "Restore Version" button.
        await expect(page.getByText("Restore", { exact: true })).toBeHidden({
            timeout: timeout,
        });
    },
);

// --- Enter key opens the restore modal ----------------------------------------

// The restore modal is the Stand `Modal`/`Dialog`, which mounts its overlay
// (and test id) only while open and removes it on close. Open/closed is
// therefore detected with `toBeVisible()` / `toBeHidden()` on the test id.
const restoreModalLocator = (page: Page) =>
    page.locator('[data-testid="restore-modal"]');

// The React error modal is rendered by Stand only while an error is active.
const errorModalLocator = (page: Page) =>
    page.locator('[data-testid="error-modal"]');

When("I press Enter", async ({ page }) => {
    // The snapshot-list keydown handler opens the modal on Enter (keyCode 13)
    // when the modal is not already displayed.
    await page.keyboard.press("Enter");
});

Then("the restore modal should be displayed", async ({ page }) => {
    await expect(restoreModalLocator(page)).toBeVisible({
        timeout: timeout,
    });
});

Then(
    "snapshot list keyboard navigation should be suspended while the modal is open",
    async ({ page }) => {
        // While the modal is open the arrow-key view toggle is suppressed, so
        // pressing the right arrow must NOT switch to JSON — the toggle label
        // stays on "Show JSON" (HTML view active).
        await page.keyboard.press("ArrowRight");
        await expect(page.getByText("Show JSON", { exact: true })).toBeVisible({
            timeout: timeout,
        });
    },
);

// --- Restore modal can be closed with Cancel or Escape ------------------------

Given("the restore modal is open", async ({ page }) => {
    // Wait until the snapshot content panel has rendered before driving the
    // keyboard — pressing Enter too early (before the content/handlers are
    // ready) does not open the modal. The toggle label is only present once the
    // content panel has loaded.
    await expect(page.getByText("Show JSON", { exact: true })).toBeVisible({
        timeout: timeout,
    });
    // Open the modal via the Enter key, then confirm it is displayed so the
    // close behaviour can be exercised from a known-open state.
    await page.keyboard.press("Enter");
    await expect(restoreModalLocator(page)).toBeVisible({
        timeout: timeout,
    });
});

When("I choose Cancel", async ({ page }) => {
    await page.getByRole("button", { name: "Cancel" }).click();
});

Then("the restore modal should close", async ({ page }) => {
    await expect(restoreModalLocator(page)).toBeHidden({
        timeout: timeout,
    });
});

Then("HTML display mode should be restored", async ({ page }) => {
    // Closing the modal returns the content panel to the HTML view, so the
    // toggle label is back to "Show JSON".
    await expect(page.getByText("Show JSON", { exact: true })).toBeVisible({
        timeout: timeout,
    });
});

When("I reopen the restore modal and press Escape", async ({ page }) => {
    // Reopen with Enter, confirm it is open, then close it with Escape, which
    // react-aria handles while the modal is active.
    await page.keyboard.press("Enter");
    await expect(restoreModalLocator(page)).toBeVisible({
        timeout: timeout,
    });
    await page.keyboard.press("Escape");
});

// --- Restore destinations and source details loaded when modal opens ----------

Given(
    "I am signed in without permission to restore to any stack",
    async ({ page, localStack }) => {
        // The default test user has `restore_content_to_any_stack`, which makes
        // the UI offer every stack as a destination. Re-sign-in as a user that
        // can restore but only to the snapshot's own system, then reload so the
        // freshly fetched permissions drive the destination filtering.
        const { panDomainPrivateKey } = localStack;
        const cookieData = createPanDomainCookie(
            panDomainPrivateKey,
            "RestoreSingleStack",
        );
        await page.context().addCookies([
            {
                name: "gutoolsAuth-assym",
                value: cookieData,
                ...panDomainCookieScope,
            },
        ]);
        await page.reload({ waitUntil: "domcontentloaded" });
    },
);

Given(
    "the restore modal is opened for an active snapshot",
    async ({ page }) => {
        // Start from a loaded snapshot. Enter opens the modal and triggers
        // useRestoreForm to load permissions and destinations.
        await expect(page.getByText("Show JSON", { exact: true })).toBeVisible({
            timeout: timeout,
        });
        await page.keyboard.press("Enter");
        await expect(restoreModalLocator(page)).toBeVisible({
            timeout: timeout,
        });
    },
);

When("destination data is available", async ({ page }) => {
    // The source details and destinations are populated together once the
    // destinations request resolves. Waiting for the source line to appear is a
    // reliable signal that that load has completed.
    await expect(
        page.getByText(/Revision \d+ snapshot/),
    ).toBeVisible({ timeout: destinationsLoadTimeout });
});

Then(
    "I should see source revision and source timestamp details",
    async ({ page }) => {
        // The "From" panel shows "Revision N snapshot[ from secondary]:"
        // followed by an "HH:mm, dd MMMM yyyy" timestamp.
        const source = page.getByTestId("restore-source");
        await expect(source).toBeVisible({ timeout: destinationsLoadTimeout });
        await expect(source).toContainText(/Revision \d+ snapshot/);
        // Assert on the timestamp shape rather than a specific date value.
        await expect(source).toContainText(/\d{2}:\d{2}, \d{2} [A-Z][a-z]+ \d{4}/);
    },
);

Then(
    "I should see destination options filtered by permission rules",
    async ({ page }) => {
        // The test user does not have the "restore to any stack" permission, so
        // of the configured stacks only the one matching the active snapshot's
        // own system is offered. The list is therefore filtered down to a single
        // destination radio option (regardless of whether that system is the
        // primary or the secondary stack).
        await expect(page.getByRole("radio")).toHaveCount(1, {
            timeout: timeout,
        });
    },
);

Then(
    "the current system destination should be pre-selected when present",
    async ({ page }) => {
        // The destination whose system matches the active snapshot is selected
        // by default, so its radio option is checked when the modal opens.
        await expect(page.getByRole("radio")).toBeChecked({ timeout: timeout });
    },
);

// --- Restore confirmation requires both safety checkboxes ---------------------

When("either required safety checkbox is not selected", async ({ page }) => {
    // Select only one of the two required safety checkboxes ("You are not in
    // content"), deliberately leaving the other ("No one else is in the
    // content") unchecked so the "either not selected" condition holds.
    await checkControl(page.getByLabel("You are not in content"));
});

When("I click Restore version", async ({ page }) => {
    await page.getByRole("button", { name: "Restore version" }).click();
});

Then("I should see the confirmation error", async ({ page }) => {
    await expect(
        page.getByText("Confirm both statements to restore this version"),
    ).toBeVisible({ timeout: timeout });
});

When("both required safety checkboxes are selected", async ({ page }) => {
    await checkControl(page.getByLabel("You are not in content"));
    await checkControl(page.getByLabel("No one else is in the content"));
});

Then("the confirmation error should not be shown", async ({ page }) => {
    await expect(
        page.getByText("Confirm both statements to restore this version"),
    ).toBeHidden({ timeout: timeout });
});

// --- Successful restore redirects back to the selected Composer instance ------

Given("a destination is selected", async ({ page }) => {
    // Match the primary "Composer (CODE)" destination by its stack name only.
    // The rest of the radio label ("currently has revision N", "Last revised:
    // ...") is derived from the mock's changeDetails response, so matching the
    // full string makes the locator brittle: when that text differs (or the
    // destination list renders late under multi-worker load on the shared stack)
    // `.check()` would wait for an exact, actionable match up to the 15-minute
    // test timeout, since no action timeout is configured. The pattern excludes
    // "Composer-secondary (CODE)" (no "Composer (CODE)" substring).
    const destination = page
        .getByRole("radio", { name: /Composer \(CODE\)/ })
        .first();
    // Wait for the destination list to finish loading and the primary radio to
    // be enabled (it is disabled until the stack reports available), with a
    // generous but bounded timeout so a genuine problem fails fast rather than
    // hanging for the whole test timeout.
    await expect(destination).toBeEnabled({ timeout: destinationsLoadTimeout });
    await checkControl(destination, { timeout: timeout });
});

When("I submit Restore Version successfully", async ({ page, localStack }) => {
    const contentId = "568c4110e4b0c73bdb0e52df";

    // The restore only proceeds once both safety checkboxes are ticked, so
    // select them first.
    await checkControl(page.getByLabel("You are not in content"));
    await checkControl(page.getByLabel("No one else is in the content"));

    // Clear WireMock's request journal so the assertion below only sees the
    // restore request produced by this submission (the modal's earlier
    // changeDetails calls are discarded).
    await page.request.delete(localStack.mockApiUrl + "/__admin/requests");

    // On success useRestoreForm opens the destination Composer content URL in a
    // new tab. That host redirects to Google auth, so intercept the navigation
    // at the context level (covering the new tab), record the requested URL,
    // and abort it — the redirect step asserts on the captured URL rather than
    // following it.
    capturedRedirectUrl = undefined;
    composerTab = undefined;
    await page.context().route("https://composer.code.dev-gutools.co.uk/**", async (route) => {
        if (route.request().frame().page() !== page) {
            capturedRedirectUrl = route.request().url();
        }
        await route.abort();
    });

    const restoreButton = page.getByRole("button", { name: "Restore version" });
    await expect(restoreButton).toBeEnabled({ timeout: timeout });
    restorerUrlBeforeRestore = page.url();
    const newTabPromise = page.context().waitForEvent("page", { timeout: timeout });
    await restoreButton.click();
    composerTab = await newTabPromise;

    // The restorer first attempts to restore into existing content
    // (PUT /restorer/content/:id, see app/logic/FlexibleApi.scala#restore). The
    // mock returns 204, so this first attempt succeeds and the /restorer/contentRaw
    // fallback is never made. Poll WireMock's request journal until that
    // restore PUT for this content has been recorded.
    type ServeEvent = {
        request: { method: string; url: string; headers: Record<string, string>; body: string };
        response?: { status: number };
    };
    let restoreEvent: ServeEvent | undefined;
    await expect
        .poll(
            async () => {
                const res = await page.request.get(
                    localStack.mockApiUrl + "/__admin/requests",
                );
                const { requests } = (await res.json()) as { requests: ServeEvent[] };
                restoreEvent = requests.find(
                    ({ request }) =>
                        request.method === "PUT" &&
                        request.url === `/restorer/content/${contentId}`,
                );
                return restoreEvent?.response?.status;
            },
            { timeout: timeout },
        )
        .toBe(204);

    // The restore PUT must carry the correct information: the signed-in user as a
    // base64 header (see FlexibleApi.scala) and the snapshot body being restored.
    const headerNames = Object.keys(restoreEvent?.request.headers ?? {}).map((name) => name.toLowerCase());
    expect(headerNames).toContain("x-gu-user-base64");
    expect((restoreEvent?.request.body ?? "").length).toBeGreaterThan(0);
});

Then(
    "the destination Composer content URL should open in a new tab",
    async ({ page }) => {
        const contentId = "568c4110e4b0c73bdb0e52df";
        expect(composerTab).toBeDefined();
        expect(composerTab).not.toBe(page);
        // composerPrefix for "Composer (CODE)" is built from the CODE stage domain.
        const expectedUrl = `https://composer.code.dev-gutools.co.uk/content/${contentId}`;
        await expect.poll(() => capturedRedirectUrl, { timeout: timeout }).toBe(
            expectedUrl,
        );
    },
);

Then(
    "I should land on the same content id in that Composer instance",
    async () => {
        const contentId = "568c4110e4b0c73bdb0e52df";
        // The captured redirect URL (recorded by the submit step) must point at
        // the same content id that was restored, confirming the editor lands on
        // that exact document in the destination Composer instance rather than a
        // different or newly-created one.
        await expect
            .poll(() => capturedRedirectUrl ?? "", { timeout: timeout })
            .toContain(`/content/${contentId}`);
        const { pathname } = new URL(capturedRedirectUrl!);
        expect(pathname).toBe(`/content/${contentId}`);
    },
);

Then(
    "the Restorer should stay on the version history page",
    async ({ page }) => {
        expect(page.url()).toBe(restorerUrlBeforeRestore);
        await expect(restoreModalLocator(page)).toBeHidden({ timeout: timeout });
        await expect(page.getByText("Show JSON", { exact: true })).toBeVisible({
            timeout: timeout,
        });
    },
);

// --- Error in snapshot content loading shows the error modal ------------------

Given("snapshot content loading fails", async ({ page }) => {
    // Make sure the page is interactive (the initial snapshot content has
    // loaded) before arranging the failure, so the navigation in the next step
    // actually triggers a fresh content fetch.
    await expect(page.getByText("Show JSON", { exact: true })).toBeVisible({
        timeout: timeout,
    });

    // Make GET /api/1/version/:system/:content/:timestamp fail on the next fetch.
    // useSnapshotContent forwards the RTK Query error to the viewer slice via
    // setError, which supplies the message displayed by ErrorModal.
    await page.route("**/api/1/version/**", async (route) => {
        await route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ message: "Snapshot content load failed" }),
        });
    });
});

When("the error is published", async ({ page }) => {
    // ArrowDown needs a loaded list; before that it is a no-op and would never
    // trigger the failing fetch. Wait for an active row, then select the next
    // snapshot to exercise the request failure and error-modal path.
    await expect(
        page.locator('[data-testid="snapshot-list-item"][data-active="true"]'),
    ).toHaveCount(1, { timeout: timeout });
    await page.keyboard.press("ArrowDown");
});

Then(
    "I should see the error modal with an explanatory message",
    async ({ page }) => {
        // ErrorModal displays the error held in the Redux viewer slice.
        const errorModal = errorModalLocator(page);
        await expect(errorModal).toBeVisible({ timeout: timeout });
        await expect(errorModal).toContainText("There was a problem");
    },
);

Then("the restore modal should close if it was open", async ({ page }) => {
    // The restore modal was not opened in this scenario and should remain closed.
    await expect(restoreModalLocator(page)).toBeHidden({
        timeout: timeout,
    });
});

// --- No restore destinations shows an error outcome ---------------------------

When(
    "there are no destinations available for the current content",
    async ({ page }) => {
        // fetchRestoreDestinations rejects an empty list; useRestoreForm catches
        // that error and clears the destination choices.
        await page.route(
            "**/api/1/restore/destinations/**",
            async (route) => {
                await route.fulfill({
                    status: 200,
                    contentType: "application/json",
                    body: JSON.stringify([]),
                });
            },
        );

        // The modal already loaded the real destinations when it opened, so
        // close and reopen it to reload destinations through the now-empty
        // endpoint.
        await page.keyboard.press("Escape");
        await expect(restoreModalLocator(page)).toBeHidden({
            timeout: timeout,
        });
        await page.keyboard.press("Enter");
        await expect(restoreModalLocator(page)).toBeVisible({
            timeout: timeout,
        });
    },
);

Then(
    "I should see an error outcome for missing restore destinations",
    async ({ page }) => {
        // An empty destination list leaves no radio options to restore to.
        await expect(page.getByRole("radio")).toHaveCount(0, {
            timeout: timeout,
        });
    },
);

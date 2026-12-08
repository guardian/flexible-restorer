import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";

/**
 * Check a React Aria radio or checkbox. Its native input is visually hidden under
 * the label, so Playwright's `check()` on the input is flaky; click the wrapping
 * label as a user would instead.
 */
export async function checkControl(
    control: Locator,
    options: { timeout?: number } = {},
): Promise<void> {
    if (await control.isChecked(options)) {
        return;
    }
    await control.locator("xpath=ancestor::label[1]").click(options);
    await expect(control).toBeChecked(options);
}

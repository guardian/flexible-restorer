import path from "path";
import { test as base, createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { readSharedStackInfo } from "../setup/shared-stack";
import { stackUrls } from "../setup/constants";

type WorkerFixtures = {
    localStack: { baseUrl: string; mockApiUrl: string; panDomainPrivateKey: string };
};

/**
 * Custom test instance for the BDD steps.
 *
 * It exposes a worker-scoped `localStack` fixture that reuses the single local
 * stack started once for the whole run by global setup (see
 * `e2e-tests/setup/global-setup.ts`) or by `mise run dev:local` during
 * development. Workers use fixed URLs and read the signing key from the shared
 * metadata file. Steps are responsible for
 * navigating to `localStack.baseUrl` and signing in. Import `Given / When / Then`
 * from this module so the generated tests pick up this fixture.
 */
export const test = base.extend<object, WorkerFixtures>({
    localStack: [
        async ({ }, use) => {
            const projectRoot = path.resolve(__dirname, "../..");

            const sharedStack = readSharedStackInfo(projectRoot);
            if (!sharedStack) {
                throw new Error(
                    "The shared stack signing key is missing or unreadable. Restart the local stack before retrying.",
                );
            }

            const { baseUrl, mockApiUrl } = stackUrls();
            await use({
                baseUrl,
                panDomainPrivateKey: sharedStack.panDomainPrivateKey,
                mockApiUrl,
            });
        },
        { scope: "worker", timeout: 12 * 60 * 1000 },
    ],
});

export const { Given, When, Then, Before, After, BeforeStep, AfterStep } =
    createBdd(test);

// Optional pause after every step so you can watch scenarios play out in a
// headed browser. Enable with e.g. `STEP_DELAY=1000` (milliseconds).
const stepDelayMs = Number(process.env.STEP_DELAY ?? 0);
if (stepDelayMs > 0) {
    AfterStep(async () => {
        await new Promise((resolve) => setTimeout(resolve, stepDelayMs));
    });
}

export { expect };

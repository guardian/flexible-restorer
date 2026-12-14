import { stopLocalStack } from "./stack";
import { takeSetupResult } from "./state";

export default async function globalTeardown(): Promise<void> {
    const stack = await takeSetupResult();
    if (stack) await stopLocalStack(stack);
}
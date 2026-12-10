import type { LocalStack } from "./stack";

type StackStartup = Promise<LocalStack | undefined>;

let pendingStack: StackStartup | undefined;

export function trackSetup(startup: StackStartup): StackStartup {
    pendingStack = startup;
    return startup;
}

export async function takeSetupResult(): Promise<LocalStack | undefined> {
    const startup = pendingStack;
    pendingStack = undefined;
    return startup?.catch(() => undefined);
}
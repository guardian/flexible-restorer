import type { LocalStack } from "./stack";

type StackStartup = Promise<LocalStack | undefined>;

let pendingStack: StackStartup | undefined;

export function trackStackStartup(startup: StackStartup): StackStartup {
    pendingStack = startup;
    return startup;
}

export function takeStackStartup(): StackStartup | undefined {
    const startup = pendingStack;
    pendingStack = undefined;
    return startup;
}
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import tls from "node:tls";

/** Directory holding mkcert's `rootCA.pem` and `rootCA-key.pem`. */
export function mkcertCaRoot(): string {
    try {
        return execFileSync("mkcert", ["-CAROOT"], { encoding: "utf8" }).trim();
    } catch (error) {
        throw new Error("mkcert is required for the stack's TLS routes; install it and run `mkcert -install`", { cause: error });
    }
}

export function mkcertRootCertFile(): string {
    return path.join(mkcertCaRoot(), "rootCA.pem");
}

/** Trust the mkcert CA in this process and in child processes such as Playwright workers. */
export function trustLocalCa(): void {
    const caFile = mkcertRootCertFile();
    process.env.NODE_EXTRA_CA_CERTS ??= caFile;
    tls.setDefaultCACertificates([...tls.getCACertificates("default"), fs.readFileSync(caFile, "utf8")]);
}

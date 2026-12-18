# Packaged Restorer smoke

From the repository root, pass a full local image ID or registry digest reference:

```sh
./smoke/run "$IMAGE_ID"
./smoke/run "$REPOSITORY@$MANIFEST_DIGEST"
```

The candidate must match the Docker engine's Linux architecture. CI uses ARM64.

Prerequisites: a working Docker engine with BuildKit, Bash 4+, GNU `timeout`,
and the project's pinned Node/npm tools. The runner installs the existing E2E npm dependencies when
needed. It may pull and build the stack's fixture images. A registry digest
may be pulled with your existing Docker login; the app uses dummy AWS
credentials and local services.

The smoke starts Restorer with the image's shipped launcher and bundled code
and assets. It seeds the same LocalStack fixtures and uses the same mock
Flexible API as browser E2E. The stack checks that `/management/healthcheck`
returns HTTP 200, then tears down. Logs are under `e2e-tests/target/logs`.
The smoke installs no browsers and runs no browser scenarios; the existing E2E
suite still covers browser behavior.

CI smokes the selected ARM64 image before the ECR push, rechecks the tag and
local ID immediately before publishing, and verifies it against the pushed
index, ARM64 manifest, or config digest before CDK synthesis. Both Riff-Raff
publication jobs require that build; main also requires browser E2E.

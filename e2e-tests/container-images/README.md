# Local dev / e2e container stack

These entrypoints run the containerised Restorer used by the e2e suite and
by `mise run dev:local`. The stack is orchestrated by
[the stack entry point](../setup/stack/index.ts) via Testcontainers.

The main app uses `ApplicationContainer` from `@guardian/end-to-end-testing`.
It exposes port `9000` and waits up to ten minutes for HTTP 200 from
`/management/healthcheck`. The stack adds the Vite port, mounts, environment and
dev/prod startup command in [the container definitions](../setup/stack/containers.ts).
It uses the shared application image provided by `ApplicationContainer`;
there is no Restorer image build or `E2E_RESTORER_IMAGE` override.

The repository is bind-mounted at `/app`. The common entrypoint installs the
repository's pinned Java, Node and sbt versions with mise, then runs `npm ci`
before starting the selected dev/prod entrypoint. Dependencies, build outputs
and test logs use container-local tmpfs mounts so parallel runs do not overwrite
host artifacts. Local development can still write logs to the host via `mountLogs`.
Cold starts need network access to download the toolchain and dependencies.

## How traffic flows

[Chekov](https://github.com/guardian/chekov) (`ChekovContainer`) is the routing
hub. It watches Docker, terminates TLS on ports 80/443 with certificates minted
from the local mkcert CA, and routes `*.local.dev-gutools.co.uk` hostnames to
containers by their labels. That wildcard resolves to `127.0.0.1` in public DNS.

```mermaid
flowchart TB
    subgraph devcontainer["Devcontainer / CI runner (Docker host)"]
        playwright["Playwright runner\n(browser + Node requests)"]
        chekov["chekov container\n:80 / :443"]
        subgraph stack["Testcontainers network"]
            restorer["restorer container\nPlay :9000, Vite :5173"]
            localstack["localstack container\nS3 :4566"]
            mock["mock-flexible-api (WireMock)\n:8080"]
        end
    end

    playwright -->|"https://restorer.local.dev-gutools.co.uk"| chekov
    playwright -->|"https://mock-flexible-api.local.dev-gutools.co.uk/__admin"| chekov
    chekov -->|":9000"| restorer
    chekov -->|"restorer-vite → :5173"| restorer
    chekov -->|"localstack.restorer, *.s3.localstack.restorer → :4566"| localstack
    chekov -->|":8080"| mock
    restorer -->|"https://*.s3.localstack.restorer.local.dev-gutools.co.uk\n(dnsmasq → host-gateway)"| chekov
    restorer -->|"http://*.gudiscovery:8080\n(network aliases)"| mock
```

## Key points

- **Chekov routes**:
  - `restorer` → Play (`:9000`)
  - `restorer-vite` → Vite (`:5173`) for modules and HMR over `wss`
  - `localstack.restorer` and `*.s3.localstack.restorer` → LocalStack
  - `mock-flexible-api` → WireMock
  - `oidc.restorer` → OIDC provider
- **The restorer reaches LocalStack through Chekov.** `ApplicationContainer`'s
  `baseDomain` resolves the dev domain to the Docker host, and `caRootCertFile`
  makes the JVM trust the mkcert CA.
- **The restorer calls the mock directly** on its hard-coded
  `*.gudiscovery:8080` hostnames, which are Docker network aliases.
- **TLS trust:** Chromium trusts the mkcert CA through the NSS database that
  `mkcert -install` populates. Node trusts it from the system store that
  `mkcert -install` also updates, via `NODE_USE_SYSTEM_CA=1` in the npm scripts.
- **Signing in:** tests sign in through the app's OAuth flow against
  `OidcProviderContainer`, using the users in
  [`users.json`](../fixtures/oidc-provider/users.json). The container also runs a
  mock directory API for panda's 2FA group check.
- **Host browser (`dev:local`):** the restorer publishes `9000` and `5173` on
  the devcontainer. The host's dev-nginx serves `restorer` and `restorer-vite`
  from those forwarded ports (see [`nginx-mapping.yml`](../../nginx/nginx-mapping.yml)).

## Files

| File | Purpose |
| --- | --- |
| [`entrypoint-dev.sh`](./entrypoint-dev.sh) | Installs the toolchain and dependencies, then runs Vite + `sbt run`. |
| [`entrypoint-prod.sh`](./entrypoint-prod.sh) | Installs the toolchain and dependencies, then builds and runs Restorer in Play Prod mode. |
| [Local stack launcher](../setup/dev.ts) | Starts the stack and keeps it running via `mise run dev:local`. |

# Restorer

Restores snapshotted content back into Composer. The snapshotting itself is taken care of in [flexible-snapshotter](https://github.com/guardian/flexible-snapshotter).

## Before running locally

### Set up

### Install client-side dependencies and build JS/CSS

Tool versions (Node, Java, sbt, Scala) are pinned in `.tool-versions` and managed
with [mise](https://mise.jdx.dev). Install them once with `mise install`, then:

Run `./scripts/setup`.

```
$ npm install
$ npm run build
```

### Get credentials

- Get AWS credentials using the **Restorer developer policy** in [Janus](https://janus.gutools.co.uk/credentials).
- Make sure you have `restore_content` permission on [CODE environment](https://permissions.code.dev-gutools.co.uk/admin)
- Log in to [CODE Workflow](https://workflow.code.dev-gutools.co.uk/dashboard)

Do not make credentials from the broader **Developer** account available to AI
agents. For agent-driven testing, use the mocked stack with `mise run dev:local`.

## Start the app

The client is built with [Vite](https://vite.dev). You can run the app two ways:

### With a built bundle (no hot reloading)

With AWS credentials from the **Restorer developer policy**, run from the
repository root:

```sh
mise run dev
```

This runs `npm run build` followed by `sbt run`. Play serves the bundle from
`public/dist` via the Vite manifest. Re-run `npm run build` (or use
`npm run build:watch`) after client changes. For the mocked stack without AWS
credentials, use `mise run dev:local` instead.

### With hot module reloading (standalone)

Run the Vite dev server alongside Play and point Play at it with
`VITE_DEV_SERVER`:

```
# terminal 1 – Vite dev server (serves modules + HMR on :5173)
$ npm run dev

# terminal 2 – Play, told to load the client from the dev server
$ VITE_DEV_SERVER=http://localhost:5173 sbt -Dlocal=true run
```

Play keeps serving the HTML on :9000 and injects the Vite client, so JS/CSS
changes hot-reload without a page refresh.

```mermaid
flowchart LR
    B[Browser] -->|"https://restorer.local.dev-gutools.co.uk"| DN["host dev-nginx → :9000"]
    DN --> P["Play :9000 (HTML)"]
    B -->|"http/ws://localhost:5173"| V["Vite :5173 (modules + HMR)"]
```

- Host port 9000 is Play itself.
- `VITE_DEV_SERVER=http://localhost:5173` with `VITE_PUBLIC_HOST` unset, so the
  browser loads modules and opens the HMR websocket directly against
  `localhost:5173`.
- Port 5173 must be reachable from the host browser (forward it if running in
  the devcontainer).

The app will then be accessible locally at: <https://restorer.local.dev-gutools.co.uk/>


## Run end-to-end tests

From the repository root, run `mise run test` to start or reuse the
local stack and run the suite. See the [e2e README](e2e-tests/README.md) for
installation, Playwright UI mode, reports, and stack diagnostics.

## Run local stack only - no AWS credentials and all services mocked locally

To run the stack without tests, start Docker with BuildKit support and run:

```
mise run dev:local
```

This starts Chekov, LocalStack, a WireMock flexible-content API mock, an OIDC
provider and Restorer using the same bootstrap code as the e2e suite, and keeps
the stack running until you press Ctrl+C. It needs [mkcert](https://github.com/FiloSottile/mkcert)
with its CA installed; the devcontainer sets this up. Sign in with any email in
[users.json](e2e-tests/fixtures/oidc-provider/users.json) and any password.

Every hostname is routed by [Chekov](https://github.com/guardian/chekov). Play and
Vite get their own hostnames, so HMR needs no path routing:

```mermaid
flowchart LR
    B["Host browser"] -->|"https://*.local.dev-gutools.co.uk"| HC["host Chekov :443"]
    subgraph DC["Devcontainer"]
        T["Playwright tests"]
        UI["Playwright UI :9323"]
        R["Playwright report :9324"]
        C["e2e stack Chekov :80 / :443"]
        subgraph S["e2e stack"]
            P["restorer:9000 (Play)"]
            V["restorer:5173 (Vite)"]
            O["OIDC provider"]
        end
    end
    HC -->|"restorer, restorer-vite,<br/>chekov.restorer, oidc.restorer → :80"| C
    HC -->|"playwright-ui.restorer → :9323"| UI
    HC -->|"playwright-report.restorer → :9324"| R
    T -->|"https://*.local.dev-gutools.co.uk"| C
    C -->|"restorer"| P
    C -->|"restorer-vite (HTTP + WS)"| V
    C -->|"oidc.restorer"| O
```

- The devcontainer publishes ports 80, 9323 and 9324
  ([devenv config](.devcontainer/devenv.yaml)). Port 80 carries the
  `restorer`, `restorer-vite`, `chekov.restorer` and `oidc.restorer` aliases,
  and ports 9323/9324 are labelled `playwright-ui.restorer` and
  `playwright-report.restorer`. Chekov on the host uses these to route the
  hostnames into the devcontainer.
- Inside the devcontainer, the e2e stack's Chekov serves the same hostnames on
  ports 80/443; see the [container README](e2e-tests/container-images/README.md).
- The stack starts the [dev entrypoint](e2e-tests/container-images/entrypoint-dev.sh)
  with `VITE_DEV_SERVER=https://restorer-vite.local.dev-gutools.co.uk` and
  `VITE_PUBLIC_HOST`, so HMR connects over `wss://restorer-vite…:443`.

### Access the e2e stack from the host

The devcontainer exposes the e2e stack's inner Chekov to the host. Rebuild the
devcontainer after pulling these changes so the configuration takes effect.

#### Set up Chekov on the host

1. Stop dev-nginx on the **host** if it is running:

   ```
   sudo nginx -s stop
   ```

2. Install and run [Chekov](https://github.com/guardian/chekov) on the **host**:

   ```
   docker pull ghcr.io/guardian/chekov/nginx:latest

   docker run -d --name chekov --restart unless-stopped \
     -p 80:80 -p 443:443 \
     -v /var/run/docker.sock:/var/run/docker.sock:ro \
     -v "$HOME/Library/Application Support/mkcert:/etc/nginx/mkcert:ro" \
     'ghcr.io/guardian/chekov/nginx:latest'
   ```

3. Check it is running at <https://chekov.local.dev-gutools.co.uk>.

#### Open Restorer, Playwright UI and Playwright report

| What | Run in devcontainer | Open on host |
| --- | --- | --- |
| Restorer | `mise run dev:local` | <https://restorer.local.dev-gutools.co.uk> |
| Chekov inside the e2e stack | `mise run dev:local` | <https://chekov.restorer.local.dev-gutools.co.uk> |
| Playwright UI | `mise run test:ui` | <https://playwright-ui.restorer.local.dev-gutools.co.uk> |
| Playwright report | `mise run test:report` | <https://playwright-report.restorer.local.dev-gutools.co.uk> |

To sign in to Restorer, use `composer.application@guardian.co.uk` (or any email
in [users.json](e2e-tests/fixtures/oidc-provider/users.json)) with any password.
For example, search by composer ID `54931ae2e4b019234074e3c8`.



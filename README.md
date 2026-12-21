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

Play and Vite get their own hostnames, so HMR needs no path routing:

```mermaid
flowchart LR
    B["Host browser"] -->|"https://restorer.local.dev-gutools.co.uk"| DN["host dev-nginx"]
    B -->|"https://restorer-vite.local.dev-gutools.co.uk (HTTP + WS)"| DN
    DN -->|"localhost:9000"| P["restorer:9000 (Play)"]
    DN -->|"localhost:5173"| V["restorer:5173 (Vite)"]
    T["Playwright in devcontainer"] -->|"same hostnames"| C["Chekov :443"]
    C --> P
    C --> V
```

- The restorer container publishes ports 9000 and 5173, which the devcontainer
  forwards to the host. The host's dev-nginx routes both hostnames there
  ([mapping](nginx/nginx-mapping.yml)).
- Inside the devcontainer, [Chekov](https://github.com/guardian/chekov) serves the
  same hostnames on ports 80/443; see the
  [container README](e2e-tests/container-images/README.md).
- The stack starts the [dev entrypoint](e2e-tests/container-images/entrypoint-dev.sh)
  with `VITE_DEV_SERVER=https://restorer-vite.local.dev-gutools.co.uk` and
  `VITE_PUBLIC_HOST`, so HMR connects over `wss://restorer-vite…:443`.



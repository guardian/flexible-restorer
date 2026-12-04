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
- `VITE_DEV_SERVER=http://localhost:5173` with `VITE_PROXIED` unset, so the
  browser loads modules and opens the HMR websocket directly against
  `localhost:5173`. nginx is not involved, and the `websocket: /vite-dev/` entry
  in `nginx/nginx-mapping.yml` is unused.
- Port 5173 must be reachable from the host browser (forward it if running in
  the devcontainer).

The app will then be accessible locally at: <https://restorer.local.dev-gutools.co.uk/>


## Run end-to-end tests

From the repository root, run `mise run test` to start or reuse the
local stack and run the suite. See the [e2e README](e2e-tests/README.md) for
installation, Playwright UI mode, and the other commands.

### E2E reports

CI prints list output and adds GitHub failure annotations. Playwright and Cucumber
HTML reports are uploaded together as the `e2e-report` artifact, retained for 14 days
after successful or failed runs, excluding cancelled runs. Traces and videos are
captured on the first retry, and screenshots only on failure. Failures before
report generation may leave no HTML reports, but any available stack logs are
included in the same artifact. Failed jobs include a direct link to it.

### Stack logs

Use synthetic test data and never log real credentials. Redaction is best-effort,
not a guarantee.

Logs are saved in `e2e-tests/logs/<run-id>/` and kept after the stack stops:

- `stack.log`: startup and cleanup progress, timings and errors.
- `builds/`: image build and pull logs.
- `containers/`: logs from each container.

Run IDs use a UTC timestamp both locally and in CI, such as
`2026-11-17T14-32-08.123Z`.

The terminal prints the log directory. To also stream detailed logs, set
`E2E_DEBUG=1`, for example:

```sh
E2E_DEBUG=1 mise run dev:local
```

## Run local stack only - no AWS credentials and all services mocked locally

To run the stack without tests, start Docker with BuildKit support and run:

```
mise run dev:local
```

This starts LocalStack and Restorer using the same bootstrap code as the e2e suite and
keeps the stack running until you press Ctrl+C.

HMR works through the same origin, routed via nginx:

```mermaid
flowchart LR
    B[Browser] -->|"https://restorer.local.dev-gutools.co.uk"| DN["host dev-nginx<br/>(nginx-mapping.yml → :9000)"]
    DN -->|"localhost:9000"| CN["nginx container :80"]
    CN -->|"/"| P["restorer:9000 (Play)"]
    CN -->|"/vite-dev/ (HTTP + WS)"| V["restorer:5173 (Vite)"]
```

- Host port 9000 is the nginx container's port 80, not Play.
- `entrypoint.dev.sh` sets `VITE_DEV_SERVER=/vite-dev` (same-origin module path)
  and `VITE_PROXIED=true` (HMR connects over `wss://…:443/vite-dev/`).
- The nginx container routes `/vite-dev/` to `restorer:5173` with websocket
  upgrade headers (`e2e-tests/images/nginx-dev.conf.template`).
- The `websocket: /vite-dev/` entry in `nginx/nginx-mapping.yml` makes the host
  dev-nginx pass the websocket upgrade through to :9000; without it HMR fails
  before reaching the container.



# End-to-end tests

The suite is a standalone npm package with its own lockfile. From the repository
root, install it and its pinned Chromium browser:

```sh
npm --prefix e2e-tests ci
npm --prefix e2e-tests run test:install-browser
mise trust mise.toml
```

The devcontainer installs the package, Chromium and the browser's system
dependencies automatically. Full suite runs and local development need a running
Docker daemon; no AWS credentials are required.

| Root command | What it does |
| --- | --- |
| `mise run test` | Generate the Playwright specs from the Gherkin scenarios and run them, starting or reusing a local stack. |
| `mise run test:ui` | Open Playwright UI at `http://localhost:9323`. Start `mise run dev:local` in a separate terminal first. |
| `mise run test:ci` | Run the suite and produce both HTML reports. |
| `mise run test:report` | Serve the latest Playwright HTML report. |
| `mise run debug` | Run the suite with detailed stack logs in the terminal. |
| `mise run dev:local` | Start a long-running local stack in development mode. |
| `mise run dev:local:prod` | Start the local stack with a production build. |
| `mise run help` | List the package scripts. |

CI calls the same package scripts directly, for example
`npm --prefix e2e-tests run test:ci`. Existing root npm aliases such as
`npm test`, `npm run test:ui`, and `npm run dev:local` still work after installing
the e2e package. `npm --prefix e2e-tests run test:unit` runs the stack helper
tests and typecheck without a browser or Docker.

| Environment variable | Effect |
| --- | --- |
| `E2E_DEBUG=1` | Stream detailed stack logs. Works with stack commands too, e.g. `E2E_DEBUG=1 mise run dev:local`. |
| `REPORT=1` | Also generate the Cucumber HTML report (enabled by `test:ci`). |
| `HEADED=1` | Show the browser during a regular test run. |
| `SLOWMO=<ms>` | Slow down Playwright actions. |
| `STEP_DELAY=<ms>` | Pause after each BDD step. |

For report retention and diagnostics paths, see the [root README](../README.md#e2e-reports).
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
Docker daemon, free ports 80 and 443 for [Chekov](https://github.com/guardian/chekov),
and [mkcert](https://github.com/FiloSottile/mkcert) with its CA installed
(`mkcert -install`); the devcontainer sets this up. No AWS credentials are required.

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

Use mise from the repository root, or call the e2e package scripts directly,
as CI does with `npm --prefix e2e-tests run test:ci`.
`npm --prefix e2e-tests run test:unit` runs the stack helper tests and typecheck
without a browser or Docker.

For a faster local test loop, leave `mise run dev:local` running in one terminal
and run `mise run test` or `mise run test:ui` in another. Dev and managed stacks
use the same host ports: nginx/Restorer `9000`, LocalStack `10020`, and the mock
API `10024`. Only one Restorer stack can run on those ports at a time.

Playwright probes all three endpoints before reading the shared metadata file.
A healthy stack is reused locally and left running; CI requires a fresh stack.
If every connection is refused, `mise run test` starts a stack. For partial or
unhealthy responses, wait for the stack or stop it before retrying. The file
holds the PanDomain signing key and the run ID for cleanup, not the endpoints.
If the stack is healthy but its key is missing, restart it with `mise run dev:local`.

| Environment variable | Effect |
| --- | --- |
| `E2E_DEBUG=1` | Stream detailed stack logs. Works with stack commands too, e.g. `E2E_DEBUG=1 mise run dev:local`. |
| `REPORT=1` | Also generate the Cucumber HTML report (enabled by `test:ci`). |
| `HEADED=1` | Show the browser during a regular test run. |
| `SLOWMO=<ms>` | Slow down Playwright actions. |
| `STEP_DELAY=<ms>` | Pause after each BDD step. |

## Folder layout

```text
e2e-tests/
	playwright.config.ts
	features/                 Gherkin scenarios
	steps/                    Step definitions and Playwright fixtures
	fixtures/                 Static seed data
	setup/
		global-setup.ts         Playwright stack setup and cleanup
		shared-stack.ts         Reuse a running stack
		dev.ts                  Long-running local stack
		local-ca.ts             mkcert CA lookup and Node trust
		stack/
			index.ts              Startup and teardown order
			containers.ts         Container definitions and Chekov hostnames
			seed-s3.ts            LocalStack data seeding
	container-images/         App entrypoints
	target/                   Generated tests, results, reports, and logs
```

## Reports and stack logs

Playwright writes its HTML report to `target/playwright-report/`. When enabled,
the Cucumber HTML report goes to `target/cucumber-report/`. CI adds GitHub failure
annotations and uploads both reports and available stack logs as `e2e-report`
for 14 days after successful or failed runs, excluding cancelled runs. Traces
and videos are captured on the first retry and screenshots on failure. Failed
jobs link to the artifact even if startup failed before reports could be generated.

Local and CI diagnostics are kept under `target/logs/<run-id>/` after the stack
stops. Run IDs are UTC timestamps, for example `2026-11-17T14-32-08.123Z`.
Start with `stack.log` for startup and cleanup progress, timings, and errors.
Container output goes under `containers/`, and Chekov's nginx and routing logs
under `extra/chekov/`. Use synthetic test data and never log real credentials. Log
redaction is best-effort, not a guarantee.

The suite uses two Playwright workers locally and in CI because they share one
stack, and more Chromium instances can exhaust devcontainer memory.
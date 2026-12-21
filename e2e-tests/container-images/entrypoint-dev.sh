#!/usr/bin/env bash

set -euo pipefail

mise trust /app/.tool-versions
mise install java node sbt
mise reshim
npm ci

# Inside Docker, localhost points at this container, not the host machine.
export AWS_ENDPOINT_URL_S3="${AWS_ENDPOINT_URL_S3:-http://host.docker.internal:9002}"
export AWS_REGION="${AWS_REGION:-eu-west-1}"
export AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-test-access-key-id}"
export AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-test-secret-access-key}"

# Run the Vite dev server (port 5173) for hot module reloading. Play keeps port
# 9000 and serves the HTML, injecting the Vite client from VITE_DEV_SERVER (the
# dev server's own Chekov hostname, set by the stack). VITE_PUBLIC_HOST tells
# Vite to serve HMR over wss on that hostname. Play's `sbt run` recompiles
# changed Scala sources on the next request.
npm run dev &

exec sbt -Dlocal=true run

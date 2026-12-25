#!/usr/bin/env bash
# Run a command with PGPASSWORD set from the SEC pipeline's .env, reading only
# that one variable and never printing it. Usage: scripts/with-sec-db.sh <command...>
set -euo pipefail
source "$(dirname "$0")/pipeline-env.sh"

password="$(pipeline_value POSTGRES_PASSWORD)"
PGPASSWORD="$password" exec "$@"

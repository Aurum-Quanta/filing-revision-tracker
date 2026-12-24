#!/usr/bin/env bash
# Run a command with PGPASSWORD set from the SEC pipeline's .env, reading only
# that one variable and never printing it. Usage: scripts/with-sec-db.sh <command...>
set -euo pipefail

PIPELINE_ENV="${SEC_PIPELINE_ENV:-$(dirname "$0")/../../sec-restatement-analysis/.env}"

if [[ ! -f "$PIPELINE_ENV" ]]; then
  echo "pipeline .env not found at $PIPELINE_ENV (set SEC_PIPELINE_ENV)" >&2
  exit 1
fi

password_line="$(grep -E '^POSTGRES_PASSWORD=' "$PIPELINE_ENV" | tail -n 1 || true)"
if [[ -z "$password_line" ]]; then
  echo "POSTGRES_PASSWORD is not set in $PIPELINE_ENV" >&2
  exit 1
fi

password="${password_line#POSTGRES_PASSWORD=}"
password="${password%\"}"; password="${password#\"}"
password="${password%\'}"; password="${password#\'}"

PGPASSWORD="$password" exec "$@"

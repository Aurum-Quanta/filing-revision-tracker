#!/usr/bin/env bash
# Run a command with SEC_USER_AGENT set from the SEC pipeline's .env: the
# identification the SEC asks automated clients to send. Reads only that one
# variable and never prints it. Usage: scripts/with-sec-contact.sh <command...>
set -euo pipefail
source "$(dirname "$0")/pipeline-env.sh"

user_agent="$(pipeline_value SEC_USER_AGENT)"
SEC_USER_AGENT="$user_agent" exec "$@"

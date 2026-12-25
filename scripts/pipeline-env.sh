# Sourced by the with-sec-*.sh wrappers. pipeline_value NAME prints the value of
# NAME from the SEC pipeline's .env (quotes removed) for the caller to capture;
# the wrappers pass it to their command and never echo it.
PIPELINE_ENV="${SEC_PIPELINE_ENV:-$(dirname "${BASH_SOURCE[0]}")/../../sec-restatement-analysis/.env}"

pipeline_value() {
  local name="$1" line value
  if [[ ! -f "$PIPELINE_ENV" ]]; then
    echo "pipeline .env not found at $PIPELINE_ENV (set SEC_PIPELINE_ENV)" >&2
    return 1
  fi
  line="$(grep -E "^${name}=" "$PIPELINE_ENV" | tail -n 1 || true)"
  if [[ -z "$line" ]]; then
    echo "$name is not set in $PIPELINE_ENV" >&2
    return 1
  fi
  value="${line#"${name}"=}"
  value="${value%\"}"; value="${value#\"}"
  value="${value%\'}"; value="${value#\'}"
  printf '%s' "$value"
}

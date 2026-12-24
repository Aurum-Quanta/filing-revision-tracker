"""Read-only connection to the SEC pipeline's Postgres database."""

import os

import psycopg

# The pipeline's docker-compose settings, used when the matching standard libpq
# variable is unset. There is no password default: set PGPASSWORD to the
# pipeline's POSTGRES_PASSWORD.
_DEFAULT_FOR_LIBPQ_VARIABLE = {
    "PGHOST": ("host", "127.0.0.1"),
    "PGPORT": ("port", "5433"),
    "PGDATABASE": ("dbname", "sec"),
    "PGUSER": ("user", "sec"),
}

# Matches the work_mem the pipeline sets before building int_restatements, which
# sorts the same table the same way.
SORT_WORK_MEM = "512MB"
_SESSION_OPTIONS = f"-c default_transaction_read_only=on -c work_mem={SORT_WORK_MEM}"


def connect() -> psycopg.Connection:
    """Open a connection on which every transaction is read-only."""
    defaults = {
        parameter: value
        for variable, (parameter, value) in _DEFAULT_FOR_LIBPQ_VARIABLE.items()
        if variable not in os.environ
    }
    return psycopg.connect(**defaults, options=_SESSION_OPTIONS)

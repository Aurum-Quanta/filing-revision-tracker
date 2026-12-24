"""Against the live pipeline database; skipped when it cannot be reached."""

import psycopg
import pytest

from sources.sec.acceptance import run, top_companies
from sources.sec.database import connect

COMPANIES_CHECKED = 1


@pytest.fixture(scope="module")
def connection():
    try:
        with connect() as live_connection:
            yield live_connection
    except psycopg.OperationalError as error:
        pytest.skip(f"pipeline database unavailable: {error.__class__.__name__}")


def test_connection_is_read_only(connection):
    with connection.cursor() as cursor:
        cursor.execute("show default_transaction_read_only")
        assert cursor.fetchone() == ("on",)


def test_engine_reproduces_most_revised_company(connection):
    ciks = top_companies(connection, COMPANIES_CHECKED)

    result, _ = run(ciks)

    assert result.matched > 0
    assert result.is_exact, result.examples

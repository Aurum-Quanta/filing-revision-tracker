"""Stream the pipeline's numeric facts as engine Reports, in the engine's order."""

from collections.abc import Iterator, Sequence

import psycopg
from psycopg import sql

from engine import Report

# The pipeline's definition of one described fact (int_restatements partition).
FIGURE_KEY = (
    "cik",
    "coregistrant",
    "segments",
    "tag",
    "period_end_date",
    "qtrs",
    "unit_of_measure",
)
_TEXT_KEY_COLUMNS = {"coregistrant", "segments", "tag", "unit_of_measure"}
FETCH_BATCH_ROWS = 50_000


def figure_order_by() -> sql.Composed:
    """ORDER BY terms for the figure key that sort exactly as Python compares.

    Text is ordered bytewise (collation "C"); for UTF-8 that is code point
    order, which is how Python compares strings. The database's default
    en_US collation would not be, and the engine rejects input whose order
    disagrees with Python's.
    """
    return sql.SQL(", ").join(
        sql.SQL('{} collate "C"').format(sql.Identifier(column))
        if column in _TEXT_KEY_COLUMNS
        else sql.Identifier(column)
        for column in FIGURE_KEY
    )


def cik_filter(ciks: Sequence[int] | None) -> sql.Composable:
    if ciks is None:
        return sql.SQL("")
    return sql.SQL("where cik = any({}::bigint[])").format(sql.Literal(list(ciks)))


def read_reports(
    connection: psycopg.Connection, ciks: Sequence[int] | None = None
) -> Iterator[Report]:
    """Yield every fact, or every fact of the given companies, as a Report."""
    query = sql.SQL(
        "select {key}, filed_date, value, adsh "
        "from public_marts.fct_financial_fact {where} "
        "order by {order}, filed_date"
    ).format(
        key=sql.SQL(", ").join(map(sql.Identifier, FIGURE_KEY)),
        where=cik_filter(ciks),
        order=figure_order_by(),
    )
    with connection.cursor(name="sec_reports") as cursor:
        cursor.itersize = FETCH_BATCH_ROWS
        cursor.execute(query)
        for row in cursor:
            yield report_from_row(row)


def report_from_row(row: tuple) -> Report:
    """Map (figure key..., filed_date, value, adsh) to a Report."""
    key_width = len(FIGURE_KEY)
    filed_date, value, adsh = row[key_width:]
    return Report(row[:key_width], filed_date, value, adsh)

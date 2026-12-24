"""Acceptance test: the engine must reproduce the pipeline's int_restatements.

Usage:
    python -m sources.sec.acceptance --top 20   # the 20 companies with most revisions
    python -m sources.sec.acceptance --all      # every company

Reads only. Both sides are streamed in the same figure-key order and merged, so
nothing is written to the pipeline's database and memory stays flat.
"""

import argparse
import time
from collections import Counter
from collections.abc import Iterable, Iterator, Sequence
from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal, localcontext

import psycopg
from psycopg import sql

from sources.sec.database import connect
from sources.sec.reports import FIGURE_KEY, cik_filter, figure_order_by
from sources.sec.revisions import SecRevision, detect_sec_revisions

COMPARED_COLUMNS = tuple(name for name in SecRevision._fields if name != "changes")
_KEY_WIDTH = len(FIGURE_KEY)
_PCT_REVISION = COMPARED_COLUMNS.index("pct_revision")
_ABSOLUTE_REVISION = COMPARED_COLUMNS.index("absolute_revision")
_FIRST_VALUE = COMPARED_COLUMNS.index("first_reported_value")
# Enough digits that rounding our exact ratio to the stored scale is done once.
_RATIO_PRECISION = 100
EXAMPLES_KEPT = 10


@dataclass
class Comparison:
    matched: int = 0
    only_engine: int = 0
    only_pipeline: int = 0
    mismatched_columns: Counter = field(default_factory=Counter)
    examples: list[str] = field(default_factory=list)
    engine_companies: set[int] = field(default_factory=set)
    pipeline_companies: set[int] = field(default_factory=set)

    @property
    def is_exact(self) -> bool:
        return not (self.only_engine or self.only_pipeline or self.mismatched_columns)

    def note(self, text: str) -> None:
        if len(self.examples) < EXAMPLES_KEPT:
            self.examples.append(text)


def compare(engine_rows: Iterable[tuple], pipeline_rows: Iterable[tuple]) -> Comparison:
    """Merge two key-sorted streams of COMPARED_COLUMNS tuples."""
    result = Comparison()
    ours_stream, theirs_stream = iter(engine_rows), iter(pipeline_rows)
    ours, theirs = next(ours_stream, None), next(theirs_stream, None)
    while ours is not None or theirs is not None:
        if theirs is None or (
            ours is not None and ours[:_KEY_WIDTH] < theirs[:_KEY_WIDTH]
        ):
            result.only_engine += 1
            result.engine_companies.add(ours[0])
            result.note(f"only in engine: {ours[:_KEY_WIDTH]}")
            ours = next(ours_stream, None)
        elif ours is None or theirs[:_KEY_WIDTH] < ours[:_KEY_WIDTH]:
            result.only_pipeline += 1
            result.pipeline_companies.add(theirs[0])
            result.note(f"only in pipeline: {theirs[:_KEY_WIDTH]}")
            theirs = next(theirs_stream, None)
        else:
            _compare_matched_rows(ours, theirs, result)
            ours, theirs = next(ours_stream, None), next(theirs_stream, None)
    return result


def _compare_matched_rows(ours: tuple, theirs: tuple, result: Comparison) -> None:
    result.matched += 1
    result.engine_companies.add(ours[0])
    result.pipeline_companies.add(theirs[0])
    for position, column in enumerate(COMPARED_COLUMNS):
        if position == _PCT_REVISION:
            same = _same_ratio(ours, theirs[position])
        else:
            same = ours[position] == theirs[position]
        if not same:
            result.mismatched_columns[column] += 1
            result.note(
                f"{column} differs for {ours[:_KEY_WIDTH]}: "
                f"engine {ours[position]!r}, pipeline {theirs[position]!r}"
            )


def _same_ratio(ours: tuple, stored: Decimal | None) -> bool:
    """Our exact ratio, rounded to the scale Postgres stored it at, equals it."""
    first_value = ours[_FIRST_VALUE]
    if first_value == 0 or stored is None:
        return first_value == 0 and stored is None
    with localcontext(prec=_RATIO_PRECISION):
        exact = ours[_ABSOLUTE_REVISION] / abs(first_value)
        stored_scale = Decimal(1).scaleb(stored.as_tuple().exponent)
        return exact.quantize(stored_scale, rounding=ROUND_HALF_UP) == stored


def read_pipeline_rows(
    connection: psycopg.Connection, ciks: Sequence[int] | None
) -> Iterator[tuple]:
    query = sql.SQL(
        "select {columns} from public_marts.int_restatements {where} order by {order}"
    ).format(
        columns=sql.SQL(", ").join(map(sql.Identifier, COMPARED_COLUMNS)),
        where=cik_filter(ciks),
        order=figure_order_by(),
    )
    with connection.cursor(name="pipeline_revisions") as cursor:
        cursor.execute(query)
        yield from cursor


def top_companies(connection: psycopg.Connection, count: int) -> list[int]:
    with connection.cursor() as cursor:
        cursor.execute(
            "select cik from public_marts.int_restatements "
            "group by cik order by count(*) desc, cik limit %s",
            (count,),
        )
        return [cik for (cik,) in cursor.fetchall()]


def run(ciks: Sequence[int] | None) -> tuple[Comparison, float]:
    with connect() as engine_connection, connect() as pipeline_connection:
        started = time.perf_counter()
        engine_rows = (
            revision[: len(COMPARED_COLUMNS)]
            for revision in detect_sec_revisions(engine_connection, ciks)
        )
        result = compare(engine_rows, read_pipeline_rows(pipeline_connection, ciks))
        return result, time.perf_counter() - started


def report(result: Comparison, elapsed_seconds: float) -> None:
    print(f"matched rows:            {result.matched:,}")
    print(f"only in engine:          {result.only_engine:,}")
    print(f"only in pipeline:        {result.only_pipeline:,}")
    print(f"engine companies:        {len(result.engine_companies):,}")
    print(f"pipeline companies:      {len(result.pipeline_companies):,}")
    print(f"mismatched columns:      {dict(result.mismatched_columns) or 'none'}")
    for example in result.examples:
        print(f"  {example}")
    print(f"elapsed:                 {elapsed_seconds / 60:.1f} min")
    print("RESULT: EXACT MATCH" if result.is_exact else "RESULT: DIFFERENCES FOUND")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    scope = parser.add_mutually_exclusive_group(required=True)
    scope.add_argument("--top", type=int, help="compare the N most-revised companies")
    scope.add_argument("--all", action="store_true", help="compare every company")
    arguments = parser.parse_args()

    ciks = None
    if arguments.top:
        with connect() as connection:
            ciks = top_companies(connection, arguments.top)
    result, elapsed_seconds = run(ciks)
    report(result, elapsed_seconds)
    raise SystemExit(0 if result.is_exact else 1)


if __name__ == "__main__":
    main()

"""SEC revisions: the engine's results in the pipeline's int_restatements terms."""

from collections.abc import Iterator, Mapping, Sequence
from datetime import date
from decimal import Decimal
from typing import NamedTuple

import psycopg

from engine import Change, Revision, detect_revisions
from sources.sec.reports import read_reports

# The pipeline's restatement_rounding_threshold (dbt_project.yml): a change
# under one tenth of one percent of the first value is a change in reported
# precision, not a revision.
ROUNDING_THRESHOLD = Decimal("0.001")


class SecRevision(NamedTuple):
    """One revised figure, with int_restatements' column names and meanings."""

    cik: int
    coregistrant: str
    segments: str
    tag: str
    period_end_date: date
    qtrs: int
    unit_of_measure: str
    first_reported_value: Decimal
    first_filed_date: date
    first_adsh: str
    latest_reported_value: Decimal
    latest_filed_date: date
    latest_adsh: str
    n_reports: int
    n_distinct_values: int
    absolute_revision: Decimal
    pct_revision: Decimal | None
    first_revision_filed_date: date
    revising_adsh: str
    days_to_first_revision: int
    revising_form_type: str | None
    revision_direction: str
    changes: tuple[Change, ...]


def detect_sec_revisions(
    connection: psycopg.Connection, ciks: Sequence[int] | None = None
) -> Iterator[SecRevision]:
    """Run the engine over the pipeline's facts, in figure-key order."""
    form_types = load_form_types(connection)
    revisions = detect_revisions(
        read_reports(connection, ciks), materiality_threshold=ROUNDING_THRESHOLD
    )
    for revision in revisions:
        yield to_sec_revision(revision, form_types)


def load_form_types(connection: psycopg.Connection) -> dict[str, str]:
    with connection.cursor() as cursor:
        cursor.execute("select adsh, form_type from public_marts.dim_filing")
        return dict(cursor.fetchall())


def to_sec_revision(revision: Revision, form_types: Mapping[str, str]) -> SecRevision:
    first, latest, departure = (
        revision.first,
        revision.latest,
        revision.first_departure,
    )
    return SecRevision(
        *revision.figure,
        first_reported_value=first.value,
        first_filed_date=first.published,
        first_adsh=first.source_ref,
        latest_reported_value=latest.value,
        latest_filed_date=latest.published,
        latest_adsh=latest.source_ref,
        n_reports=revision.report_count,
        n_distinct_values=revision.distinct_value_count,
        absolute_revision=revision.absolute_change,
        pct_revision=revision.relative_change,
        first_revision_filed_date=departure.published,
        revising_adsh=departure.source_ref,
        days_to_first_revision=revision.days_to_first_departure,
        # The pipeline left-joins the form type: a revision stays a revision
        # if the revising filing is missing from dim_filing.
        revising_form_type=form_types.get(departure.source_ref),
        revision_direction="increase" if revision.is_increase else "decrease",
        changes=revision.changes,
    )

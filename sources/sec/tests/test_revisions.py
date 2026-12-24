from datetime import date
from decimal import Decimal

from engine import Report, detect_revisions
from sources.sec.revisions import ROUNDING_THRESHOLD, to_sec_revision

FIGURE = (1750, "", "", "Assets", date(2023, 12, 31), 0, "USD")


def revision_of(*values_and_dates):
    reports = [
        Report(FIGURE, date.fromisoformat(published), Decimal(value), adsh)
        for value, published, adsh in values_and_dates
    ]
    [revision] = detect_revisions(reports, materiality_threshold=ROUNDING_THRESHOLD)
    return revision


def test_maps_engine_revision_to_pipeline_columns():
    revision = revision_of(
        ("1000", "2024-02-01", "0000001750-24-000001"),
        ("1100", "2024-05-01", "0000001750-24-000002"),
        ("1200", "2025-02-01", "0000001750-25-000001"),
    )

    row = to_sec_revision(revision, {"0000001750-24-000002": "10-Q"})

    assert row[:7] == FIGURE
    assert row.first_reported_value == Decimal("1000")
    assert row.first_filed_date == date(2024, 2, 1)
    assert row.first_adsh == "0000001750-24-000001"
    assert row.latest_reported_value == Decimal("1200")
    assert row.latest_adsh == "0000001750-25-000001"
    assert row.n_reports == 3
    assert row.n_distinct_values == 3
    assert row.absolute_revision == Decimal("200")
    assert row.pct_revision == Decimal("0.2")
    assert row.first_revision_filed_date == date(2024, 5, 1)
    assert row.revising_adsh == "0000001750-24-000002"
    assert row.days_to_first_revision == 90
    assert row.revising_form_type == "10-Q"
    assert row.revision_direction == "increase"
    assert len(row.changes) == 2


def test_missing_form_type_stays_a_revision_with_no_form():
    revision = revision_of(("1000", "2024-02-01", "a"), ("900", "2025-02-01", "b"))

    row = to_sec_revision(revision, {})

    assert row.revising_form_type is None
    assert row.revision_direction == "decrease"

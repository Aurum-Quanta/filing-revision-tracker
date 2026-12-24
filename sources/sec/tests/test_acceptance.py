from datetime import date
from decimal import Decimal

from engine import Report, detect_revisions
from sources.sec.acceptance import COMPARED_COLUMNS, compare
from sources.sec.revisions import ROUNDING_THRESHOLD, to_sec_revision


def sec_row(cik, first, latest):
    figure = (cik, "", "", "Assets", date(2023, 12, 31), 0, "USD")
    reports = [
        Report(figure, date(2024, 2, 1), Decimal(first), "a"),
        Report(figure, date(2025, 2, 1), Decimal(latest), "b"),
    ]
    [revision] = detect_revisions(reports, materiality_threshold=ROUNDING_THRESHOLD)
    return to_sec_revision(revision, {"b": "10-K"})


def as_compared(row):
    return row[: len(COMPARED_COLUMNS)]


def test_identical_streams_match_exactly():
    rows = [as_compared(sec_row(1, "100", "90")), as_compared(sec_row(2, "5", "7"))]

    result = compare(rows, rows)

    assert result.is_exact
    assert result.matched == 2
    assert result.engine_companies == result.pipeline_companies == {1, 2}


def test_rows_missing_from_either_side_are_counted():
    first, second, third = (as_compared(sec_row(cik, "100", "90")) for cik in (1, 2, 3))

    result = compare([first, second], [second, third])

    assert (result.matched, result.only_engine, result.only_pipeline) == (1, 1, 1)
    assert not result.is_exact


def test_differing_column_is_named():
    ours = sec_row(1, "100", "90")
    theirs = ours._replace(revising_form_type="10-K/A")

    result = compare([as_compared(ours)], [as_compared(theirs)])

    assert dict(result.mismatched_columns) == {"revising_form_type": 1}


def test_ratio_matches_when_rounded_to_stored_scale():
    ours = sec_row(1, "3", "4")
    stored = ours._replace(pct_revision=Decimal("0.33333333333333333333"))

    assert compare([as_compared(ours)], [as_compared(stored)]).is_exact


def test_ratio_rounding_error_is_caught():
    ours = sec_row(1, "3", "5")
    stored = ours._replace(pct_revision=Decimal("0.66666666666666666666"))

    assert dict(
        compare([as_compared(ours)], [as_compared(stored)]).mismatched_columns
    ) == {"pct_revision": 1}


def test_zero_origin_has_no_ratio_on_either_side():
    ours = sec_row(1, "0", "5")

    assert ours.pct_revision is None
    assert compare([as_compared(ours)], [as_compared(ours)]).is_exact

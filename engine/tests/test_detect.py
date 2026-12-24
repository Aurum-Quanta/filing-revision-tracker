from datetime import date
from decimal import Decimal

import pytest

from engine import Change, Report, UnsortedInputError, detect_revisions

ONE_TENTH_OF_ONE_PERCENT = Decimal("0.001")
FIGURE = ("company-1", "Revenue")
OTHER_FIGURE = ("company-1", "Profit")


def report(value, published, source_ref="doc-a", figure=FIGURE):
    as_decimal = None if value is None else Decimal(value)
    return Report(figure, date.fromisoformat(published), as_decimal, source_ref)


def detect(*reports, threshold=ONE_TENTH_OF_ONE_PERCENT):
    return list(detect_revisions(reports, materiality_threshold=threshold))


def test_single_report_is_not_a_revision():
    assert detect(report("100", "2024-01-01")) == []


def test_unchanged_value_on_two_dates_is_not_a_revision():
    assert detect(report("100", "2024-01-01"), report("100", "2025-01-01")) == []


def test_material_change_is_a_revision():
    first = report("100", "2024-01-01", "doc-a")
    latest = report("90", "2025-01-01", "doc-b")

    [revision] = detect(first, latest)

    assert revision.figure == FIGURE
    assert revision.first == first
    assert revision.latest == latest
    assert revision.first_departure == latest
    assert revision.report_count == 2
    assert revision.distinct_value_count == 2
    assert revision.absolute_change == Decimal("-10")
    assert revision.relative_change == Decimal("-0.1")
    assert not revision.is_increase
    assert revision.days_to_first_departure == 366


def test_change_below_threshold_is_precision_not_revision():
    assert detect(report("100000", "2024-01-01"), report("100099", "2025-01-01")) == []


def test_change_exactly_at_threshold_is_a_revision():
    assert (
        len(detect(report("100000", "2024-01-01"), report("100100", "2025-01-01"))) == 1
    )


def test_threshold_applies_to_magnitude_of_negative_first_value():
    assert (
        detect(report("-100000", "2024-01-01"), report("-100099", "2025-01-01")) == []
    )
    assert (
        len(detect(report("-100000", "2024-01-01"), report("-99900", "2025-01-01")))
        == 1
    )


def test_move_off_zero_is_always_material():
    [revision] = detect(report("0", "2024-01-01"), report("0.0001", "2025-01-01"))

    assert revision.relative_change is None
    assert revision.is_increase


def test_zero_threshold_treats_any_difference_as_material():
    assert (
        len(
            detect(
                report("100000", "2024-01-01"),
                report("100001", "2025-01-01"),
                threshold=Decimal("0"),
            )
        )
        == 1
    )


def test_value_changed_then_restored_is_not_a_revision():
    assert (
        detect(
            report("100", "2023-01-01"),
            report("120", "2024-01-01"),
            report("100", "2025-01-01"),
        )
        == []
    )


def test_equal_decimals_with_different_scale_are_the_same_value():
    assert detect(report("100.0", "2024-01-01"), report("100.00", "2025-01-01")) == []


def test_first_departure_skips_sub_threshold_changes():
    wobble = report("100.05", "2024-01-01", "doc-b")
    departure = report("110", "2024-06-01", "doc-c")
    latest = report("111", "2025-01-01", "doc-d")

    [revision] = detect(report("100", "2023-01-01", "doc-a"), wobble, departure, latest)

    assert revision.first_departure == departure
    assert revision.days_to_first_departure == 517


def test_changes_lists_every_change_in_publication_order():
    first = report("100", "2023-01-01", "doc-a")
    wobble = report("100.05", "2023-06-01", "doc-b")
    repeat = report("100.05", "2024-01-01", "doc-c")
    latest = report("90", "2025-01-01", "doc-d")

    [revision] = detect(first, wobble, repeat, latest)

    assert revision.changes == (Change(first, wobble), Change(repeat, latest))
    assert revision.report_count == 4
    assert revision.distinct_value_count == 3


def test_same_date_conflict_keeps_highest_source_ref_even_with_lower_value():
    first = report("100", "2024-01-01")
    kept = report("80", "2025-01-01", "doc-z")

    [revision] = detect(first, kept, report("90", "2025-01-01", "doc-b"))

    assert revision.latest == kept
    assert revision.report_count == 2


def test_same_date_conflict_within_one_document_keeps_highest_value():
    first = report("100", "2024-01-01")
    kept = report("90", "2025-01-01", "doc-b")

    [revision] = detect(first, report("80", "2025-01-01", "doc-b"), kept)

    assert revision.latest == kept


def test_conflict_on_a_single_date_is_not_a_revision():
    assert (
        detect(
            report("100", "2024-01-01", "doc-a"), report("90", "2024-01-01", "doc-b")
        )
        == []
    )


def test_reports_without_a_value_are_skipped():
    assert detect(report("100", "2024-01-01"), report(None, "2025-01-01")) == []

    [revision] = detect(
        report(None, "2023-01-01"),
        report("100", "2024-01-01"),
        report("90", "2025-01-01"),
    )
    assert revision.first.value == Decimal("100")


def test_figures_are_detected_independently_in_input_order():
    revisions = detect(
        report("100", "2024-01-01", figure=("a",)),
        report("90", "2025-01-01", figure=("a",)),
        report("100", "2024-01-01", figure=("b",)),
        report("100", "2025-01-01", figure=("b",)),
        report("50", "2024-01-01", figure=("c",)),
        report("60", "2025-01-01", figure=("c",)),
    )

    assert [revision.figure for revision in revisions] == [("a",), ("c",)]


def test_dates_out_of_order_within_a_figure_are_rejected():
    with pytest.raises(UnsortedInputError):
        detect(report("100", "2025-01-01"), report("90", "2024-01-01"))


def test_figures_out_of_order_are_rejected():
    with pytest.raises(UnsortedInputError):
        detect(
            report("100", "2024-01-01", figure=FIGURE),
            report("100", "2024-01-01", figure=OTHER_FIGURE),
        )


def test_order_is_checked_for_reports_without_a_value():
    with pytest.raises(UnsortedInputError):
        detect(report(None, "2025-01-01"), report("90", "2024-01-01"))


def test_float_values_are_rejected():
    inexact = Report(FIGURE, date(2024, 1, 1), 100.0, "doc-a")
    with pytest.raises(TypeError):
        list(
            detect_revisions([inexact], materiality_threshold=ONE_TENTH_OF_ONE_PERCENT)
        )


def test_negative_threshold_is_rejected():
    with pytest.raises(ValueError):
        detect(report("100", "2024-01-01"), threshold=Decimal("-0.001"))


def test_float_threshold_is_rejected():
    with pytest.raises(TypeError):
        detect(report("100", "2024-01-01"), threshold=0.001)

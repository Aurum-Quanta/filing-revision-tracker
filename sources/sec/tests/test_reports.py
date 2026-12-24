from datetime import date
from decimal import Decimal

from engine import Report
from sources.sec.reports import FIGURE_KEY, cik_filter, figure_order_by, report_from_row


def test_row_maps_to_report_with_full_figure_key():
    row = (
        320193,
        "",
        "",
        "Revenues",
        date(2024, 9, 28),
        4,
        "USD",
        date(2024, 11, 1),
        Decimal("391035000000"),
        "0000320193-24-000123",
    )

    assert report_from_row(row) == Report(
        figure=(320193, "", "", "Revenues", date(2024, 9, 28), 4, "USD"),
        published=date(2024, 11, 1),
        value=Decimal("391035000000"),
        source_ref="0000320193-24-000123",
    )


def test_figure_key_matches_pipeline_partition():
    assert FIGURE_KEY == (
        "cik",
        "coregistrant",
        "segments",
        "tag",
        "period_end_date",
        "qtrs",
        "unit_of_measure",
    )


def test_text_key_columns_sort_bytewise_and_others_naturally():
    rendered = figure_order_by().as_string()

    assert rendered == (
        '"cik", "coregistrant" collate "C", "segments" collate "C", '
        '"tag" collate "C", "period_end_date", "qtrs", "unit_of_measure" collate "C"'
    )


def test_no_company_filter_when_reading_everything():
    assert cik_filter(None).as_string() == ""
    assert "any" in cik_filter([1, 2]).as_string()

import json
from datetime import date
from decimal import Decimal

from engine import Report, detect_revisions
from sources.sec.companies import Company
from sources.sec.export import (
    MANIFEST_FILE,
    SEARCH_INDEX_FILE,
    company_entry,
    decimal_text,
    revision_record,
    write_company_files,
    write_json,
)
from sources.sec.labels import FigureLabels
from sources.sec.revisions import ROUNDING_THRESHOLD, to_sec_revision
from sources.sec.verify_export import summarise

LABELS = FigureLabels(
    standard={("Assets", "us-gaap"): "Assets"},
    namespaces_of_tag={"Assets": ("us-gaap",)},
    filing_namespace={},
    company_specific={},
)
FORM_TYPES = {"acc-1": "10-Q", "acc-2": "10-K", "acc-3": "10-K/A"}


def sec_revisions(cik, *values):
    figure = (cik, "", "", "Assets", date(2023, 12, 31), 0, "USD")
    reports = [
        Report(
            figure, date(2024 + position, 2, 1), Decimal(value), f"acc-{position + 1}"
        )
        for position, value in enumerate(values)
    ]
    revisions = detect_revisions(reports, materiality_threshold=ROUNDING_THRESHOLD)
    return [to_sec_revision(revision, FORM_TYPES) for revision in revisions]


def test_decimal_text_is_exact_and_plain():
    assert decimal_text(Decimal("391035000000.0000")) == "391035000000"
    assert decimal_text(Decimal("1E+3")) == "1000"
    assert decimal_text(Decimal("-0.0910")) == "-0.091"
    assert decimal_text(Decimal("-0.0")) == "0"
    assert (
        decimal_text(Decimal("12345678901234567890.123")) == "12345678901234567890.123"
    )


def test_revision_record_carries_first_latest_and_every_step():
    [revision] = sec_revisions(1750, "3000", "3300", "2000")

    record = revision_record(revision, LABELS, FORM_TYPES)

    assert record["label"] == "Assets"
    assert record["periodEnd"] == "2023-12-31"
    assert record["first"] == {
        "value": "3000",
        "filed": "2024-02-01",
        "accession": "acc-1",
        "form": "10-Q",
    }
    assert record["latest"]["value"] == "2000"
    assert record["latest"]["form"] == "10-K/A"
    assert [step["value"] for step in record["steps"]] == ["3300", "2000"]
    assert record["change"] == "-1000"
    assert record["relativeChange"] == "-0.333333"
    assert record["quirks"] == []


def test_zero_origin_record_has_no_relative_change_and_is_labelled():
    [revision] = sec_revisions(1750, "0", "5")

    record = revision_record(revision, LABELS, FORM_TYPES)

    assert record["relativeChange"] is None
    assert record["quirks"] == ["zero_origin"]


def test_written_export_reads_back_consistently(tmp_path):
    companies = {
        1: Company(1, "FIRST CO", ("FIRST CO OLD",)),
        2: Company(2, "SECOND CO", ()),
        3: Company(3, "NO CHANGES CO", ()),
    }
    revisions = sec_revisions(1, "100", "90") + sec_revisions(2, "0", "5")
    (tmp_path / "companies").mkdir()

    counts = write_company_files(
        tmp_path / "companies", revisions, companies, LABELS, FORM_TYPES
    )
    write_json(
        tmp_path / SEARCH_INDEX_FILE,
        [
            company_entry(company, counts.get(cik, 0))
            for cik, company in companies.items()
        ],
    )
    write_json(tmp_path / MANIFEST_FILE, {"revisions": 2, "companies": 3})
    summary = summarise(tmp_path)

    assert counts == {1: 1, 2: 1}
    assert json.loads((tmp_path / "companies" / "1.json").read_text())[
        "formerNames"
    ] == ["FIRST CO OLD"]
    assert (
        summary["revisions"],
        summary["company_files"],
        summary["index_companies"],
    ) == (2, 2, 3)
    assert summary["with_quirk"] == 1
    assert summary["problems"] == []

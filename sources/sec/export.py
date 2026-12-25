"""Export the tracker's SEC data from the engine's output.

Usage:
    python -m sources.sec.export [--out data/sec] [--pipeline <pipeline folder>]

Writes one JSON file per company with revisions (companies/<cik>.json), a
search index of every company (search-index.json) and totals with provenance
(manifest.json).
Values are exact decimal strings: JSON numbers would lose precision in a
browser. The export is built in a fresh folder that replaces the old one only
once complete.
"""

import argparse
import json
import shutil
from collections.abc import Iterable, Mapping
from datetime import date
from decimal import Decimal
from itertools import groupby
from pathlib import Path

import psycopg

from sources.sec.companies import Company, load_companies
from sources.sec.database import connect
from sources.sec.labels import FigureLabels, load_labels
from sources.sec.provenance import (
    DEFAULT_PIPELINE_DIR,
    export_time,
    pipeline_provenance,
)
from sources.sec.quirks import classify
from sources.sec.revisions import SecRevision, detect_sec_revisions, load_form_types

DEFAULT_OUTPUT = Path("data/sec")
COMPANY_FOLDER = "companies"
SEARCH_INDEX_FILE = "search-index.json"
MANIFEST_FILE = "manifest.json"
# A relative change is kept to a millionth (0.0001%), far finer than any display.
RELATIVE_CHANGE_STEP = Decimal("0.000001")


def decimal_text(value: Decimal) -> str:
    """Exact plain notation, without exponent or trailing zeros."""
    text = f"{value.normalize():f}"
    return "0" if text == "-0" else text


def publication(
    value: Decimal, filed: date, accession: str, form_types: Mapping[str, str]
) -> dict:
    return {
        "value": decimal_text(value),
        "filed": filed.isoformat(),
        "accession": accession,
        "form": form_types.get(accession),
    }


def revision_record(
    revision: SecRevision, labels: FigureLabels, form_types: Mapping[str, str]
) -> dict:
    relative = revision.pct_revision
    newest_first_accessions = (
        revision.latest_adsh,
        revision.revising_adsh,
        revision.first_adsh,
    )
    return {
        "tag": revision.tag,
        "label": labels.label_for(revision.tag, newest_first_accessions),
        "segments": revision.segments,
        "coregistrant": revision.coregistrant,
        "periodEnd": revision.period_end_date.isoformat(),
        "quarters": revision.qtrs,
        "unit": revision.unit_of_measure,
        "first": publication(
            revision.first_reported_value,
            revision.first_filed_date,
            revision.first_adsh,
            form_types,
        ),
        "latest": publication(
            revision.latest_reported_value,
            revision.latest_filed_date,
            revision.latest_adsh,
            form_types,
        ),
        "steps": [
            publication(
                change.later.value,
                change.later.published,
                change.later.source_ref,
                form_types,
            )
            for change in revision.changes
        ],
        "change": decimal_text(revision.absolute_revision),
        "relativeChange": (
            None
            if relative is None
            else decimal_text(relative.quantize(RELATIVE_CHANGE_STEP))
        ),
        "quirks": sorted(quirk.value for quirk in classify(revision)),
    }


def company_entry(company: Company, revision_count: int) -> dict:
    return {
        "cik": company.cik,
        "name": company.name,
        "formerNames": list(company.former_names),
        "revisions": revision_count,
    }


def write_json(path: Path, content) -> None:
    path.write_text(json.dumps(content, ensure_ascii=False, separators=(",", ":")))


def write_company_files(
    folder: Path,
    revisions: Iterable[SecRevision],
    companies: Mapping[int, Company],
    labels: FigureLabels,
    form_types: Mapping[str, str],
) -> dict[int, int]:
    """Write companies/<cik>.json for each company; return revision counts by cik."""
    counts = {}
    for cik, company_revisions in groupby(revisions, key=lambda revision: revision.cik):
        records = [revision_record(r, labels, form_types) for r in company_revisions]
        write_json(
            folder / f"{cik}.json",
            {**company_entry(companies[cik], len(records)), "revisionList": records},
        )
        counts[cik] = len(records)
    return counts


def filing_date_range(connection: psycopg.Connection) -> tuple[date, date]:
    with connection.cursor() as cursor:
        cursor.execute(
            "select min(filed_date), max(filed_date) from public_marts.dim_filing"
        )
        return cursor.fetchone()


def export(output: Path, pipeline_dir: Path) -> None:
    provenance = {"exportedAt": export_time(), **pipeline_provenance(pipeline_dir)}
    staging = output.with_name(output.name + ".partial")
    shutil.rmtree(staging, ignore_errors=True)
    (staging / COMPANY_FOLDER).mkdir(parents=True)

    with connect() as connection:
        companies = load_companies(connection)
        labels = load_labels(connection)
        form_types = load_form_types(connection)
        filed_from, filed_to = filing_date_range(connection)
        counts = write_company_files(
            staging / COMPANY_FOLDER,
            detect_sec_revisions(connection),
            companies,
            labels,
            form_types,
        )

    index = [
        company_entry(company, counts.get(cik, 0))
        for cik, company in sorted(companies.items())
    ]
    write_json(staging / SEARCH_INDEX_FILE, index)
    write_json(
        staging / MANIFEST_FILE,
        {
            "revisions": sum(counts.values()),
            "companies": len(companies),
            "companiesWithRevisions": len(counts),
            "filedFrom": filed_from.isoformat(),
            "filedTo": filed_to.isoformat(),
            **provenance,
        },
    )
    shutil.rmtree(output, ignore_errors=True)
    staging.rename(output)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--pipeline", type=Path, default=DEFAULT_PIPELINE_DIR)
    arguments = parser.parse_args()
    export(arguments.out, arguments.pipeline)


if __name__ == "__main__":
    main()

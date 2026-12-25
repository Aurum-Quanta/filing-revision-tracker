"""Read an export back and check it against the verified totals and the database.

Usage:
    python -m sources.sec.verify_export [--out data/sec]
"""

import argparse
import json
from collections.abc import Iterable, Iterator
from pathlib import Path

import psycopg

from sources.sec.database import connect
from sources.sec.export import (
    COMPANY_FOLDER,
    DEFAULT_OUTPUT,
    MANIFEST_FILE,
    SEARCH_INDEX_FILE,
    decimal_text,
)
from sources.sec.provenance import has_provenance
from sources.sec.quirk_counts import EXPECTED_REVISIONS, EXPECTED_WITH_ANY_QUIRK

EXPECTED_COMPANIES = 8_693
EXPECTED_COMPANIES_WITH_REVISIONS = 7_544
BYTES_PER_KIB = 1024
BYTES_PER_MIB = 1024 * BYTES_PER_KIB
# Cloudflare Workers static assets, free plan: 25 MiB per file.
MAX_FILE_BYTES = 25 * BYTES_PER_MIB


def figure_identity(cik: int, record: dict) -> tuple:
    return (
        cik,
        record["coregistrant"],
        record["segments"],
        record["tag"],
        record["periodEnd"],
        record["quarters"],
        record["unit"],
    )


def read_company_files(output: Path) -> Iterator[tuple[Path, dict]]:
    for path in sorted((output / COMPANY_FOLDER).glob("*.json")):
        yield path, json.loads(path.read_text())


def summarise(output: Path) -> dict:
    index = {
        entry["cik"]: entry
        for entry in json.loads((output / SEARCH_INDEX_FILE).read_text())
    }
    figures, sizes, problems = set(), {}, []
    totals = {"revisions": 0, "with_quirk": 0, "without_label": 0}
    for path, company in read_company_files(output):
        cik, records = company["cik"], company["revisionList"]
        sizes[path.name] = path.stat().st_size
        if path.stem != str(cik) or index.get(cik, {}).get("revisions") != len(records):
            problems.append(f"{path.name}: name or index count disagrees with contents")
        totals["revisions"] += len(records)
        totals["with_quirk"] += sum(1 for record in records if record["quirks"])
        totals["without_label"] += sum(
            1 for record in records if record["label"] is None
        )
        figures.update(figure_identity(cik, record) for record in records)
    files = set(sizes)
    problems += [
        f"index lists {cik} with revisions but no file exists"
        for cik, entry in index.items()
        if entry["revisions"] and f"{cik}.json" not in files
    ]
    return {
        **totals,
        "unique_figures": len(figures),
        "company_files": len(files),
        "index_companies": len(index),
        "sizes": sizes,
        "problems": problems,
        "manifest": json.loads((output / MANIFEST_FILE).read_text()),
        "index_bytes": (output / SEARCH_INDEX_FILE).stat().st_size,
    }


PIPELINE_ROWS_SQL = """
    select cik, coregistrant, segments, tag, period_end_date, qtrs, unit_of_measure,
           first_reported_value, first_filed_date, first_adsh,
           latest_reported_value, latest_filed_date, latest_adsh,
           absolute_revision
    from public_marts.int_restatements
"""
PIPELINE_ROWS_PER_FETCH = 50_000


def exported_fields(record: dict) -> tuple:
    """What the site shows of a revision that int_restatements also holds."""
    published = tuple(
        record[side][field]
        for side in ("first", "latest")
        for field in ("value", "filed", "accession")
    )
    return (*published, record["change"])


def pipeline_entry(row: tuple) -> tuple[tuple, tuple]:
    """A row of PIPELINE_ROWS_SQL as (figure identity, exported_fields form)."""
    cik, coregistrant, segments, tag, period_end, quarters, unit, *shown = row
    first, first_filed, first_adsh, latest, latest_filed, latest_adsh, change = shown
    identity = (
        cik,
        coregistrant,
        segments,
        tag,
        period_end.isoformat(),
        quarters,
        unit,
    )
    fields = (
        decimal_text(first),
        first_filed.isoformat(),
        first_adsh,
        decimal_text(latest),
        latest_filed.isoformat(),
        latest_adsh,
        decimal_text(change),
    )
    return identity, fields


def differences_from_pipeline(
    exported: dict[tuple, tuple], pipeline_rows: Iterable[tuple]
) -> list[str]:
    """Every revision missing on either side or differing in any shown field."""
    remaining = dict(exported)
    differences = []
    for row in pipeline_rows:
        identity, fields = pipeline_entry(row)
        ours = remaining.pop(identity, None)
        if ours is None:
            differences.append(f"{identity}: in the pipeline, not the export")
        elif ours != fields:
            differences.append(f"{identity}: export {ours}, pipeline {fields}")
    differences += [f"{key}: in the export, not the pipeline" for key in remaining]
    return differences


def compare_with_pipeline(output: Path, connection: psycopg.Connection) -> list[str]:
    """Compare every exported revision with int_restatements."""
    exported = {
        figure_identity(company["cik"], record): exported_fields(record)
        for _, company in read_company_files(output)
        for record in company["revisionList"]
    }
    with connection.cursor(name="pipeline_rows") as cursor:
        cursor.itersize = PIPELINE_ROWS_PER_FETCH
        cursor.execute(PIPELINE_ROWS_SQL)
        return differences_from_pipeline(exported, cursor)


def checks(
    summary: dict, pipeline_differences: list[str]
) -> list[tuple[str, object, object]]:
    manifest, largest = summary["manifest"], max(summary["sizes"].values())
    return [
        ("revisions in files", summary["revisions"], EXPECTED_REVISIONS),
        ("distinct figures", summary["unique_figures"], EXPECTED_REVISIONS),
        ("company files", summary["company_files"], EXPECTED_COMPANIES_WITH_REVISIONS),
        ("companies in search index", summary["index_companies"], EXPECTED_COMPANIES),
        ("revisions with a quirk", summary["with_quirk"], EXPECTED_WITH_ANY_QUIRK),
        ("manifest revisions", manifest["revisions"], EXPECTED_REVISIONS),
        ("manifest companies", manifest["companies"], EXPECTED_COMPANIES),
        ("manifest without provenance", int(not has_provenance(manifest)), 0),
        ("consistency problems", len(summary["problems"]), 0),
        ("files over 25 MiB", int(largest > MAX_FILE_BYTES), 0),
        ("differences from pipeline", len(pipeline_differences), 0),
    ]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, default=DEFAULT_OUTPUT)
    output = parser.parse_args().out
    summary = summarise(output)
    with connect() as connection:
        pipeline_differences = compare_with_pipeline(output, connection)

    results = checks(summary, pipeline_differences)
    for name, actual, expected in results:
        flag = "" if actual == expected else "  <-- differs"
        print(f"{name:<28}{actual:>10,}{expected:>10,}{flag}")
    for problem in (summary["problems"] + pipeline_differences)[:10]:
        print(f"  {problem}")
    sizes = summary["sizes"]
    largest_name = max(sizes, key=sizes.get)
    manifest = summary["manifest"]
    print(
        f"exported {manifest.get('exportedAt')} beside pipeline commit "
        f"{manifest.get('pipelineCommit')} "
        f"(uncommitted changes: {manifest.get('pipelineModified')})"
    )
    print(f"revisions without a label: {summary['without_label']:,}")
    largest_mib = sizes[largest_name] / BYTES_PER_MIB
    print(f"largest company file: {largest_name}, {largest_mib:.2f} MiB")
    print(
        f"all company files: {sum(sizes.values()) / BYTES_PER_MIB:.1f} MiB; "
        f"search index: {summary['index_bytes'] / BYTES_PER_KIB:.0f} KiB"
    )
    passed = all(actual == expected for _, actual, expected in results)
    print("RESULT: EXPORT VERIFIED" if passed else "RESULT: EXPORT HAS PROBLEMS")
    raise SystemExit(0 if passed else 1)


if __name__ == "__main__":
    main()

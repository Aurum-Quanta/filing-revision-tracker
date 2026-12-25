"""Read an export back and check it against the verified totals and the database.

Usage:
    python -m sources.sec.verify_export [--out data/sec]
"""

import argparse
import json
from collections.abc import Iterator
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
SPOT_CHECK_SAMPLE = 50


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


def spot_check(output: Path, connection: psycopg.Connection) -> list[str]:
    """Compare evenly spaced revisions with int_restatements; return differences."""
    samples = [
        (company["cik"], record)
        for _, company in read_company_files(output)
        for record in company["revisionList"]
    ]
    step = max(1, len(samples) // SPOT_CHECK_SAMPLE)
    differences = []
    with connection.cursor() as cursor:
        for cik, record in samples[::step][:SPOT_CHECK_SAMPLE]:
            cursor.execute(_PIPELINE_ROW_SQL, figure_identity(cik, record))
            row = cursor.fetchone()
            expected = (
                None
                if row is None
                else (
                    decimal_text(row[0]),
                    row[1].isoformat(),
                    row[2],
                    decimal_text(row[3]),
                    row[4].isoformat(),
                    row[5],
                )
            )
            ours = tuple(
                record[side][field]
                for side in ("first", "latest")
                for field in ("value", "filed", "accession")
            )
            if ours != expected:
                differences.append(
                    f"{figure_identity(cik, record)}: {ours} vs {expected}"
                )
    return differences


_PIPELINE_ROW_SQL = """
    select first_reported_value, first_filed_date, first_adsh,
           latest_reported_value, latest_filed_date, latest_adsh
    from public_marts.int_restatements
    where cik = %s and coregistrant = %s and segments = %s and tag = %s
      and period_end_date = %s and qtrs = %s and unit_of_measure = %s
"""


def checks(
    summary: dict, spot_differences: list[str]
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
        ("spot-check differences", len(spot_differences), 0),
    ]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, default=DEFAULT_OUTPUT)
    output = parser.parse_args().out
    summary = summarise(output)
    with connect() as connection:
        spot_differences = spot_check(output, connection)

    results = checks(summary, spot_differences)
    for name, actual, expected in results:
        flag = "" if actual == expected else "  <-- differs"
        print(f"{name:<28}{actual:>10,}{expected:>10,}{flag}")
    for problem in (summary["problems"] + spot_differences)[:10]:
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

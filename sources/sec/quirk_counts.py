"""Count the engine's SEC revisions in each quirk class and check the totals.

Usage:
    python -m sources.sec.quirk_counts

The expected class counts are those in the pipeline's findings §2.7, confirmed
by running the same rules as SQL over int_restatements on 24 Dec 2026. The
findings give the union only as roughly 67,000 to 69,500; 67,304 is that SQL
run's exact figure.
"""

from collections import Counter
from collections.abc import Iterable

from sources.sec.database import connect
from sources.sec.quirks import Quirk, classify
from sources.sec.revisions import SecRevision, detect_sec_revisions

EXPECTED_REVISIONS = 426_706
EXPECTED_CLASS_COUNTS = {
    Quirk.ZERO_ORIGIN: 6_950,
    Quirk.EXTREME_CHANGE: 10_061,
    Quirk.SIGN_FLIP: 29_118,
    Quirk.RESCALED: 11_846,
    Quirk.HYPERINFLATION: 9_725,
    Quirk.ROUNDED_RE_REPORT: 4_420,
}
EXPECTED_WITH_ANY_QUIRK = 67_304


def count_quirks(revisions: Iterable[SecRevision]) -> tuple[Counter, int, int]:
    """Per-class counts, revisions in at least one class, and all revisions."""
    class_counts: Counter = Counter()
    with_any_quirk = total = 0
    for revision in revisions:
        quirks = classify(revision)
        class_counts.update(quirks)
        with_any_quirk += bool(quirks)
        total += 1
    return class_counts, with_any_quirk, total


def main() -> None:
    with connect() as connection:
        class_counts, with_any_quirk, total = count_quirks(
            detect_sec_revisions(connection)
        )

    rows = [
        (quirk.value, class_counts[quirk], expected)
        for quirk, expected in EXPECTED_CLASS_COUNTS.items()
    ]
    rows.append(("any quirk", with_any_quirk, EXPECTED_WITH_ANY_QUIRK))
    rows.append(("all revisions", total, EXPECTED_REVISIONS))

    print(f"{'class':<20}{'counted':>10}{'expected':>10}")
    for name, counted, expected in rows:
        flag = "" if counted == expected else "  <-- differs"
        print(f"{name:<20}{counted:>10,}{expected:>10,}{flag}")
    print(f"share with any quirk: {100 * with_any_quirk / total:.2f}%")

    all_match = all(counted == expected for _, counted, expected in rows)
    print("RESULT: ALL COUNTS MATCH" if all_match else "RESULT: COUNTS DIFFER")
    raise SystemExit(0 if all_match else 1)


if __name__ == "__main__":
    main()

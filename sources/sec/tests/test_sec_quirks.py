from datetime import date
from decimal import Decimal

from engine import Report, detect_revisions
from sources.sec.quirk_counts import count_quirks
from sources.sec.quirks import Quirk, classify
from sources.sec.revisions import ROUNDING_THRESHOLD, to_sec_revision


def sec_revision(first, latest, unit="USD"):
    figure = (1750, "", "", "Assets", date(2023, 12, 31), 0, unit)
    reports = [
        Report(figure, date(2024, 2, 1), Decimal(first), "a"),
        Report(figure, date(2025, 2, 1), Decimal(latest), "b"),
    ]
    [revision] = detect_revisions(reports, materiality_threshold=ROUNDING_THRESHOLD)
    return to_sec_revision(revision, {})


def test_plain_revision_has_no_quirk():
    assert classify(sec_revision("146344749", "132437993")) == frozenset()


def test_each_class_is_recognised():
    assert classify(sec_revision("0", "8102000000")) == {Quirk.ZERO_ORIGIN}
    assert classify(sec_revision("850", "-850")) == {Quirk.SIGN_FLIP}
    assert classify(sec_revision("4064", "40640")) == {Quirk.RESCALED}
    assert classify(sec_revision("55943", "56000")) == {Quirk.ROUNDED_RE_REPORT}
    assert classify(sec_revision("100", "311", unit="ARS")) == {Quirk.HYPERINFLATION}
    assert classify(sec_revision("-1000000", "8383000000")) == {Quirk.EXTREME_CHANGE}


def test_a_revision_can_be_in_several_classes():
    assert classify(sec_revision("337056", "337056000")) == {
        Quirk.RESCALED,
        Quirk.EXTREME_CHANGE,
    }


def test_share_splits_are_not_a_quirk():
    assert classify(sec_revision("291942087", "19444545", unit="shares")) == frozenset()


def test_counts_classes_and_revisions_with_any_quirk():
    revisions = [
        sec_revision("337056", "337056000"),
        sec_revision("850", "-850"),
        sec_revision("100", "90"),
    ]

    class_counts, with_any_quirk, total = count_quirks(revisions)

    assert class_counts == {
        Quirk.RESCALED: 1,
        Quirk.EXTREME_CHANGE: 1,
        Quirk.SIGN_FLIP: 1,
    }
    assert (with_any_quirk, total) == (2, 3)

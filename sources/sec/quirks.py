"""Data quirk classes for SEC revisions, as defined in the pipeline's findings §2.7.

A revision can belong to several classes. Together they cover about 16% of
revisions; retroactive share splits are deliberately not a class, because the
findings treat them as genuine changes to a published figure.
"""

from decimal import Decimal
from enum import StrEnum

from engine.quirks import (
    is_extreme_change,
    is_rescaled,
    is_rounded_re_report,
    is_sign_flip,
    is_zero_origin,
)
from sources.sec.revisions import SecRevision

# More than 10,000% of the first value: findings' "extreme magnitude".
EXTREME_CHANGE_LIMIT = Decimal(100)
# Exactly x or / 10, 100 or 1000 in magnitude: findings' "power-of-ten scale changes".
RESCALE_MAX_EXPONENT = 3
# Under 1%, landing on a whole thousand: findings' "sub-1% precision re-reports".
SMALL_CHANGE_LIMIT = Decimal("0.01")
ROUNDING_UNIT = Decimal(1000)
# Argentine pesos: IAS 29 hyperinflation accounting re-presents every prior
# period in current purchasing power, so these changes are mandatory.
HYPERINFLATION_UNITS = frozenset({"ARS"})


class Quirk(StrEnum):
    ZERO_ORIGIN = "zero_origin"
    EXTREME_CHANGE = "extreme_change"
    SIGN_FLIP = "sign_flip"
    RESCALED = "rescaled"
    HYPERINFLATION = "hyperinflation"
    ROUNDED_RE_REPORT = "rounded_re_report"


def classify(revision: SecRevision) -> frozenset[Quirk]:
    """Every quirk class the revision belongs to; empty for a plain revision."""
    first, latest = revision.first_reported_value, revision.latest_reported_value
    matches = {
        Quirk.ZERO_ORIGIN: is_zero_origin(first),
        Quirk.EXTREME_CHANGE: is_extreme_change(first, latest, EXTREME_CHANGE_LIMIT),
        Quirk.SIGN_FLIP: is_sign_flip(first, latest),
        Quirk.RESCALED: is_rescaled(first, latest, RESCALE_MAX_EXPONENT),
        Quirk.HYPERINFLATION: revision.unit_of_measure in HYPERINFLATION_UNITS,
        Quirk.ROUNDED_RE_REPORT: is_rounded_re_report(
            first, latest, SMALL_CHANGE_LIMIT, ROUNDING_UNIT
        ),
    }
    return frozenset(quirk for quirk, matched in matches.items() if matched)

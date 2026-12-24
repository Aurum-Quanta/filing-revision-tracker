"""Value patterns that suggest a revision is a data quirk rather than a real change.

Each test looks only at a revision's first and latest values. The limits are
passed in by the source adapter, which knows what is plausible for its data.
"""

from decimal import Decimal


def is_zero_origin(first: Decimal) -> bool:
    """First published as zero: often a line that did not exist before."""
    return first == 0


def is_extreme_change(first: Decimal, latest: Decimal, limit: Decimal) -> bool:
    """Changed by more than limit times the first value's magnitude."""
    return first != 0 and abs(latest - first) > limit * abs(first)


def is_sign_flip(first: Decimal, latest: Decimal) -> bool:
    """Same magnitude, opposite sign: a sign convention changed, not the value."""
    return first != 0 and latest == -first


def is_rescaled(first: Decimal, latest: Decimal, max_exponent: int) -> bool:
    """Magnitude changed by exactly a power of ten, up to 10**max_exponent
    either way: a change of reporting scale, such as thousands to units."""
    if first == 0:
        return False
    magnitude, latest_magnitude = abs(first), abs(latest)
    return any(
        latest_magnitude == magnitude.scaleb(exponent)
        for exponent in range(-max_exponent, max_exponent + 1)
        if exponent != 0
    )


def is_rounded_re_report(
    first: Decimal, latest: Decimal, small_change_limit: Decimal, unit: Decimal
) -> bool:
    """A small change to a value that is now a whole multiple of unit and was
    not before: the same figure re-reported at a coarser precision."""
    return (
        first != 0
        and abs(latest - first) < small_change_limit * abs(first)
        and latest % unit == 0
        and first % unit != 0
    )

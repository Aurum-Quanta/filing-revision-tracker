"""Data the revision engine reads and produces.

The engine knows nothing about where reports come from. A figure is identified
by an opaque tuple of key values chosen by the source adapter; the engine only
compares those tuples for equality and order.
"""

from collections.abc import Hashable
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import NamedTuple


class Report(NamedTuple):
    """One publication of one figure's value.

    figure: the figure's identity, a tuple of key values. Must be comparable
        with every other figure tuple in the same input and contain no None.
    published: the date the value became public.
    value: the reported value, or None when the source carried no number.
    source_ref: an identifier of the publishing document. Also the tiebreaker
        when one figure has conflicting values on one date: the highest wins.
    """

    figure: tuple[Hashable, ...]
    published: date
    value: Decimal | None
    source_ref: str


class Change(NamedTuple):
    """Two consecutive publications of one figure with different values."""

    earlier: Report
    later: Report


@dataclass(frozen=True, slots=True)
class Revision:
    """A figure whose latest published value departs materially from its first.

    report_count and distinct_value_count count publication dates after
    same-date conflicts are resolved, so every report counted has its own date.
    first_departure is the earliest later report that departs materially from
    the first value. changes lists every change in value, material or not, in
    publication order.
    """

    figure: tuple[Hashable, ...]
    first: Report
    latest: Report
    first_departure: Report
    report_count: int
    distinct_value_count: int
    changes: tuple[Change, ...]

    @property
    def absolute_change(self) -> Decimal:
        return self.latest.value - self.first.value

    @property
    def relative_change(self) -> Decimal | None:
        """Signed fraction of the first value; None when the first value is zero."""
        if self.first.value == 0:
            return None
        return self.absolute_change / abs(self.first.value)

    @property
    def is_increase(self) -> bool:
        return self.absolute_change > 0

    @property
    def days_to_first_departure(self) -> int:
        return (self.first_departure.published - self.first.published).days

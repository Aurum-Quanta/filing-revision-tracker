"""Revision detection: compare each figure's later publications with its first."""

from collections.abc import Hashable, Iterable, Iterator
from decimal import Decimal
from itertools import groupby, pairwise
from operator import attrgetter

from engine.model import Change, Report, Revision

_figure_of = attrgetter("figure")
_published_of = attrgetter("published")
_same_date_tiebreak = attrgetter("source_ref", "value")


class UnsortedInputError(ValueError):
    """Reports were not in ascending (figure, published) order."""


def detect_revisions(
    reports: Iterable[Report], *, materiality_threshold: Decimal
) -> Iterator[Revision]:
    """Yield one Revision per figure whose latest value departs materially
    from its first, in input order.

    reports must be sorted ascending by (figure, published). This is checked as
    the input is read: an unsorted stream would split one figure into several
    and silently miss revisions, so the first violation raises
    UnsortedInputError.

    Where one figure has several reports on one date, the one with the highest
    source_ref is kept, then the highest value. Reports with no value are
    skipped; they carry no number to compare.

    A change is material when the first value is zero, or when it is at least
    materiality_threshold times the first value's magnitude. A figure changed
    and later restored to its first value is not a revision: the comparison is
    first against latest.
    """
    _check_threshold(materiality_threshold)
    for figure, figure_reports in groupby(_validated(reports), key=_figure_of):
        publications = _one_per_date(figure_reports)
        revision = _revision_of(figure, publications, materiality_threshold)
        if revision is not None:
            yield revision


def _check_threshold(threshold: Decimal) -> None:
    if not isinstance(threshold, Decimal):
        raise TypeError("materiality_threshold must be a Decimal")
    if threshold < 0:
        raise ValueError("materiality_threshold cannot be negative")


def _validated(reports: Iterable[Report]) -> Iterator[Report]:
    """Pass through reports that carry a value, enforcing sort order on all."""
    previous_position = None
    for report in reports:
        position = (report.figure, report.published)
        if previous_position is not None and position < previous_position:
            raise UnsortedInputError(
                f"{position!r} follows {previous_position!r}; "
                "reports must be sorted by (figure, published)"
            )
        previous_position = position
        if report.value is None:
            continue
        if not isinstance(report.value, Decimal):
            raise TypeError(f"value for {report.figure!r} must be a Decimal")
        yield report


def _one_per_date(figure_reports: Iterable[Report]) -> list[Report]:
    return [
        max(same_date, key=_same_date_tiebreak)
        for _, same_date in groupby(figure_reports, key=_published_of)
    ]


def _revision_of(
    figure: tuple[Hashable, ...],
    publications: list[Report],
    threshold: Decimal,
) -> Revision | None:
    if len(publications) < 2:
        return None
    first, latest = publications[0], publications[-1]
    if not _departs_materially(first.value, latest.value, threshold):
        return None
    first_departure = next(
        later
        for later in publications[1:]
        if _departs_materially(first.value, later.value, threshold)
    )
    return Revision(
        figure=figure,
        first=first,
        latest=latest,
        first_departure=first_departure,
        report_count=len(publications),
        distinct_value_count=len({publication.value for publication in publications}),
        changes=tuple(
            Change(earlier, later)
            for earlier, later in pairwise(publications)
            if earlier.value != later.value
        ),
    )


def _departs_materially(first: Decimal, value: Decimal, threshold: Decimal) -> bool:
    if value == first:
        return False
    if first == 0:
        return True
    # Multiplying rather than dividing keeps the comparison exact.
    return abs(value - first) >= threshold * abs(first)

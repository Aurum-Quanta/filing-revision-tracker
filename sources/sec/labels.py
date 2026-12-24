"""Figure labels: how the SEC names each tag.

The SEC's tag files sometimes carry a filer's wording for a standard tag in one
taxonomy year (ProfitLoss, us-gaap/2023: "Net Loss January 31,2023"). A
standard tag therefore takes the label the SEC gives it most often across
taxonomy years, within the namespace the figure's filing used. A
company-specific tag takes the label from that company's own filing.
"""

from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

import psycopg

# Company-specific tags are versioned by the accession number that defines them.
ACCESSION_PATTERN = "^[0-9]{10}-[0-9]{2}-[0-9]{6}$"


@dataclass(frozen=True)
class FigureLabels:
    standard: dict[tuple[str, str], str]
    namespaces_of_tag: dict[str, tuple[str, ...]]
    filing_namespace: dict[tuple[str, str], str]
    company_specific: dict[tuple[str, str], str]

    def label_for(self, tag: str, accessions: Sequence[str]) -> str | None:
        """The label for tag, as reported in the given filings (most recent first)."""
        namespaces = self.namespaces_of_tag.get(tag)
        if namespaces:
            namespace = self._namespace_used(tag, namespaces, accessions)
            return self.standard[(tag, namespace)]
        for accession in accessions:
            label = self.company_specific.get((tag, accession))
            if label:
                return label
        return None

    def _namespace_used(
        self, tag: str, namespaces: tuple[str, ...], accessions: Sequence[str]
    ) -> str:
        if len(namespaces) == 1:
            return namespaces[0]
        for accession in accessions:
            namespace = self.filing_namespace.get((accession, tag))
            if namespace in namespaces:
                return namespace
        # Not seen in these filings under a standard namespace; stay deterministic.
        return namespaces[0]


def majority_labels(
    rows: Iterable[tuple[str, str, str, str]],
) -> dict[tuple[str, str], str]:
    """Pick one label per (tag, namespace) from (tag, namespace, version, label)
    rows: the most frequent, and on a tie the one used in the newest version."""
    votes: dict[tuple[str, str], Counter] = {}
    newest_use: dict[tuple[str, str, str], str] = {}
    for tag, namespace, version, label in rows:
        votes.setdefault((tag, namespace), Counter())[label] += 1
        key = (tag, namespace, label)
        newest_use[key] = max(newest_use.get(key, version), version)
    return {
        (tag, namespace): max(
            counts,
            key=lambda label: (counts[label], newest_use[(tag, namespace, label)]),
        )
        for (tag, namespace), counts in votes.items()
    }


def load_labels(connection: psycopg.Connection) -> FigureLabels:
    standard = majority_labels(_fetch(connection, _STANDARD_LABELS_SQL))
    namespaces: dict[str, list[str]] = {}
    for tag, namespace in sorted(standard):
        namespaces.setdefault(tag, []).append(namespace)
    ambiguous_tags = [tag for tag, found in namespaces.items() if len(found) > 1]
    return FigureLabels(
        standard=standard,
        namespaces_of_tag={tag: tuple(found) for tag, found in namespaces.items()},
        filing_namespace={
            (accession, tag): namespace
            for accession, tag, namespace in _fetch(
                connection, _FILING_NAMESPACE_SQL, (ambiguous_tags, ACCESSION_PATTERN)
            )
        },
        company_specific={
            (tag, accession): label
            for tag, accession, label in _fetch(connection, _COMPANY_SPECIFIC_SQL)
        },
    )


def _fetch(connection: psycopg.Connection, query: str, params=None) -> list[tuple]:
    with connection.cursor() as cursor:
        cursor.execute(query, params)
        return cursor.fetchall()


_STANDARD_LABELS_SQL = """
    select tag, split_part(taxonomy_version, '/', 1), taxonomy_version, tag_label
    from public_marts.dim_tag
    where not is_custom and tag_label is not null
"""

_COMPANY_SPECIFIC_SQL = """
    select tag, taxonomy_version, tag_label
    from public_marts.dim_tag
    where is_custom and tag_label is not null
"""

# Ordered so that a filing using one tag under two namespaces resolves the same
# way on every run.
_FILING_NAMESPACE_SQL = """
    select distinct adsh, tag, split_part(taxonomy_version, '/', 1) as namespace
    from public_marts.fct_financial_fact
    where tag = any(%s) and taxonomy_version !~ %s
    order by adsh, tag, namespace
"""

"""Company names: the current name and every former one, from dim_company."""

from collections.abc import Iterable
from itertools import groupby
from typing import NamedTuple

import psycopg


class Company(NamedTuple):
    cik: int
    name: str
    former_names: tuple[str, ...]


def load_companies(connection: psycopg.Connection) -> dict[int, Company]:
    with connection.cursor() as cursor:
        cursor.execute(
            "select cik, company_name, is_current from public_marts.dim_company "
            "order by cik, valid_from desc"
        )
        return companies_from_versions(cursor.fetchall())


def companies_from_versions(
    versions: Iterable[tuple[int, str, bool]],
) -> dict[int, Company]:
    """Build companies from (cik, name, is_current) rows, newest version first
    within each cik. Former names are listed most recent first, without repeats."""
    companies = {}
    for cik, company_versions in groupby(versions, key=lambda version: version[0]):
        company_versions = list(company_versions)
        current_name = next(
            name for _, name, is_current in company_versions if is_current
        )
        former_names = dict.fromkeys(
            name for _, name, _ in company_versions if name != current_name
        )
        companies[cik] = Company(cik, current_name, tuple(former_names))
    return companies

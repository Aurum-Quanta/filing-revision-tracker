from sources.sec.companies import Company, companies_from_versions


def test_current_and_former_names_most_recent_first_without_repeats():
    versions = [
        (10, "NEW NAME INC", True),
        (10, "MIDDLE NAME INC", False),
        (10, "NEW NAME INC", False),
        (10, "OLD NAME INC", False),
        (10, "MIDDLE NAME INC", False),
        (20, "ONLY NAME CORP", True),
    ]

    assert companies_from_versions(versions) == {
        10: Company(10, "NEW NAME INC", ("MIDDLE NAME INC", "OLD NAME INC")),
        20: Company(20, "ONLY NAME CORP", ()),
    }

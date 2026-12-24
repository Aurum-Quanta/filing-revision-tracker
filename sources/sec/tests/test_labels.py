from sources.sec.labels import FigureLabels, majority_labels

OFFICIAL = (
    "Net Income (Loss), Including Portion Attributable to Noncontrolling Interest"
)


def test_majority_label_outvotes_a_one_year_oddity():
    rows = [
        ("ProfitLoss", "us-gaap", "us-gaap/2022", OFFICIAL),
        ("ProfitLoss", "us-gaap", "us-gaap/2023", "Net Loss January 31,2023"),
        ("ProfitLoss", "us-gaap", "us-gaap/2024", OFFICIAL),
        ("ProfitLoss", "ifrs", "ifrs/2024", "Profit (loss)"),
    ]

    assert majority_labels(rows) == {
        ("ProfitLoss", "us-gaap"): OFFICIAL,
        ("ProfitLoss", "ifrs"): "Profit (loss)",
    }


def test_tied_vote_goes_to_the_newest_version():
    rows = [
        ("DeferredTaxLiabilities", "us-gaap", "us-gaap/2022", "Older wording"),
        ("DeferredTaxLiabilities", "us-gaap", "us-gaap/2025", "Newer wording"),
    ]

    assert majority_labels(rows) == {
        ("DeferredTaxLiabilities", "us-gaap"): "Newer wording"
    }


def labels():
    return FigureLabels(
        standard={
            ("ProfitLoss", "ifrs"): "Profit (loss)",
            ("ProfitLoss", "us-gaap"): OFFICIAL,
            ("Revenues", "us-gaap"): "Revenues",
        },
        namespaces_of_tag={"ProfitLoss": ("ifrs", "us-gaap"), "Revenues": ("us-gaap",)},
        filing_namespace={
            ("acc-ifrs", "ProfitLoss"): "ifrs",
            ("acc-us", "ProfitLoss"): "us-gaap",
        },
        company_specific={("WidgetSales", "acc-old"): "Widget sales"},
    )


def test_standard_tag_in_one_namespace():
    assert labels().label_for("Revenues", ["acc-us"]) == "Revenues"


def test_tag_in_two_namespaces_follows_the_filing():
    assert labels().label_for("ProfitLoss", ["acc-ifrs"]) == "Profit (loss)"
    assert labels().label_for("ProfitLoss", ["acc-us"]) == OFFICIAL


def test_company_specific_tag_uses_the_first_filing_that_defines_it():
    assert labels().label_for("WidgetSales", ["acc-new", "acc-old"]) == "Widget sales"


def test_unknown_tag_has_no_label():
    assert labels().label_for("Unknown", ["acc-us"]) is None

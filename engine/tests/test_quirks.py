from decimal import Decimal

from engine.quirks import (
    is_extreme_change,
    is_rescaled,
    is_rounded_re_report,
    is_sign_flip,
    is_zero_origin,
)

TEN_THOUSAND_PERCENT = Decimal(100)
ONE_PERCENT = Decimal("0.01")
THOUSAND = Decimal(1000)
UP_TO_A_THOUSAND = 3


def d(value):
    return Decimal(value)


def test_zero_origin():
    assert is_zero_origin(d("0"))
    assert is_zero_origin(d("0.00"))
    assert not is_zero_origin(d("5"))


def test_extreme_change_is_strictly_above_limit():
    assert not is_extreme_change(d("1"), d("101"), TEN_THOUSAND_PERCENT)
    assert is_extreme_change(d("1"), d("101.01"), TEN_THOUSAND_PERCENT)
    assert is_extreme_change(d("-1"), d("-102"), TEN_THOUSAND_PERCENT)
    assert not is_extreme_change(d("0"), d("1000"), TEN_THOUSAND_PERCENT)


def test_sign_flip_needs_identical_magnitude():
    assert is_sign_flip(d("850000000"), d("-850000000"))
    assert not is_sign_flip(d("850000000"), d("-850000001"))
    assert not is_sign_flip(d("0"), d("0"))


def test_rescaled_by_each_power_of_ten_up_to_limit():
    for latest in ("10", "100", "1000", "0.1", "0.01", "0.001"):
        assert is_rescaled(d("1"), d(latest), UP_TO_A_THOUSAND), latest


def test_rescaled_allows_sign_change():
    assert is_rescaled(d("4064"), d("-4064000"), UP_TO_A_THOUSAND)


def test_rescaled_rejects_near_misses_and_larger_factors():
    assert not is_rescaled(d("4064"), d("4064001"), UP_TO_A_THOUSAND)
    assert not is_rescaled(d("1"), d("10000"), UP_TO_A_THOUSAND)
    assert not is_rescaled(d("5"), d("5"), UP_TO_A_THOUSAND)
    assert not is_rescaled(d("0"), d("0"), UP_TO_A_THOUSAND)


def test_rounded_re_report_lands_on_a_whole_unit():
    assert is_rounded_re_report(d("55943"), d("56000"), ONE_PERCENT, THOUSAND)
    assert is_rounded_re_report(d("-55943"), d("-56000"), ONE_PERCENT, THOUSAND)


def test_rounded_re_report_needs_a_small_change_from_an_unrounded_value():
    assert not is_rounded_re_report(d("27000"), d("27267"), ONE_PERCENT, THOUSAND)
    assert not is_rounded_re_report(d("50000"), d("56000"), ONE_PERCENT, THOUSAND)
    assert not is_rounded_re_report(d("55000"), d("55100"), ONE_PERCENT, THOUSAND)
    assert not is_rounded_re_report(d("1000000"), d("1001000"), ONE_PERCENT, THOUSAND)
    assert not is_rounded_re_report(d("55943.5"), d("56000.5"), ONE_PERCENT, THOUSAND)

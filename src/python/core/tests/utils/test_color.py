"""Tests for the color utility helpers."""

from __future__ import annotations

import pytest

from dicebear.utils.color import Color

# ---------------------------------------------------------------------------
# to_rgb_hex
# ---------------------------------------------------------------------------


def test_to_rgb_hex_normalizes_6_digit() -> None:
    assert Color.to_rgb_hex("#ff0000") == "#ff0000"


def test_to_rgb_hex_normalizes_3_digit() -> None:
    assert Color.to_rgb_hex("#f00") == "#ff0000"


def test_to_rgb_hex_strips_alpha_4_digit() -> None:
    assert Color.to_rgb_hex("#f008") == "#ff0000"


def test_to_rgb_hex_strips_alpha_8_digit() -> None:
    assert Color.to_rgb_hex("#ff000080") == "#ff0000"


def test_to_rgb_hex_lowercases() -> None:
    assert Color.to_rgb_hex("#FF0000") == "#ff0000"
    assert Color.to_rgb_hex("#F00") == "#ff0000"


def test_to_rgb_hex_handles_missing_prefix() -> None:
    assert Color.to_rgb_hex("ff0000") == "#ff0000"
    assert Color.to_rgb_hex("f00") == "#ff0000"


# ---------------------------------------------------------------------------
# parse_hex
# ---------------------------------------------------------------------------


def test_parse_hex_6_digit() -> None:
    assert Color.parse_hex("#ff0000") == (255, 0, 0)
    assert Color.parse_hex("#00ff00") == (0, 255, 0)
    assert Color.parse_hex("#0000ff") == (0, 0, 255)


def test_parse_hex_3_digit() -> None:
    assert Color.parse_hex("#f00") == (255, 0, 0)
    assert Color.parse_hex("#fff") == (255, 255, 255)


def test_parse_hex_4_digit() -> None:
    assert Color.parse_hex("#f008") == (255, 0, 0)


def test_parse_hex_8_digit() -> None:
    assert Color.parse_hex("#ff000080") == (255, 0, 0)


def test_parse_hex_case_insensitive() -> None:
    assert Color.parse_hex("#FF0000") == (255, 0, 0)


# ---------------------------------------------------------------------------
# luminance
# ---------------------------------------------------------------------------


def test_luminance_black_is_zero() -> None:
    assert Color.luminance("#000000") == 0.0


def test_luminance_white_is_one() -> None:
    assert Color.luminance("#ffffff") == 1.0


def test_luminance_mid_gray() -> None:
    lum = Color.luminance("#808080")
    assert 0.2 < lum < 0.25


def test_luminance_3_digit_hex() -> None:
    assert Color.luminance("#000") == 0.0
    assert Color.luminance("#fff") == 1.0


# ---------------------------------------------------------------------------
# sort_by_contrast
# ---------------------------------------------------------------------------


def test_sort_by_contrast_descending() -> None:
    result = Color.sort_by_contrast(["#ffffff", "#808080", "#000000"], "#ffffff")
    assert result[0] == "#000000"
    assert result[2] == "#ffffff"


def test_sort_by_contrast_colored_reference() -> None:
    result = Color.sort_by_contrast(["#000000", "#ffffff"], "#f0c8a0")
    assert result[0] == "#000000"


def test_sort_by_contrast_preserves_length() -> None:
    result = Color.sort_by_contrast(["#ff0000", "#00ff00", "#0000ff"], "#ffffff")
    assert len(result) == 3


# ---------------------------------------------------------------------------
# filter_not_equal_to
# ---------------------------------------------------------------------------


def test_filter_exact_matches() -> None:
    result = Color.filter_not_equal_to(["#ff0000", "#00ff00", "#0000ff"], ["#ff0000"])
    assert result == ["#00ff00", "#0000ff"]


def test_filter_case_insensitive() -> None:
    result = Color.filter_not_equal_to(["#ff0000", "#00ff00"], ["#FF0000"])
    assert result == ["#00ff00"]


def test_filter_matches_short_and_long_hex() -> None:
    result = Color.filter_not_equal_to(["#ff0000", "#00ff00"], ["#f00"])
    assert result == ["#00ff00"]


def test_filter_keeps_all_when_would_empty() -> None:
    result = Color.filter_not_equal_to(["#ff0000"], ["#ff0000"])
    assert result == ["#ff0000"]


def test_filter_multiple_exclusions() -> None:
    result = Color.filter_not_equal_to(
        ["#ff0000", "#00ff00", "#0000ff"], ["#ff0000", "#0000ff"]
    )
    assert result == ["#00ff00"]


# ---------------------------------------------------------------------------
# filter_min_contrast
# ---------------------------------------------------------------------------


def test_min_contrast_keeps_passing_candidates_in_order() -> None:
    result = Color.filter_min_contrast(
        ["#ffffff", "#222222", "#eeeeee", "#111111", "#222222"], [("#ffffff", 3)]
    )
    assert result == ["#222222", "#111111", "#222222"]


def test_min_contrast_keeps_a_candidate_exactly_on_the_minimum() -> None:
    result = Color.filter_min_contrast(["#ffffff", "#000000"], [("#ffffff", 21)])
    assert result == ["#000000"]


def test_min_contrast_keeps_the_closest_when_none_passes() -> None:
    result = Color.filter_min_contrast(
        ["#dddddd", "#bbbbbb", "#eeeeee", "bbbbbb"], [("#ffffff", 3)]
    )
    assert result == ["#bbbbbb", "bbbbbb"]


def test_min_contrast_lets_the_weakest_reference_decide_when_none_passes() -> None:
    result = Color.filter_min_contrast(
        ["#333333", "#777777", "#cccccc"], [("#ffffff", 10), ("#000000", 10)]
    )
    assert result == ["#777777"]


def test_min_contrast_keeps_all_without_references() -> None:
    assert Color.filter_min_contrast(["#ff0000", "#00ff00"], []) == [
        "#ff0000",
        "#00ff00",
    ]
    assert Color.filter_min_contrast([], [("#ffffff", 3)]) == []


# ---------------------------------------------------------------------------
# derive
# ---------------------------------------------------------------------------


@pytest.mark.parametrize("color", ["#a43b38", "#000001", "#fffffe", "#00ff00"])
def test_derive_returns_the_color_itself_without_a_change(color: str) -> None:
    assert Color.derive(color, 0, 1) == color


def test_derive_moves_toward_white_and_black() -> None:
    assert Color.derive("#a43b38", 0.5, 1) == "#fa8880"
    assert Color.derive("#a43b38", -0.4, 1) == "#5d0008"


@pytest.mark.parametrize("color", ["#a43b38", "#ffff00", "#000000", "#ffffff"])
def test_derive_returns_pure_white_and_black_at_the_ends(color: str) -> None:
    assert Color.derive(color, 1, 2) == "#ffffff"
    assert Color.derive(color, -1, 2) == "#000000"


def test_derive_reduces_the_chroma_instead_of_clipping_a_channel() -> None:
    # Clipping would give #398cff, #ff6954 and #42ff3b.
    assert Color.derive("#0000ff", 0.5, 1) == "#79a4ff"
    assert Color.derive("#ff0000", 0.5, 1) == "#ffa89b"
    assert Color.derive("#00ff00", 0.5, 1) == "#b7ffb0"


def test_derive_carries_only_the_alpha_channel_of_the_color_over() -> None:
    assert Color.derive("#a43b3880", 0.5, 1) == "#fa888080"
    assert Color.derive("#a43b3880", 1, 1) == "#ffffff80"
    assert Color.derive("#a43b3880", -1, 1) == "#00000080"
    assert Color.derive("#a43b38", 0.5, 1, "#1a1a2e00") == Color.derive(
        "#a43b38", 0.5, 1, "#1a1a2e"
    )


def test_derive_accepts_short_uppercase_and_unprefixed_values() -> None:
    assert Color.derive("0AF", 0, 1) == "#00aaff"
    assert Color.derive("#0af8", 0, 1) == "#00aaff88"

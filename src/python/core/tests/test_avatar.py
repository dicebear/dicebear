"""Tests for the Avatar entry point."""

from __future__ import annotations

from typing import Any

import pytest

from dicebear import Avatar, OptionsValidationError, Style


def _minimal_style_data() -> dict[str, Any]:
    return {"canvas": {"width": 100, "height": 100, "elements": []}}


# ---------------------------------------------------------------------------
# constructor
# ---------------------------------------------------------------------------


def test_accepts_style_instance_and_raw_options() -> None:
    style = Style(_minimal_style_data())
    assert isinstance(Avatar(style, {"seed": "test"}), Avatar)


def test_rejects_a_raw_definition() -> None:
    with pytest.raises(TypeError, match=r"Avatar\(Style\(definition\), options\)"):
        Avatar(_minimal_style_data(), {"seed": "test"})


def test_accepts_raw_options_dict() -> None:
    assert isinstance(Avatar(Style(_minimal_style_data()), {"seed": "test"}), Avatar)


def test_works_without_options() -> None:
    style = Style(_minimal_style_data())
    assert isinstance(Avatar(style), Avatar)


# ---------------------------------------------------------------------------
# names in the options
# ---------------------------------------------------------------------------


def _name_errors(options: dict[str, Any]) -> list[str]:
    style = Style(
        {
            **_minimal_style_data(),
            "components": {
                "eyes": {
                    "width": 10,
                    "height": 10,
                    "variants": {
                        "open": {"elements": []},
                        "closed": {"elements": []},
                    },
                },
                "eyesRight": {"extends": "eyes"},
            },
            "colors": {"hair": {"values": ["#000000"]}},
        }
    )
    with pytest.raises(OptionsValidationError) as exc_info:
        Avatar(style, options)
    return [f"{d['instancePath']} {d['message']}" for d in exc_info.value.details]


@pytest.mark.parametrize(
    ("value", "path"),
    [
        ("nope", "/eyesVariant"),
        (["open", "nope"], "/eyesVariant/1"),
        ({"open": 1, "nope": 0}, "/eyesVariant/nope"),
    ],
)
def test_names_the_option_and_the_unknown_variant(value: Any, path: str) -> None:
    assert _name_errors({"eyesVariant": value}) == [
        f'{path} references unknown variant "nope"'
    ]


def test_lists_every_unknown_name_in_one_error() -> None:
    assert _name_errors(
        {
            "eyesVariant": ["nope"],
            "noseProbability": 50,
            "eyesRightProbability": 50,
            "skinColor": "#ffffff",
        }
    ) == [
        '/eyesVariant/0 references unknown variant "nope"',
        '/noseProbability references unknown component "nose"',
        '/eyesRightProbability references alias "eyesRight" — '
        'use "eyesProbability" instead',
        '/skinColor references unknown color "skin"',
    ]


# ---------------------------------------------------------------------------
# to_string
# ---------------------------------------------------------------------------


def test_to_string_returns_string() -> None:
    style = Style(_minimal_style_data())
    assert isinstance(Avatar(style, {"seed": "test"}).to_string(), str)


def test_str_matches_to_string() -> None:
    style = Style(_minimal_style_data())
    avatar = Avatar(style, {"seed": "test"})
    assert str(avatar) == avatar.to_string()


# ---------------------------------------------------------------------------
# to_json
# ---------------------------------------------------------------------------


def test_to_json_returns_object_with_svg_and_options() -> None:
    style = Style(_minimal_style_data())
    result = Avatar(style, {"seed": "test"}).to_json()
    assert isinstance(result["svg"], str)
    assert isinstance(result["options"], dict)


def test_to_json_consistent_with_to_string() -> None:
    style = Style(_minimal_style_data())
    avatar = Avatar(style, {"seed": "test"})
    assert avatar.to_json()["svg"] == avatar.to_string()


def test_to_json_returns_deep_copy_of_options() -> None:
    style = Style(_minimal_style_data())
    avatar = Avatar(style, {"seed": "test"})
    json1 = avatar.to_json()
    json2 = avatar.to_json()
    json1["options"]["injected"] = "modified"
    assert "injected" not in json2["options"]


def test_to_json_does_not_include_seed() -> None:
    style = Style(_minimal_style_data())
    avatar = Avatar(style, {"seed": "test"})
    assert "seed" not in avatar.to_json()["options"]


# ---------------------------------------------------------------------------
# to_data_uri
# ---------------------------------------------------------------------------


def test_to_data_uri_returns_data_uri() -> None:
    style = Style(_minimal_style_data())
    assert (
        Avatar(style, {"seed": "test"})
        .to_data_uri()
        .startswith("data:image/svg+xml;charset=utf-8,")
    )


def test_to_data_uri_encodes_like_encodeuricomponent() -> None:
    # Independent of the implementation's quote() call: assert the actual
    # encodeURIComponent semantics every port produces, so a regression
    # (e.g. to quote_plus, or a wrong safe set) fails here.
    style = Style(_minimal_style_data())
    avatar = Avatar(style, {"seed": "test"})
    svg = avatar.to_string()
    prefix = "data:image/svg+xml;charset=utf-8,"
    payload = avatar.to_data_uri().removeprefix(prefix)

    # Structural XML characters must be percent-encoded, none left raw.
    assert "%3C" in payload and "%3E" in payload  # < >
    assert "%22" in payload  # "
    assert not any(c in payload for c in '<>"')
    # Spaces become %20 (never '+'); '#' (from url(#clip-…)) becomes %23.
    assert " " in svg and "%20" in payload and "+" not in payload
    assert "%23" in payload and "#" not in payload
    # encodeURIComponent leaves these unescaped; quote() must match.
    assert "(" in payload and ")" in payload and "%28" not in payload

"""Tests for deterministic option resolution."""

from __future__ import annotations

from typing import Any

import pytest

from dicebear import Style
from dicebear.errors import CircularColorReferenceError, ValidationError
from dicebear.options import Options
from dicebear.resolver import Resolver
from dicebear.utils.color import Color
from dicebear.validator import StyleValidator


def _make_resolver(style: Style, data: dict[str, Any] | None = None) -> Resolver:
    return Resolver(style, Options(data or {}))


def _minimal_style() -> Style:
    return Style({"canvas": {"width": 100, "height": 100, "elements": []}})


def _style_with_components() -> Style:
    return Style(
        {
            "canvas": {"width": 100, "height": 100, "elements": []},
            "components": {
                "eyes": {
                    "width": 50,
                    "height": 50,
                    "variants": {
                        "open": {"elements": []},
                        "closed": {"elements": []},
                        "wink": {"elements": []},
                    },
                }
            },
        }
    )


def _style_with_colors() -> Style:
    return Style(
        {
            "canvas": {"width": 100, "height": 100, "elements": []},
            "colors": {
                "skin": {"values": ["#f0c8a0", "#d4a574", "#8d5524"]},
                "hair": {
                    "values": ["#2c1b18", "#b55239", "#d6b370"],
                    "notEqualTo": ["skin"],
                },
                "background": {
                    "values": ["#ffffff", "#000000", "#cccccc"],
                    "contrastTo": "skin",
                },
            },
        }
    )


def _style_with_weights() -> Style:
    return Style(
        {
            "canvas": {"width": 100, "height": 100, "elements": []},
            "components": {
                "eyes": {
                    "width": 50,
                    "height": 50,
                    "variants": {
                        "common": {"elements": [], "weight": 10},
                        "rare": {"elements": [], "weight": 1},
                        "hidden": {"elements": [], "weight": 0},
                    },
                }
            },
        }
    )


def _full_options() -> dict[str, Any]:
    return {
        "seed": "test-seed",
        "size": 128,
        "idRandomization": True,
        "flip": ["horizontal", "vertical"],
        "fontFamily": ["Arial", "Helvetica"],
        "fontWeight": [400, 700],
        "scale": [0.8, 1.2],
        "borderRadius": [0, 50],
        "eyesProbability": 80,
        "eyesVariant": ["open", "closed", "wink"],
        "skinColor": ["#f0c8a0", "#d4a574"],
        "rotate": [-15, 15],
        "translateX": [-5, 5],
        "translateY": [-2, 2],
    }


# ---------------------------------------------------------------------------
# constructor
# ---------------------------------------------------------------------------


def test_accepts_minimal_options() -> None:
    assert _make_resolver(_minimal_style(), {}) is not None


def test_accepts_full_options() -> None:
    assert _make_resolver(_minimal_style(), _full_options()) is not None


# ---------------------------------------------------------------------------
# defaults
# ---------------------------------------------------------------------------


def test_defaults() -> None:
    resolver = _make_resolver(_minimal_style(), {})
    assert resolver.seed() == ""
    assert resolver.size() is None
    assert resolver.id_randomization() is False
    assert resolver.flip() == "none"
    assert resolver.font_family() == "system-ui"
    assert resolver.font_weight() == 400
    assert resolver.scale() == pytest.approx(1, abs=1e-10)
    assert resolver.border_radius() == pytest.approx(0, abs=1e-10)


def test_pattern_defaults() -> None:
    resolver = _make_resolver(_minimal_style(), {})
    assert resolver.variant("eyes") is None
    assert resolver.color("skin") == []
    assert resolver.color_fill("skin") == "solid"
    assert resolver.rotate() == pytest.approx(0, abs=1e-10)
    assert resolver.translate_x() == pytest.approx(0, abs=1e-10)
    assert resolver.translate_y() == pytest.approx(0, abs=1e-10)


# ---------------------------------------------------------------------------
# single values
# ---------------------------------------------------------------------------


def test_single_values() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "seed": "my-seed",
            "size": 256,
            "idRandomization": True,
            "flip": "horizontal",
            "fontFamily": "Arial",
            "fontWeight": 700,
            "scale": 1.5,
            "borderRadius": 25,
        },
    )
    assert resolver.seed() == "my-seed"
    assert resolver.size() == 256
    assert resolver.id_randomization() is True
    assert resolver.flip() == "horizontal"
    assert resolver.font_family() == "Arial"
    assert resolver.font_weight() == 700
    assert resolver.scale() == pytest.approx(1.5, abs=1e-10)
    assert resolver.border_radius() == pytest.approx(25, abs=1e-10)


def test_single_pattern_values() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "eyesProbability": 80,
            "eyesVariant": "open",
            "skinColor": "#f0c8a0",
            "rotate": 45,
            "translateX": 5,
            "translateY": -3,
        },
    )
    assert resolver.variant("eyes") is None
    assert resolver.color("skin") == ["#f0c8a0"]
    assert resolver.rotate() == pytest.approx(45, abs=1e-10)
    assert resolver.translate_x() == pytest.approx(5, abs=1e-10)
    assert resolver.translate_y() == pytest.approx(-3, abs=1e-10)


# ---------------------------------------------------------------------------
# PRNG resolution
# ---------------------------------------------------------------------------


def test_deterministic() -> None:
    full = _full_options()
    a = _make_resolver(_minimal_style(), full)
    b = _make_resolver(_minimal_style(), full)
    assert a.flip() == b.flip()
    assert a.font_family() == b.font_family()
    assert a.font_weight() == b.font_weight()
    assert a.scale() == b.scale()
    assert a.border_radius() == b.border_radius()


def test_different_seeds() -> None:
    full = _full_options()
    a = _make_resolver(_minimal_style(), {**full, "seed": "seed-a"})
    b = _make_resolver(_minimal_style(), {**full, "seed": "seed-b"})
    results = [
        a.flip() != b.flip(),
        a.font_family() != b.font_family(),
        a.scale() != b.scale(),
        a.rotate() != b.rotate(),
    ]
    assert any(results)


def test_picks_from_arrays() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "seed": "pick-test",
            "flip": ["horizontal", "vertical"],
            "skinColor": ["#f0c8a0", "#d4a574", "#8d5524"],
        },
    )
    assert resolver.flip() in ["horizontal", "vertical"]
    assert len(resolver.color("skin")) == 1
    assert resolver.color("skin")[0] in ["#f0c8a0", "#d4a574", "#8d5524"]


def test_interpolates_ranges() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "seed": "range-test",
            "scale": [0.8, 1.2],
            "borderRadius": [0, 50],
            "rotate": [-15, 15],
            "translateX": [-5, 5],
        },
    )
    assert 0.8 <= resolver.scale() <= 1.2
    assert 0 <= resolver.border_radius() <= 50
    assert -15 <= resolver.rotate() <= 15


def test_picks_color_fill_from_arrays() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {"seed": "fill-test", "skinColorFill": ["solid", "linear", "radial"]},
    )
    assert resolver.color_fill("skin") in ["solid", "linear", "radial"]


def test_color_fill_stops_for_gradient() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "seed": "gradient-test",
            "skinColor": ["#f0c8a0", "#d4a574", "#8d5524"],
            "skinColorFill": "linear",
            "skinColorFillStops": 2,
        },
    )
    colors = resolver.color("skin")
    assert len(colors) == 2
    for c in colors:
        assert c in ["#f0c8a0", "#d4a574", "#8d5524"]


def test_defaults_to_2_stops_for_gradient() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "seed": "gradient-default-test",
            "skinColor": ["#f0c8a0", "#d4a574", "#8d5524"],
            "skinColorFill": "radial",
        },
    )
    assert len(resolver.color("skin")) == 2


def test_single_color_for_solid_fill() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "seed": "solid-test",
            "skinColor": ["#f0c8a0", "#d4a574", "#8d5524"],
            "skinColorFill": "solid",
        },
    )
    colors = resolver.color("skin")
    assert len(colors) == 1
    assert colors[0] in ["#f0c8a0", "#d4a574", "#8d5524"]


def test_picks_from_font_weight_array() -> None:
    resolver = _make_resolver(
        _minimal_style(), {"seed": "fw-test", "fontWeight": [400, 700]}
    )
    assert resolver.font_weight() in [400, 700]


# ---------------------------------------------------------------------------
# colorFillStops via color()
# ---------------------------------------------------------------------------


def test_respects_custom_stops_count() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "seed": "stops-test",
            "skinColor": ["#ff0000", "#00ff00", "#0000ff", "#ffffff"],
            "skinColorFill": "linear",
            "skinColorFillStops": 3,
        },
    )
    assert len(resolver.color("skin")) == 3


def test_picks_integer_stops_from_range() -> None:
    for i in range(20):
        resolver = _make_resolver(
            _minimal_style(),
            {
                "seed": f"stops-{i}",
                "skinColor": ["#ff0000", "#00ff00", "#0000ff", "#ffffff", "#000000"],
                "skinColorFill": "radial",
                "skinColorFillStops": [2, 4],
            },
        )
        count = len(resolver.color("skin"))
        assert 2 <= count <= 4


# ---------------------------------------------------------------------------
# color_order
# ---------------------------------------------------------------------------


def test_color_order_defaults_to_random() -> None:
    resolver = _make_resolver(_minimal_style(), {"seed": "order-default"})
    assert resolver.color_order("skin") == "random"


def test_color_order_keeps_given_order_for_gradient_fills_when_fixed() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "seed": "order-fixed",
            "skinColor": ["#0055a4", "#ffffff", "#ef4135"],
            "skinColorFill": "linear",
            "skinColorOrder": "fixed",
        },
    )
    assert resolver.color("skin") == ["#0055a4", "#ffffff", "#ef4135"]


def test_color_order_keeps_order_for_every_seed() -> None:
    for i in range(20):
        resolver = _make_resolver(
            _minimal_style(),
            {
                "seed": f"order-fixed-{i}",
                "skinColor": ["#0055a4", "#ffffff", "#ef4135"],
                "skinColorFill": "linear",
                "skinColorOrder": "fixed",
            },
        )
        assert resolver.color("skin") == ["#0055a4", "#ffffff", "#ef4135"]


def test_color_order_defaults_stops_to_number_of_colors_when_fixed() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "seed": "order-stops",
            "skinColor": ["#ff0000", "#00ff00", "#0000ff", "#ffffff"],
            "skinColorFill": "linear",
            "skinColorOrder": "fixed",
        },
    )
    assert len(resolver.color("skin")) == 4


def test_color_order_respects_explicit_stop_count_when_fixed() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "seed": "order-explicit-stops",
            "skinColor": ["#0055a4", "#ffffff", "#ef4135"],
            "skinColorFill": "linear",
            "skinColorFillStops": 2,
            "skinColorOrder": "fixed",
        },
    )
    assert resolver.color("skin") == ["#0055a4", "#ffffff"]


def test_color_order_always_uses_first_color_for_solid_fills_when_fixed() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {
            "seed": "order-solid",
            "skinColor": ["#ef4135", "#0055a4"],
            "skinColorOrder": "fixed",
        },
    )
    assert resolver.color("skin") == ["#ef4135"]


def test_color_order_skips_contrast_sorting_when_fixed() -> None:
    # background.contrastTo = skin: by default the strongest-contrast candidate
    # comes first, with a fixed order the user's first color wins.
    options = {
        "seed": "order-contrast",
        "skinColor": "#000000",
        "backgroundColor": ["#111111", "#ffffff"],
    }
    control = _make_resolver(_style_with_colors(), options)
    fixed = _make_resolver(
        _style_with_colors(), {**options, "backgroundColorOrder": "fixed"}
    )
    assert control.color("background") == ["#ffffff"]
    assert fixed.color("background") == ["#111111"]


def test_color_order_still_applies_not_equal_to_filtering_when_fixed() -> None:
    # hair.notEqualTo = skin
    resolver = _make_resolver(
        _style_with_colors(),
        {
            "seed": "order-not-equal",
            "skinColor": "#2c1b18",
            "hairColor": ["#2c1b18", "#b55239", "#d6b370"],
            "hairColorFill": "linear",
            "hairColorOrder": "fixed",
        },
    )
    assert resolver.color("hair") == ["#b55239", "#d6b370"]


def test_color_order_keeps_style_palette_in_definition_order_when_fixed() -> None:
    # Without user-supplied colors, 'fixed' uses the palette as the style
    # lists it, for every seed.
    for i in range(5):
        resolver = _make_resolver(
            _style_with_colors(),
            {
                "seed": f"order-style-{i}",
                "skinColorFill": "linear",
                "skinColorFillStops": 3,
                "skinColorOrder": "fixed",
            },
        )
        assert resolver.color("skin") == ["#f0c8a0", "#d4a574", "#8d5524"]


def test_color_order_skips_contrast_sorting_for_style_palette_when_fixed() -> None:
    # background.contrastTo = skin: the contrast sort would put black first
    # against a white skin, the fixed order keeps white first.
    resolver = _make_resolver(
        _style_with_colors(),
        {
            "seed": "order-style-contrast",
            "skinColor": "#ffffff",
            "backgroundColorOrder": "fixed",
        },
    )
    assert resolver.color("background") == ["#ffffff"]


def test_color_order_defaults_stops_to_palette_size_when_fixed() -> None:
    resolver = _make_resolver(
        _style_with_colors(),
        {
            "seed": "order-style-stops",
            "skinColorFill": "linear",
            "skinColorOrder": "fixed",
        },
    )
    assert resolver.color("skin") == ["#f0c8a0", "#d4a574", "#8d5524"]


# ---------------------------------------------------------------------------
# component_transform
# ---------------------------------------------------------------------------


def test_component_transform_identity_defaults() -> None:
    t = _make_resolver(
        _style_with_components(), {"seed": "identity"}
    ).component_transform("eyes")
    assert t["rotate"] == pytest.approx(0.0, abs=1e-10)
    assert t["translateX"] == pytest.approx(0.0, abs=1e-10)
    assert t["translateY"] == pytest.approx(0.0, abs=1e-10)
    assert t["scale"] == pytest.approx(1.0, abs=1e-10)


def test_component_transform_draws_rotate_from_definition() -> None:
    style = Style(
        {
            "canvas": {"width": 100, "height": 100, "elements": []},
            "components": {
                "eyes": {
                    "width": 50,
                    "height": 50,
                    "rotate": {"min": -10, "max": 10},
                    "variants": {"open": {"elements": []}},
                }
            },
        }
    )
    t = _make_resolver(style, {"seed": "rotate"}).component_transform("eyes")
    assert -10 <= t["rotate"] <= 10


def test_component_transform_is_deterministic_per_seed() -> None:
    a = _make_resolver(_style_with_components(), {"seed": "pick"})
    b = _make_resolver(_style_with_components(), {"seed": "pick"})
    assert a.component_transform("eyes") == b.component_transform("eyes")


def test_component_transform_identity_for_unknown_component() -> None:
    t = _make_resolver(_minimal_style(), {"seed": "unknown"}).component_transform(
        "missing"
    )
    assert t["rotate"] == pytest.approx(0.0, abs=1e-10)
    assert t["translateX"] == pytest.approx(0.0, abs=1e-10)
    assert t["translateY"] == pytest.approx(0.0, abs=1e-10)
    assert t["scale"] == pytest.approx(1.0, abs=1e-10)


def test_root_scale_defaults_to_one() -> None:
    resolver = _make_resolver(_minimal_style(), {"seed": "root-scale"})
    assert resolver.scale() == pytest.approx(1.0, abs=1e-10)


# ---------------------------------------------------------------------------
# probability / visibility
# ---------------------------------------------------------------------------


def test_variant_when_probability_100() -> None:
    resolver = _make_resolver(
        _style_with_components(), {"seed": "visible-test", "eyesProbability": 100}
    )
    assert resolver.variant("eyes") is not None


def test_variant_null_when_probability_0() -> None:
    resolver = _make_resolver(
        _style_with_components(), {"seed": "hidden-test", "eyesProbability": 0}
    )
    assert resolver.variant("eyes") is None


def test_variant_visible_by_default() -> None:
    resolver = _make_resolver(
        _style_with_components(), {"seed": "default-visible-test"}
    )
    assert resolver.variant("eyes") is not None


# ---------------------------------------------------------------------------
# component hiding
# ---------------------------------------------------------------------------

_RECT = {
    "type": "element",
    "name": "rect",
    "attributes": {"width": "10", "height": "10"},
}
_HIDE_SEEDS = [f"hide-{i}" for i in range(40)]


def _hide_component(variants: dict[str, Any]) -> dict[str, Any]:
    return {"width": 10, "height": 10, "variants": variants}


def _hide_definition(
    hides: list[str] | None = None, more: dict[str, Any] | None = None
) -> dict[str, Any]:
    return {
        "canvas": {"width": 10, "height": 10, "elements": []},
        "components": {
            "hat": _hide_component(
                {
                    "hood": {"elements": [_RECT], "hides": hides or ["beard"]},
                    "none": {"elements": [_RECT]},
                }
            ),
            "beard": _hide_component(
                {"full": {"elements": [_RECT]}, "short": {"elements": [_RECT]}}
            ),
            **(more or {}),
        },
    }


def _hiding_style() -> Style:
    return Style(_hide_definition())


def _plain_style() -> Style:
    definition = _hide_definition()
    definition["components"]["hat"] = _hide_component(
        {"hood": {"elements": [_RECT]}, "none": {"elements": [_RECT]}}
    )

    return Style(definition)


def test_hiding_hides_a_component_while_the_hiding_variant_is_picked() -> None:
    style = _hiding_style()
    picks: set[str | None] = set()

    for seed in _HIDE_SEEDS:
        resolver = _make_resolver(style, {"seed": seed})
        hat = resolver.variant("hat")

        picks.add(hat)
        assert (resolver.variant("beard") is None) == (hat == "hood")

    assert picks == {"hood", "none"}


def test_hiding_changes_no_other_pick() -> None:
    hiding = _hiding_style()
    plain = _plain_style()

    for seed in _HIDE_SEEDS:
        a = _make_resolver(hiding, {"seed": seed})
        b = _make_resolver(plain, {"seed": seed})

        assert a.variant("hat") == b.variant("hat")

        if a.variant("hat") != "hood":
            assert a.variant("beard") == b.variant("beard")


def test_hiding_does_not_depend_on_which_component_is_resolved_first() -> None:
    style = _hiding_style()

    for seed in _HIDE_SEEDS:
        first = _make_resolver(style, {"seed": seed})
        second = _make_resolver(style, {"seed": seed})
        beard = first.variant("beard")

        second.variant("hat")
        assert second.variant("beard") == beard


def test_hiding_wins_over_the_probability_and_variant_options() -> None:
    resolver = _make_resolver(
        _hiding_style(),
        {
            "seed": "hide-options",
            "hatVariant": "hood",
            "beardProbability": 100,
            "beardVariant": "full",
        },
    )

    assert resolver.variant("beard") is None


def test_hiding_hides_nothing_while_the_hiding_component_is_invisible() -> None:
    resolver = _make_resolver(
        _hiding_style(),
        {"seed": "hide-invisible", "hatVariant": "hood", "hatProbability": 0},
    )

    assert resolver.variant("hat") is None
    assert resolver.variant("beard") is not None


def test_hiding_hides_the_aliases_of_a_base_component() -> None:
    style = Style(_hide_definition(["beard"], {"beardEcho": {"extends": "beard"}}))
    resolver = _make_resolver(style, {"seed": "hide-alias", "hatVariant": "hood"})

    assert resolver.variant("beard") is None
    assert resolver.variant("beardEcho") is None


def test_hiding_hides_only_the_alias_an_alias_name_names() -> None:
    style = Style(_hide_definition(["beardEcho"], {"beardEcho": {"extends": "beard"}}))
    resolver = _make_resolver(style, {"seed": "hide-alias", "hatVariant": "hood"})

    assert resolver.variant("beard") is not None
    assert resolver.variant("beardEcho") is None


def test_hiding_hides_through_an_alias_of_the_hiding_component() -> None:
    style = Style(_hide_definition(["beard"], {"hatTwin": {"extends": "hat"}}))

    for seed in _HIDE_SEEDS:
        resolver = _make_resolver(style, {"seed": seed})
        hidden = (
            resolver.variant("hat") == "hood" or resolver.variant("hatTwin") == "hood"
        )

        assert (resolver.variant("beard") is None) == hidden


def test_hiding_leaves_the_hidden_component_out_of_the_resolved_snapshot() -> None:
    resolver = _make_resolver(
        _hiding_style(), {"seed": "hide-snapshot", "hatVariant": "hood"}
    )

    resolver.variant("beard")
    assert "beardVariant" not in resolver.resolved()


def test_hiding_ends_a_cycle_that_skipped_validation(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Python has no lite entry like JS, so the validator is switched off to
    # let the cycle through.
    monkeypatch.setattr(StyleValidator, "validate", lambda data: None)
    style = Style(
        {
            "canvas": {"width": 10, "height": 10, "elements": []},
            "components": {
                "a": _hide_component({"on": {"elements": [_RECT], "hides": ["b"]}}),
                "b": _hide_component({"on": {"elements": [_RECT], "hides": ["a"]}}),
            },
        }
    )
    resolver = _make_resolver(style, {"seed": "hide-cycle"})
    picks = [resolver.variant("a"), resolver.variant("b")]

    assert len([pick for pick in picks if pick is not None]) == 1


# ---------------------------------------------------------------------------
# variant constraints
# ---------------------------------------------------------------------------


def test_only_picks_from_style_defined_variants() -> None:
    resolver = _make_resolver(
        _style_with_components(),
        {"seed": "variant-test", "eyesVariant": ["open", "closed", "invalid"]},
    )
    result = resolver.variant("eyes")
    assert result is not None
    assert result in ["open", "closed", "wink"]
    assert result != "invalid"


def test_variant_null_when_no_user_variants_match() -> None:
    resolver = _make_resolver(
        _style_with_components(),
        {"seed": "fallback-test", "eyesVariant": ["invalid1", "invalid2"]},
    )
    assert resolver.variant("eyes") is None


def test_empty_variant_array_yields_null_variant() -> None:
    resolver = _make_resolver(
        _style_with_components(), {"seed": "empty-test", "eyesVariant": []}
    )
    assert resolver.variant("eyes") is None


def test_picks_from_style_variants_when_no_option() -> None:
    resolver = _make_resolver(_style_with_components(), {"seed": "default-test"})
    result = resolver.variant("eyes")
    assert result is not None
    assert result in ["open", "closed", "wink"]


def test_variant_null_when_component_missing() -> None:
    resolver = _make_resolver(
        _minimal_style(), {"seed": "no-component-test", "eyesVariant": "open"}
    )
    assert resolver.variant("eyes") is None


# ---------------------------------------------------------------------------
# color constraints
# ---------------------------------------------------------------------------


def test_contrast_to_sorting() -> None:
    resolver = _make_resolver(
        _style_with_colors(),
        {
            "seed": "contrast-test",
            "skinColor": "#f0c8a0",
            "backgroundColor": ["#ffffff", "#000000", "#cccccc"],
        },
    )
    colors = resolver.color("background")
    assert len(colors) == 1
    assert colors[0] == "#000000"


def test_not_equal_to_filtering() -> None:
    resolver = _make_resolver(
        _style_with_colors(),
        {
            "seed": "not-equal-test",
            "skinColor": "#f0c8a0",
            "hairColor": ["#f0c8a0", "#2c1b18", "#b55239"],
        },
    )
    colors = resolver.color("hair")
    assert len(colors) == 1
    assert colors[0] != "#f0c8a0"


def test_not_equal_to_keeps_all_when_all_would_be_filtered() -> None:
    resolver = _make_resolver(
        _style_with_colors(),
        {"seed": "all-filtered-test", "skinColor": "#f0c8a0", "hairColor": ["#f0c8a0"]},
    )
    colors = resolver.color("hair")
    assert len(colors) == 1
    assert colors[0] == "#f0c8a0"


def test_color_caching() -> None:
    resolver = _make_resolver(
        _style_with_colors(),
        {"seed": "cache-test", "skinColor": ["#f0c8a0", "#d4a574"]},
    )
    assert resolver.color("skin") is resolver.color("skin")


def test_color_without_style_definition() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {"seed": "no-style-test", "customColor": ["#ff0000", "#00ff00"]},
    )
    colors = resolver.color("custom")
    assert len(colors) == 1
    assert colors[0] in ["#ff0000", "#00ff00"]


def test_circular_contrast_to_throws() -> None:
    style = Style(
        {
            "canvas": {"width": 100, "height": 100, "elements": []},
            "colors": {
                "a": {"values": ["#ff0000", "#00ff00"], "contrastTo": "b"},
                "b": {"values": ["#0000ff", "#ffffff"], "contrastTo": "a"},
            },
        }
    )
    resolver = _make_resolver(
        style,
        {
            "seed": "circular-test",
            "aColor": ["#ff0000", "#00ff00"],
            "bColor": ["#0000ff", "#ffffff"],
        },
    )
    with pytest.raises(CircularColorReferenceError) as exc_info:
        resolver.color("a")
    assert exc_info.value.chain == ["a", "b", "a"]
    assert "a → b → a" in str(exc_info.value)


_PALETTE = ["#241d22", "#b48c50", "#f1d792", "#dfb868", "#9b3025"]


def _hair_over(
    colors: dict[str, Any], options: dict[str, Any] | None = None
) -> list[str]:
    """Colors of ``hair`` over several seeds, as a sorted list of unique values."""
    style = Style(
        {"canvas": {"width": 100, "height": 100, "elements": []}, "colors": colors}
    )
    picked: set[str] = set()

    for i in range(60):
        data = {"seed": f"min-contrast-{i}", **(options or {})}
        picked.update(_make_resolver(style, data).color("hair"))

    return sorted(picked)


def _hair_on_skin(*skin: str) -> dict[str, Any]:
    return {
        "skin": {"values": list(skin)},
        "hair": {"values": _PALETTE, "minContrast": {"skin": 1.4}},
    }


def test_min_contrast_picks_among_the_colors_that_pass() -> None:
    assert _hair_over(_hair_on_skin("#f4d7c3")) == ["#241d22", "#9b3025", "#b48c50"]


def test_min_contrast_compares_against_every_stop_of_the_reference() -> None:
    colors = _hair_on_skin("#f4d7c3", "#3b2219")
    assert _hair_over(colors, {"skinColorFill": "linear"}) == ["#9b3025", "#b48c50"]


def test_min_contrast_uses_the_closest_color_when_none_passes() -> None:
    options = {"hairColor": ["#f8e0c8", "#ffe8d0"]}
    assert _hair_over(_hair_on_skin("#f4d7c3"), options) == ["#ffe8d0"]


@pytest.mark.parametrize("ref", ["background", "unknown"])
def test_min_contrast_has_no_effect_when_the_reference_has_no_colors(ref: str) -> None:
    colors = {"hair": {"values": _PALETTE, "minContrast": {ref: 21}}}
    assert _hair_over(colors) == sorted(_PALETTE)


def test_min_contrast_applies_to_a_background_set_by_the_user() -> None:
    colors = {"hair": {"values": _PALETTE, "minContrast": {"background": 4.5}}}
    options = {"backgroundColor": "#f4d7c3"}
    assert _hair_over(colors, options) == ["#241d22", "#9b3025"]


@pytest.mark.parametrize(
    "min_contrast", [{"skin": 1.4, "shirt": 3}, {"shirt": 3, "skin": 1.4}]
)
def test_min_contrast_requires_the_minimum_of_every_reference(
    min_contrast: dict[str, float],
) -> None:
    colors = {
        "skin": {"values": ["#f4d7c3"]},
        "shirt": {"values": ["#241d22"]},
        "hair": {"values": _PALETTE, "minContrast": min_contrast},
    }
    assert _hair_over(colors) == ["#b48c50"]


def test_circular_min_contrast_throws_for_the_name_that_sorts_first() -> None:
    style = Style(
        {
            "canvas": {"width": 100, "height": 100, "elements": []},
            "colors": {
                "a": {"values": ["#000000"], "minContrast": {"c": 2, "b": 2}},
                "b": {"values": ["#ffffff"], "notEqualTo": ["a"]},
                "c": {"values": ["#ffffff"], "notEqualTo": ["a"]},
            },
        }
    )
    resolver = _make_resolver(style, {"seed": "circular-min-contrast-test"})

    # Both: the failed attempt must not leave names on the stack.
    for name, chain in (("a", ["a", "b", "a"]), ("b", ["b", "a", "b"])):
        with pytest.raises(CircularColorReferenceError) as exc_info:
            resolver.color(name)
        assert exc_info.value.chain == chain


_DERIVED = {
    "ground": {"values": ["#def8e8"]},
    "icon": {"values": ["#a43b38", "#1034b1", "#007956", "#ffd54f"]},
    "light": {
        "derivedFrom": "icon",
        "toward": "ground",
        "lightness": 0.5,
        "chroma": 0.75,
    },
}


def _derived(options: dict[str, Any], colors: dict[str, Any] = _DERIVED) -> Resolver:
    canvas = {"width": 100, "height": 100, "elements": []}
    return _make_resolver(Style({"canvas": canvas, "colors": colors}), options)


def _lighter(color: str, target: str = "#def8e8") -> str:
    return Color.derive(color, 0.5, 0.75, target)


def test_derived_color_follows_its_source() -> None:
    seen = set()

    for i in range(40):
        resolver = _derived({"seed": f"derived-{i}"})
        # Asked for first, so the derived color has to resolve its source.
        light = resolver.color("light")
        icon = resolver.color("icon")
        assert light == [_lighter(icon[0])]
        seen.add(icon[0])

    assert len(seen) == 4


def test_derived_color_follows_colors_the_user_sets() -> None:
    options = {"iconColor": "#61206f", "groundColor": "#111111"}
    assert _derived(options).color("light") == [_lighter("#61206f", "#111111")]


def test_derived_color_moves_toward_white_when_the_target_has_no_color() -> None:
    options = {"iconColor": "#61206f", "groundColor": []}
    assert _derived(options).color("light") == [_lighter("#61206f", "#ffffff")]


def test_derived_color_moves_toward_the_first_stop_of_a_gradient() -> None:
    options = {
        "iconColor": "#61206f",
        "groundColor": ["#1a1a2e", "#def8e8"],
        "groundColorFill": "linear",
        "groundColorOrder": "fixed",
    }
    assert _derived(options).color("light") == [_lighter("#61206f", "#1a1a2e")]


def test_derived_color_is_empty_when_the_source_has_no_color() -> None:
    assert _derived({"iconColor": []}).color("light") == []


def test_derived_color_takes_over_the_gradient_of_its_source() -> None:
    resolver = _derived(
        {
            "seed": "gradient",
            "iconColorFill": "radial",
            "iconColorFillStops": 3,
            "iconColorAngle": [10, 80],
        }
    )

    assert resolver.color_fill("light") == "radial"
    assert len(resolver.color("light")) == 3
    assert resolver.color("light") == [_lighter(c) for c in resolver.color("icon")]
    assert resolver.color_angle("light") == resolver.color_angle("icon") != 0


def test_derived_color_prefers_its_own_options() -> None:
    resolver = _derived(
        {
            "iconColorFill": "linear",
            "iconColorFillStops": 4,
            "iconColorAngle": 45,
            "lightColorFill": "radial",
            "lightColorFillStops": 2,
            "lightColorAngle": 90,
        }
    )

    assert resolver.color_fill("light") == "radial"
    assert resolver.color_angle("light") == 90
    assert resolver.color("light") == [_lighter(c) for c in resolver.color("icon")[:2]]


def test_derived_color_uses_only_the_first_stop_with_a_solid_fill() -> None:
    resolver = _derived({"iconColorFill": "linear", "lightColorFill": "solid"})
    assert len(resolver.color("icon")) == 2
    assert resolver.color("light") == [_lighter(resolver.color("icon")[0])]


def test_derived_color_with_own_colors_behaves_like_an_ordinary_color() -> None:
    own = ["#ff00ff", "#00ffff", "#ffff00"]
    plain = {"icon": _DERIVED["icon"], "light": {"values": own}}
    seen = set()

    for i in range(40):
        color = _derived({"seed": f"own-{i}", "lightColor": own}).color("light")
        assert color == _derived({"seed": f"own-{i}"}, plain).color("light")
        seen.add(color[0])

    assert len(seen) == 3


def test_derived_color_with_own_colors_keeps_order_and_stops_of_its_source() -> None:
    own = ["#ff00ff", "#00ffff", "#ffff00", "#808080"]
    options = {"lightColor": own, "iconColorFill": "linear"}
    assert _derived({**options, "iconColorOrder": "fixed"}).color("light") == own
    assert len(_derived({**options, "iconColorFillStops": 3}).color("light")) == 3


def test_circular_derived_color_throws() -> None:
    resolver = _derived(
        {},
        {
            "a": {"derivedFrom": "b", "lightness": 0.5},
            "b": {"values": ["#ffffff", "#000000"], "minContrast": {"a": 2}},
        },
    )

    with pytest.raises(CircularColorReferenceError) as exc_info:
        resolver.color("a")
    assert exc_info.value.chain == ["a", "b", "a"]


def test_circular_not_equal_to_throws() -> None:
    style = Style(
        {
            "canvas": {"width": 100, "height": 100, "elements": []},
            "colors": {
                "a": {"values": ["#ff0000"], "notEqualTo": ["b"]},
                "b": {"values": ["#00ff00"], "notEqualTo": ["a"]},
            },
        }
    )
    resolver = _make_resolver(
        style,
        {
            "seed": "circular-not-equal-test",
            "aColor": ["#ff0000"],
            "bColor": ["#00ff00"],
        },
    )
    with pytest.raises(CircularColorReferenceError) as exc_info:
        resolver.color("a")
    assert exc_info.value.chain == ["a", "b", "a"]
    assert "a → b → a" in str(exc_info.value)


# ---------------------------------------------------------------------------
# resolved
# ---------------------------------------------------------------------------


def test_resolved_includes_consumed_values() -> None:
    resolver = _make_resolver(
        _minimal_style(),
        {"seed": "test", "flip": ["horizontal", "vertical"], "scale": [0.5, 1]},
    )
    resolver.seed()
    resolver.flip()
    resolver.scale()
    resolved = resolver.resolved()
    assert resolved["flip"] in ["horizontal", "vertical", "none"]
    assert isinstance(resolved["scale"], (int, float))


def test_resolved_does_not_include_seed() -> None:
    resolver = _make_resolver(_minimal_style(), {"seed": "test"})
    resolver.seed()
    assert "seed" not in resolver.resolved()


def test_resolved_memoized() -> None:
    resolver = _make_resolver(
        _minimal_style(), {"seed": "test", "flip": ["horizontal", "vertical"]}
    )
    assert resolver.flip() == resolver.flip()


def test_resolved_includes_variant_values() -> None:
    resolver = _make_resolver(
        _style_with_components(), {"seed": "test", "eyesVariant": ["open", "closed"]}
    )
    resolver.variant("eyes")
    resolved = resolver.resolved()
    assert "eyesVariant" in resolved
    assert resolved["eyesVariant"] in ["open", "closed", "wink"]


def test_resolved_includes_color_values() -> None:
    resolver = _make_resolver(
        _style_with_colors(), {"seed": "test", "skinColor": ["#ff0000", "#00ff00"]}
    )
    resolver.color("skin")
    resolved = resolver.resolved()
    assert "skinColor" in resolved
    assert isinstance(resolved["skinColor"], list)


# ---------------------------------------------------------------------------
# variant weights
# ---------------------------------------------------------------------------


def test_weight_zero_never_picked() -> None:
    for i in range(100):
        resolver = _make_resolver(_style_with_weights(), {"seed": f"weight-{i}"})
        assert resolver.variant("eyes") != "hidden"


def test_weight_zero_allowed_when_explicit() -> None:
    resolver = _make_resolver(
        _style_with_weights(), {"seed": "explicit-hidden", "eyesVariant": "hidden"}
    )
    assert resolver.variant("eyes") == "hidden"


def test_higher_weight_favored() -> None:
    common_count = sum(
        1
        for i in range(200)
        if _make_resolver(_style_with_weights(), {"seed": f"favor-{i}"}).variant("eyes")
        == "common"
    )
    assert common_count > 100


def test_object_variant_overrides_weights() -> None:
    for i in range(100):
        resolver = _make_resolver(
            _style_with_weights(),
            {"seed": f"override-{i}", "eyesVariant": {"hidden": 1}},
        )
        assert resolver.variant("eyes") == "hidden"


def test_object_variant_filters_and_weights() -> None:
    for i in range(100):
        resolver = _make_resolver(
            _style_with_weights(),
            {"seed": f"filter-{i}", "eyesVariant": {"common": 1, "rare": 1}},
        )
        assert resolver.variant("eyes") in ["common", "rare"]


def test_all_weights_zero_fallback() -> None:
    style = Style(
        {
            "canvas": {"width": 100, "height": 100, "elements": []},
            "components": {
                "eyes": {
                    "width": 50,
                    "height": 50,
                    "variants": {
                        "a": {"elements": [], "weight": 0},
                        "b": {"elements": [], "weight": 0},
                    },
                }
            },
        }
    )
    resolver = _make_resolver(style, {"seed": "all-zero"})
    assert resolver.variant("eyes") in ["a", "b"]


def test_deterministic_with_weights() -> None:
    a = _make_resolver(_style_with_weights(), {"seed": "deterministic-test"})
    b = _make_resolver(_style_with_weights(), {"seed": "deterministic-test"})
    assert a.variant("eyes") == b.variant("eyes")


# ---------------------------------------------------------------------------
# color_angle
# ---------------------------------------------------------------------------


def test_color_angle_default() -> None:
    resolver = _make_resolver(_minimal_style(), {})
    assert resolver.color_angle("skin") == pytest.approx(0, abs=1e-10)


def test_color_angle_single_value() -> None:
    resolver = _make_resolver(_minimal_style(), {"skinColorAngle": 45})
    assert resolver.color_angle("skin") == pytest.approx(45, abs=1e-10)


def test_color_angle_range() -> None:
    resolver = _make_resolver(
        _minimal_style(), {"seed": "angle-test", "skinColorAngle": [-90, 90]}
    )
    value = resolver.color_angle("skin")
    assert -90 <= value <= 90


# ---------------------------------------------------------------------------
# animation_speed_for
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "options",
    [
        {"blinkAnimationSpeed": 0},
        {"blinkAnimationSpeed": [0.5, 2, 4]},
        {"BlinkAnimationSpeed": 2},
        {"blinkAnimationSpeed": "fast"},
    ],
    ids=["zero", "range-excess", "uppercase", "string"],
)
def test_named_animation_speed_rejects_invalid_values(options: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        Options(options)


@pytest.mark.parametrize(
    "options",
    [{"animation": "yes"}, {"animation": ["blink"]}, {"blinkAnimation": "yes"}],
    ids=["string", "list", "named-string"],
)
def test_animation_rejects_non_boolean_values(options: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        Options(options)


def test_named_animation_delay_wins_over_global() -> None:
    resolver = _make_resolver(
        _minimal_style(), {"animationDelay": 1, "blinkAnimationDelay": -2}
    )

    assert resolver.animation_delay() == 1
    assert resolver.animation_delay_for("blink") == -2
    assert resolver.animation_delay_for("sway") == 1
    assert resolver.animation_delay_for(None) == 1
    assert _make_resolver(_minimal_style()).animation_delay_for("blink") == 0


def test_named_animation_delay_draws_range_under_its_own_key() -> None:
    options = {"seed": "x", "animationDelay": [0, 3], "blinkAnimationDelay": [0, 3]}
    resolver = _make_resolver(_minimal_style(), options)
    global_ = resolver.animation_delay()
    blink = resolver.animation_delay_for("blink")

    assert 0 <= global_ <= 3
    assert 0 <= blink <= 3
    assert global_ != blink
    assert (
        _make_resolver(_minimal_style(), options).animation_delay_for("blink") == blink
    )


def test_named_animation_switch_wins_over_global() -> None:
    on = _make_resolver(_minimal_style(), {"animation": False, "blinkAnimation": True})

    assert on.animation_plays("blink") is True
    assert on.animation_plays("sway") is False
    assert on.animation_plays(None) is False
    assert on.resolved()["blinkAnimation"] is True
    assert "swayAnimation" not in on.resolved()

    off = _make_resolver(_minimal_style(), {"animation": True, "blinkAnimation": False})

    assert off.animation_plays("blink") is False
    assert off.animation_plays("sway") is True
    assert off.animation_plays(None) is True


def test_named_animation_speed_wins_over_global() -> None:
    resolver = _make_resolver(
        _minimal_style(), {"animationSpeed": 0.5, "blinkAnimationSpeed": 2}
    )

    assert resolver.animation_speed_for("blink") == 2
    assert resolver.animation_speed_for("sway") == 0.5
    assert resolver.animation_speed_for(None) == 0.5
    assert resolver.resolved()["blinkAnimationSpeed"] == 2
    assert "swayAnimationSpeed" not in resolver.resolved()


def test_named_animation_speed_draws_range_under_its_own_key() -> None:
    options = {
        "seed": "x",
        "blinkAnimationSpeed": [0.5, 2],
        "swayAnimationSpeed": [0.5, 2],
    }
    resolver = _make_resolver(_minimal_style(), options)
    blink = resolver.animation_speed_for("blink")

    assert 0.5 <= blink <= 2
    assert blink != resolver.animation_speed_for("sway")
    assert (
        blink
        != _make_resolver(
            _minimal_style(), {"seed": "x", "animationSpeed": [0.5, 2]}
        ).animation_speed()
    )
    assert (
        _make_resolver(_minimal_style(), options).animation_speed_for("blink") == blink
    )


def test_animation_speed_global_factor_is_shared_by_every_timeline() -> None:
    resolver = _make_resolver(_minimal_style(), {"animationSpeed": 2})

    assert resolver.animation_speed_for("blink") == 2
    assert resolver.animation_speed_for(None) == 2

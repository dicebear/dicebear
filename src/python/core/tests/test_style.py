"""Tests for the Style wrapper and its value-object views."""

from __future__ import annotations

import json
from typing import Any

import pytest

from dicebear import Style
from dicebear.errors import StyleValidationError, ValidationError


def _minimal() -> dict[str, Any]:
    return {"canvas": {"width": 100, "height": 100, "elements": []}}


def _full() -> dict[str, Any]:
    return {
        "$schema": "https://example.com/schema.json",
        "$comment": "Test style",
        "meta": {
            "license": {
                "name": "MIT",
                "url": "https://example.com/license",
                "text": "MIT License",
            },
            "creator": {"name": "Test", "url": "https://example.com"},
            "source": {"name": "Source", "url": "https://example.com/source"},
        },
        "canvas": {
            "width": 200,
            "height": 200,
            "elements": [
                {
                    "type": "element",
                    "name": "rect",
                    "attributes": {"width": "100", "height": "100", "fill": "#ff0000"},
                    "children": [{"type": "text", "value": "hello"}],
                },
                {"type": "component", "name": "eyes"},
                {"type": "text", "value": {"type": "variable", "name": "initials"}},
            ],
        },
        "components": {
            "eyes": {
                "width": 50,
                "height": 50,
                "probability": 100,
                "rotate": {"min": -10, "max": 10},
                "translate": {"x": {"min": 0, "max": 5}, "y": {"min": -2, "max": 2}},
                "variants": {
                    "open": {
                        "elements": [
                            {
                                "type": "element",
                                "name": "circle",
                                "attributes": {"r": "10", "cx": "25", "cy": "25"},
                            }
                        ]
                    },
                    "closed": {
                        "elements": [
                            {
                                "type": "element",
                                "name": "line",
                                "attributes": {
                                    "x1": "10",
                                    "y1": "25",
                                    "x2": "40",
                                    "y2": "25",
                                },
                            }
                        ]
                    },
                },
            }
        },
        "colors": {
            "skin": {"values": ["#f0c8a0", "#d4a574", "#8d5524"]},
            "hair": {
                "values": ["#2c1b18", "#b55239"],
                "notEqualTo": ["skin"],
                "minContrast": {"skin": 1.4},
            },
            "background": {"values": ["#ffffff", "#000000"], "contrastTo": "skin"},
        },
    }


# ---------------------------------------------------------------------------
# constructor
# ---------------------------------------------------------------------------


def test_accepts_minimal_definition() -> None:
    assert Style(_minimal()) is not None


def test_accepts_full_definition() -> None:
    assert Style(_full()) is not None


def test_from_json_parses_raw_definition() -> None:
    style = Style.from_json(json.dumps(_full()))
    assert style.schema() == "https://example.com/schema.json"


def test_from_json_raises_json_decode_error_for_malformed_json() -> None:
    with pytest.raises(json.JSONDecodeError):
        Style.from_json("not json")


def test_from_json_raises_style_validation_error_for_invalid_definition() -> None:
    with pytest.raises(StyleValidationError):
        Style.from_json("{}")


def test_throws_style_validation_error_for_invalid_data() -> None:
    with pytest.raises(StyleValidationError):
        Style({})


def test_throws_validation_error() -> None:
    with pytest.raises(ValidationError):
        Style({})


def test_throws_runtime_error() -> None:
    with pytest.raises(RuntimeError):
        Style({})


def test_error_includes_details() -> None:
    with pytest.raises(StyleValidationError) as exc_info:
        Style({})
    assert isinstance(exc_info.value.details, list)
    assert len(exc_info.value.details) > 0


# ---------------------------------------------------------------------------
# primitive methods
# ---------------------------------------------------------------------------


def test_returns_schema() -> None:
    full = _full()
    assert Style(full).schema() == full["$schema"]


def test_returns_comment() -> None:
    full = _full()
    assert Style(full).comment() == full["$comment"]


def test_returns_none_for_missing_optional_primitives() -> None:
    style = Style(_minimal())
    assert style.schema() is None
    assert style.comment() is None


def test_returns_defaults_for_missing_optional_objects() -> None:
    style = Style(_minimal())
    assert style.meta() is not None
    assert style.meta().license().name() is None
    assert style.meta().creator().name() is None
    assert style.meta().source().name() is None
    assert style.attributes() == {}


# ---------------------------------------------------------------------------
# canvas
# ---------------------------------------------------------------------------


def test_canvas_width_and_height() -> None:
    style = Style(_full())
    assert style.canvas().width() == 200
    assert style.canvas().height() == 200


def test_canvas_elements() -> None:
    style = Style(_full())
    elements = style.canvas().elements()
    assert len(elements) == 3
    assert elements[0].type() == "element"
    assert elements[0].name() == "rect"
    assert elements[1].type() == "component"
    assert elements[1].name() == "eyes"


def test_canvas_element_children() -> None:
    children = Style(_full()).canvas().elements()[0].children()
    assert len(children) == 1
    assert children[0].type() == "text"
    assert children[0].value() == "hello"


def test_canvas_element_attributes() -> None:
    attrs = Style(_full()).canvas().elements()[0].attributes()
    assert attrs is not None
    assert attrs["width"] == "100"
    assert attrs["fill"] == "#ff0000"


def test_canvas_element_variable_reference() -> None:
    el = Style(_full()).canvas().elements()[2]
    assert el.type() == "text"
    assert el.value() == {"type": "variable", "name": "initials"}


def test_canvas_caches_elements() -> None:
    style = Style(_full())
    assert style.canvas().elements() is style.canvas().elements()


# ---------------------------------------------------------------------------
# meta
# ---------------------------------------------------------------------------


def test_meta_license() -> None:
    meta = Style(_full()).meta()
    assert meta.license().name() == "MIT"
    assert meta.license().url() == "https://example.com/license"
    assert meta.license().text() == "MIT License"


def test_meta_creator() -> None:
    meta = Style(_full()).meta()
    assert meta.creator().name() == "Test"
    assert meta.creator().url() == "https://example.com"


def test_meta_source() -> None:
    assert Style(_full()).meta().source().name() == "Source"


def test_meta_cached() -> None:
    style = Style(_full())
    assert style.meta() is style.meta()


# ---------------------------------------------------------------------------
# components
# ---------------------------------------------------------------------------


def test_components_returns_map() -> None:
    components = Style(_full()).components()
    assert len(components) == 1
    assert "eyes" in components


def test_component_properties() -> None:
    eyes = Style(_full()).components()["eyes"]
    assert eyes.width() == 50
    assert eyes.height() == 50
    assert eyes.probability() == 100
    assert eyes.rotate() == {"min": -10, "max": 10}


def test_component_translate() -> None:
    translate = Style(_full()).components()["eyes"].translate()
    assert translate.x() == {"min": 0, "max": 5}
    assert translate.y() == {"min": -2, "max": 2}


def test_component_variants() -> None:
    eyes = Style(_full()).components()["eyes"]
    assert len(eyes.variants()) == 2
    assert "open" in eyes.variants()
    assert "closed" in eyes.variants()


def test_variant_elements() -> None:
    open_ = Style(_full()).components()["eyes"].variants()["open"]
    assert len(open_.elements()) == 1
    assert open_.elements()[0].name() == "circle"


def test_empty_components_when_none() -> None:
    assert len(Style(_minimal()).components()) == 0


def test_components_cached() -> None:
    style = Style(_full())
    assert style.components() is style.components()


# ---------------------------------------------------------------------------
# colors
# ---------------------------------------------------------------------------


def test_colors_returns_map() -> None:
    assert len(Style(_full()).colors()) == 3


def test_color_values() -> None:
    skin = Style(_full()).colors()["skin"]
    assert skin.values() == ["#f0c8a0", "#d4a574", "#8d5524"]


def test_color_not_equal_to() -> None:
    hair = Style(_full()).colors()["hair"]
    assert hair.not_equal_to() == ["skin"]


def test_color_min_contrast() -> None:
    colors = Style(_full()).colors()
    assert colors["hair"].min_contrast() == {"skin": 1.4}
    assert colors["skin"].min_contrast() == {}


def test_derived_color_fields() -> None:
    definition = _minimal()
    definition["colors"] = {
        "icon": {"values": ["#a43b38"]},
        "light": {
            "derivedFrom": "icon",
            "toward": "background",
            "lightness": 0.5,
            "chroma": 0.75,
        },
        "dark": {"derivedFrom": "icon", "lightness": -1},
    }
    colors = Style(definition).colors()

    assert colors["light"].derived_from() == "icon"
    assert colors["light"].toward() == "background"
    assert colors["light"].lightness() == 0.5
    assert colors["light"].chroma() == 0.75
    assert colors["light"].values() == []
    assert colors["dark"].toward() is None
    assert colors["dark"].lightness() == -1
    assert colors["dark"].chroma() == 1
    assert colors["icon"].derived_from() is None


def test_color_contrast_to() -> None:
    background = Style(_full()).colors()["background"]
    assert background.contrast_to() == "skin"


def test_empty_colors_when_none() -> None:
    assert len(Style(_minimal()).colors()) == 0


def test_colors_cached() -> None:
    style = Style(_full())
    assert style.colors() is style.colors()


# ---------------------------------------------------------------------------
# component aliases
# ---------------------------------------------------------------------------


def _alias_definition() -> dict[str, Any]:
    return {
        "canvas": {"width": 100, "height": 100, "elements": []},
        "components": {
            "eyes": {
                "width": 50,
                "height": 60,
                "probability": 80,
                "rotate": {"min": -10, "max": 10},
                "scale": {"min": 0.9, "max": 1.1},
                "translate": {"x": {"min": -5, "max": 5}, "y": {"min": -2, "max": 2}},
                "variants": {
                    "open": {
                        "elements": [
                            {
                                "type": "element",
                                "name": "circle",
                                "attributes": {"r": "5"},
                            }
                        ]
                    },
                    "closed": {
                        "elements": [
                            {
                                "type": "element",
                                "name": "line",
                                "attributes": {"x1": "0", "x2": "10"},
                            }
                        ]
                    },
                },
            },
            "eyesRight": {"extends": "eyes"},
        },
    }


def test_alias_exposed_as_map_entry() -> None:
    components = Style(_alias_definition()).components()
    assert "eyesRight" in components
    assert components["eyesRight"].extends_name() == "eyes"
    assert components["eyes"].extends_name() is None


def test_alias_inherits_width_and_height() -> None:
    alias = Style(_alias_definition()).components()["eyesRight"]
    assert alias.width() == 50
    assert alias.height() == 60


def test_alias_inherits_variants() -> None:
    alias = Style(_alias_definition()).components()["eyesRight"]
    assert list(alias.variants().keys()) == ["open", "closed"]


def test_alias_delegates_probability_rotate_scale_translate_to_source() -> None:
    alias = Style(_alias_definition()).components()["eyesRight"]
    assert alias.probability() == 80
    assert alias.rotate() == {"min": -10, "max": 10}
    assert alias.scale() == {"min": 0.9, "max": 1.1}
    assert alias.translate().x() == {"min": -5, "max": 5}
    assert alias.translate().y() == {"min": -2, "max": 2}


def test_alias_rejects_unknown_extends_target() -> None:
    with pytest.raises(StyleValidationError):
        Style(
            {
                "canvas": {"width": 100, "height": 100, "elements": []},
                "components": {"eyesRight": {"extends": "missing"}},
            }
        )


def test_alias_rejects_alias_of_alias() -> None:
    with pytest.raises(StyleValidationError):
        Style(
            {
                "canvas": {"width": 100, "height": 100, "elements": []},
                "components": {
                    "eyes": {
                        "width": 10,
                        "height": 10,
                        "variants": {"open": {"elements": []}},
                    },
                    "eyesRight": {"extends": "eyes"},
                    "eyesRightAgain": {"extends": "eyesRight"},
                },
            }
        )


# ---------------------------------------------------------------------------
# component hiding
# ---------------------------------------------------------------------------

_RECT = {"type": "element", "name": "rect", "attributes": {"width": "10"}}


def _hiding_component(variants: dict[str, Any]) -> dict[str, Any]:
    return {"width": 10, "height": 10, "variants": variants}


def _hiding_style(components: dict[str, Any]) -> dict[str, Any]:
    return {
        "canvas": {
            "width": 10,
            "height": 10,
            "elements": [{"type": "component", "name": name} for name in components],
        },
        "components": components,
    }


def _hat(hides: list[str]) -> dict[str, Any]:
    return _hiding_component(
        {"hood": {"elements": [_RECT], "hides": hides}, "none": {"elements": [_RECT]}}
    )


def _beard() -> dict[str, Any]:
    return _hiding_component({"full": {"elements": [_RECT]}})


def _hiders(style: Style, name: str) -> list[tuple[str, list[str]]]:
    return [
        (hider.component, sorted(hider.variants)) for hider in style.hiders_of(name)
    ]


def _rejects(components: dict[str, Any], instance_path: str, message: str) -> None:
    with pytest.raises(StyleValidationError) as exc_info:
        Style(_hiding_style(components))

    assert {"instancePath": instance_path, "message": message} in [
        {"instancePath": d.get("instancePath"), "message": d.get("message")}
        for d in exc_info.value.details
    ]


def test_hiding_indexes_the_hiding_variants_of_each_component() -> None:
    style = Style(_hiding_style({"hat": _hat(["beard"]), "beard": _beard()}))

    assert _hiders(style, "beard") == [("hat", ["hood"])]
    assert _hiders(style, "hat") == []


def test_hiding_variant_exposes_its_hides() -> None:
    style = Style(_hiding_style({"hat": _hat(["beard"]), "beard": _beard()}))
    variants = style.components()["hat"].variants()

    assert variants["hood"].hides() == ["beard"]
    assert variants["none"].hides() == []


def test_hiding_reaches_the_aliases_of_a_base_component() -> None:
    style = Style(
        _hiding_style(
            {
                "hat": _hat(["beard"]),
                "beard": _beard(),
                "beardEcho": {"extends": "beard"},
            }
        )
    )

    assert _hiders(style, "beard") == [("hat", ["hood"])]
    assert _hiders(style, "beardEcho") == [("hat", ["hood"])]


def test_hiding_reaches_only_the_alias_an_alias_name_names() -> None:
    style = Style(
        _hiding_style(
            {
                "hat": _hat(["beardEcho"]),
                "beard": _beard(),
                "beardEcho": {"extends": "beard"},
            }
        )
    )

    assert _hiders(style, "beard") == []
    assert _hiders(style, "beardEcho") == [("hat", ["hood"])]


def test_hiding_lets_an_alias_of_the_hiding_component_hide_too() -> None:
    style = Style(
        _hiding_style(
            {
                "hat": _hat(["beard"]),
                "hatTwin": {"extends": "hat"},
                "beard": _beard(),
            }
        )
    )

    assert _hiders(style, "beard") == [("hat", ["hood"]), ("hatTwin", ["hood"])]


def test_hiding_rejects_an_unknown_component() -> None:
    _rejects(
        {"hat": _hat(["moustache"]), "beard": _beard()},
        "/components/hat/variants/hood/hides/0",
        'references unknown component "moustache"',
    )


def test_hiding_rejects_a_name_inherited_from_object_prototype() -> None:
    # Mirrors the JS own-keys check: a dict has no inherited keys, so the
    # name is simply unknown.
    _rejects(
        {"hat": _hat(["constructor"]), "beard": _beard()},
        "/components/hat/variants/hood/hides/0",
        'references unknown component "constructor"',
    )


def test_hiding_rejects_hiding_its_own_component() -> None:
    _rejects(
        {"hat": _hat(["hat"]), "beard": _beard()},
        "/components/hat/variants/hood/hides/0",
        'hides "hat", a component of its own',
    )


def test_hiding_rejects_hiding_its_own_component_through_an_alias() -> None:
    _rejects(
        {"hat": _hat(["hatTwin"]), "hatTwin": {"extends": "hat"}, "beard": _beard()},
        "/components/hat/variants/hood/hides/0",
        'hides "hatTwin", a component of its own',
    )


def test_hiding_rejects_a_chain_at_both_ends() -> None:
    components = {
        "hat": _hat(["beard"]),
        "beard": _hiding_component({"full": {"elements": [_RECT], "hides": ["mouth"]}}),
        "mouth": _hiding_component({"open": {"elements": [_RECT]}}),
    }

    _rejects(
        components,
        "/components/hat/variants/hood/hides/0",
        'hides "beard", which hides components itself — chains are not allowed',
    )
    _rejects(
        components,
        "/components/beard/variants/full/hides/0",
        'belongs to "beard", which is hidden itself — chains are not allowed',
    )


def test_hiding_rejects_a_chain_through_an_alias() -> None:
    _rejects(
        {
            "hat": _hat(["beardEcho"]),
            "beard": _hiding_component(
                {"full": {"elements": [_RECT], "hides": ["mouth"]}}
            ),
            "beardEcho": {"extends": "beard"},
            "mouth": _hiding_component({"open": {"elements": [_RECT]}}),
        },
        "/components/hat/variants/hood/hides/0",
        'hides "beardEcho", which hides components itself — chains are not allowed',
    )


def test_hiding_collects_every_error_before_raising() -> None:
    with pytest.raises(StyleValidationError) as exc_info:
        Style(
            _hiding_style(
                {
                    "hat": _hat(["moustache", "hat"]),
                    "scarf": _hat(["unknown"]),
                    "beard": _beard(),
                }
            )
        )

    assert [d.get("instancePath") for d in exc_info.value.details] == [
        "/components/hat/variants/hood/hides/0",
        "/components/scarf/variants/hood/hides/0",
        "/components/hat/variants/hood/hides/1",
    ]


def test_hiding_accepts_several_components_hiding_the_same_one() -> None:
    style = Style(
        _hiding_style(
            {"hat": _hat(["beard"]), "scarf": _hat(["beard"]), "beard": _beard()}
        )
    )

    assert len(style.hiders_of("beard")) == 2


def _track(keyframes: list[dict[str, Any]]) -> dict[str, Any]:
    return {"duration": 1, "tracks": {"opacity": {"keyframes": keyframes}}}


def test_rejects_animations_inside_defs() -> None:
    # The schema rejects animations below defs: a <use> clones only the node
    # it references, so the animating wrapper never reaches the instance.
    with pytest.raises(StyleValidationError):
        Style(
            {
                "canvas": {
                    "width": 100,
                    "height": 100,
                    "elements": [
                        {
                            "type": "element",
                            "name": "defs",
                            "children": [
                                {
                                    "type": "element",
                                    "name": "circle",
                                    "attributes": {"id": "dot", "r": "10"},
                                    "animations": [_track([{"at": 0, "value": 1}])],
                                }
                            ],
                        }
                    ],
                }
            }
        )


def test_rejects_animations_below_a_clip_path() -> None:
    # The schema rejects animations below clipPath: <g> is no valid clipPath
    # content, so the wrapper would empty the clip region.
    with pytest.raises(StyleValidationError):
        Style(
            {
                "canvas": {
                    "width": 100,
                    "height": 100,
                    "elements": [
                        {
                            "type": "element",
                            "name": "clipPath",
                            "attributes": {"id": "clip"},
                            "children": [
                                {
                                    "type": "element",
                                    "name": "g",
                                    "children": [
                                        {
                                            "type": "element",
                                            "name": "circle",
                                            "attributes": {"r": "10"},
                                            "animations": [
                                                _track([{"at": 0, "value": 1}])
                                            ],
                                        }
                                    ],
                                }
                            ],
                        }
                    ],
                }
            }
        )


def test_accepts_animations_inside_a_mask() -> None:
    style = Style(
        {
            "canvas": {
                "width": 100,
                "height": 100,
                "elements": [
                    {
                        "type": "element",
                        "name": "mask",
                        "attributes": {"id": "fade"},
                        "children": [
                            {
                                "type": "element",
                                "name": "circle",
                                "attributes": {"r": "10", "fill": "#fff"},
                                "animations": [_track([{"at": 0, "value": 1}])],
                            }
                        ],
                    }
                ],
            }
        }
    )

    assert style.has_animations() is True


# ---------------------------------------------------------------------------
# nesting depth
# ---------------------------------------------------------------------------


def _nest(levels: int, leaf: Any) -> Any:
    value = leaf

    for _ in range(levels):
        value = [value]

    return value


@pytest.mark.parametrize("key", ["width", "elements"])
def test_a_deeply_nested_definition_is_invalid(key: str) -> None:
    definition = _minimal()
    definition["canvas"][key] = _nest(5000, "x")

    with pytest.raises(StyleValidationError, match="nesting"):
        Style(definition)


def test_a_definition_that_contains_itself_is_invalid() -> None:
    definition = _minimal()
    definition["canvas"]["self"] = definition["canvas"]

    with pytest.raises(StyleValidationError):
        Style(definition)


@pytest.mark.parametrize("levels", [100, 5000, 100000])
def test_from_json_turns_down_deeply_nested_text_as_invalid(levels: int) -> None:
    nested = "[" * levels + "]" * levels
    text = '{"canvas":{"width":100,"height":100,"elements":' + nested + "}}"

    with pytest.raises(StyleValidationError, match="nesting"):
        Style.from_json(text)

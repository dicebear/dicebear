"""Validation of avatar options."""

from __future__ import annotations

import math
from typing import TYPE_CHECKING, Any

from ..errors import ErrorDetail, OptionsValidationError
from ._depth import MAX_DEPTH_MESSAGE, exceeds_max_depth
from ._schema import OptionsSchemaValidator

if TYPE_CHECKING:
    from ..style import Style

_COMPONENT_SUFFIXES = ("Variant", "Probability")
_COLOR_SUFFIXES = (
    "Color",
    "ColorFill",
    "ColorFillStops",
    "ColorAngle",
    "ColorOrder",
)


def _non_finite(value: Any, path: str = "") -> str | None:
    """JSON pointer of the first number in ``value`` that is not finite.

    JSON cannot carry Infinity or NaN, and the other ports turn such a value
    down. The schema leaves a variant weight without a maximum, so ``inf``
    passed it here. Runs after the depth check, so ``value`` nests at most a
    few levels.
    """
    if isinstance(value, float):
        return None if math.isfinite(value) else path

    if isinstance(value, dict):
        items: Any = value.items()
    elif isinstance(value, list):
        items = enumerate(value)
    else:
        return None

    for key, inner in items:
        pointer = f"{path}/{str(key).replace('~', '~0').replace('/', '~1')}"
        found = _non_finite(inner, pointer)

        if found is not None:
            return found

    return None


def _name_before(key: str, suffixes: tuple[str, ...]) -> str | None:
    """What precedes the suffix ``key`` ends with, ``None`` without one."""
    for suffix in suffixes:
        if key.endswith(suffix):
            return key.removesuffix(suffix)

    return None


def _variant_names(value: Any) -> list[tuple[str, str]]:
    """The variant names in a ``${name}Variant`` value, each with its path
    below the option: a single name, a list of names, or a map from name to
    weight.
    """
    if isinstance(value, str):
        return [("", value)]

    if isinstance(value, dict):
        return [(f"/{name}", name) for name in value]

    return [(f"/{index}", name) for index, name in enumerate(value)]


class OptionsValidator:
    """Validates avatar options: the nesting limit, the shared ``options.json``
    schema and that every number is finite, in that order.

    :meth:`validate_names` then checks the names in the options against the
    style, which the schema does not know.
    """

    @staticmethod
    def validate(data: Any) -> None:
        if exceeds_max_depth(data):
            raise OptionsValidationError([{"message": MAX_DEPTH_MESSAGE}])

        OptionsSchemaValidator.validate(data)

        non_finite = _non_finite(data)

        if non_finite is not None:
            raise OptionsValidationError(
                [
                    {
                        "instancePath": non_finite,
                        "message": "must be a finite number",
                    }
                ]
            )

    @staticmethod
    def validate_names(data: dict[str, Any] | None, style: Style) -> None:
        """Check every component, variant and color name against ``style``.

        Raises one :class:`OptionsValidationError` that lists all unknown
        names. Expects options that passed :meth:`validate`.

        An alias shares the options of its source, so its own name is no
        option either. ``background`` is a color of every style. Animation
        names are not checked: ``${name}Animation`` may address a name the
        style does not have.
        """
        errors: list[ErrorDetail] = []
        components = style.components()
        colors = style.colors()

        for key, value in (data or {}).items():
            path = f"/{key}"
            name = _name_before(key, _COMPONENT_SUFFIXES)

            if name is not None:
                component = components.get(name)

                if component is None:
                    errors.append(
                        {
                            "instancePath": path,
                            "message": f'references unknown component "{name}"',
                        }
                    )
                elif component.extends_name() is not None:
                    option = component.source_name() + key.removeprefix(name)
                    errors.append(
                        {
                            "instancePath": path,
                            "message": f'references alias "{name}" — '
                            f'use "{option}" instead',
                        }
                    )
                elif key.endswith("Variant"):
                    variants = component.variants()

                    errors.extend(
                        {
                            "instancePath": path + below,
                            "message": f'references unknown variant "{variant}"',
                        }
                        for below, variant in _variant_names(value)
                        if variant not in variants
                    )

                continue

            name = _name_before(key, _COLOR_SUFFIXES)

            if name is not None and name != "background" and name not in colors:
                errors.append(
                    {
                        "instancePath": path,
                        "message": f'references unknown color "{name}"',
                    }
                )

        if errors:
            raise OptionsValidationError(errors)

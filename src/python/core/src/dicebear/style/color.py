"""Read-only view over an entry in a style definition's ``colors`` block."""

from __future__ import annotations

from typing import Any, cast


class Color:
    """Read-only view over an entry in a style definition's ``colors`` block."""

    def __init__(self, data: dict[str, Any]) -> None:
        self._data = data

    def values(self) -> list[str]:
        """Return the candidate color values, in definition order.

        The result is empty for a color that is calculated from another one.
        """
        return cast("list[str]", self._data.get("values", []))

    def not_equal_to(self) -> list[str]:
        """Return colors the resolver should avoid picking (empty when unset)."""
        return cast("list[str]", self._data.get("notEqualTo", []))

    def contrast_to(self) -> str | None:
        """Return the name of a color to contrast against, or ``None``."""
        return cast("str | None", self._data.get("contrastTo"))

    def min_contrast(self) -> dict[str, float]:
        """Return the minimum contrast ratios to other colors, keyed by their names.

        The result is empty when the field is unset.
        """
        return cast("dict[str, float]", self._data.get("minContrast", {}))

    def derived_from(self) -> str | None:
        """Return the name of the color this one is calculated from.

        ``None`` when it has a palette of its own.
        """
        return cast("str | None", self._data.get("derivedFrom"))

    def toward(self) -> str | None:
        """Return the name of the color whose lightness a derived color moves to.

        ``None`` when the target is white or black.
        """
        return cast("str | None", self._data.get("toward"))

    def lightness(self) -> float:
        """Return how far the lightness of a derived color moves to its target.

        0 for a color with a palette.
        """
        return cast("float", self._data.get("lightness", 0))

    def chroma(self) -> float:
        """Return the factor for the chroma of a derived color, 1 when unset."""
        return cast("float", self._data.get("chroma", 1))

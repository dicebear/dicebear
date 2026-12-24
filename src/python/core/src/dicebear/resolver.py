"""Deterministic resolution of options against a style, with memoization."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any, TypeVar, cast

from .errors import CircularColorReferenceError
from .options import COLOR_ORDER_FIXED, COLOR_ORDER_RANDOM, Options, Range
from .prng import Prng
from .style import Style
from .style.color import Color as StyleColor
from .style.component import Component
from .style.component_variant import ComponentVariant
from .utils.color import Color as ColorUtil

T = TypeVar("T")


class Resolver:
    """Bundles the :class:`Style`, validated :class:`Options`, and a seeded
    :class:`Prng`, exposing them as memoized named accessors.

    The memo also serves as the informational snapshot returned by
    :meth:`resolved` — every value the resolver picks during one resolution
    lands there, except for the raw seed.
    """

    def __init__(self, style: Style, options: Options) -> None:
        self._style = style
        self._options = options
        self._prng = Prng(self.seed())
        self._color_resolving: list[str] = []
        self._hide_resolving: list[str] = []
        self._result: dict[str, Any] = {}
        self._tag_filter_cache: (
            tuple[
                list[tuple[str, list[str]]],
                dict[str, None],
                list[tuple[str, str | None]],
                set[str],
            ]
            | None
        ) = None

    def seed(self) -> str:
        # Deliberately not memoized — the seed is the only input kept out of the
        # resolved() snapshot, so a serialized avatar never leaks it.
        return self._options.seed() or ""

    def size(self) -> int | None:
        return self._memo("size", self._options.size)

    def id_randomization(self) -> bool:
        return self._memo(
            "idRandomization", lambda: self._options.id_randomization() or False
        )

    def animation(self) -> bool:
        # Deliberately without PRNG involvement: whether an avatar animates
        # must not depend on the seed.
        return self._memo("animation", lambda: self._options.animation() or False)

    def animation_plays(self, name: str | None) -> bool:
        """Return whether one timeline plays.

        A named timeline follows its ``{name}Animation`` switch when the user
        set one, recorded under that key, and the global ``animation`` switch
        otherwise. Unnamed timelines always follow the global switch.
        """
        value = None if name is None else self._options.animation_for(name)

        if name is None or value is None:
            return self.animation()

        return self._memo(f"{name}Animation", lambda: value)

    def animation_speed(self) -> float:
        return self._memo_float("animationSpeed", self._options.animation_speed(), 1.0)

    def animation_speed_for(self, name: str | None) -> float:
        """Return the speed factor of one timeline.

        A named timeline plays at its ``{name}AnimationSpeed`` option when the
        user set one, drawn under that key, and at the global factor
        otherwise. Unnamed timelines always follow the global factor. The
        option is drawn only when asked for, so it reaches the resolved()
        snapshot once the renderer hashes the style's names, and never for a
        name the style does not carry.
        """
        range_ = None if name is None else self._options.animation_speed_for(name)

        if name is None or range_ is None:
            return self.animation_speed()

        return self._memo_float(f"{name}AnimationSpeed", range_, 1.0)

    def animation_delay(self) -> float:
        return self._memo_float("animationDelay", self._options.animation_delay(), 0.0)

    def animation_delay_for(self, name: str | None) -> float:
        """Return the start offset of one timeline in seconds.

        A named timeline uses its ``{name}AnimationDelay`` option when the
        user set one, drawn under that key, and the global offset otherwise.
        Unnamed timelines always follow the global offset.
        """
        range_ = None if name is None else self._options.animation_delay_for(name)

        if name is None or range_ is None:
            return self.animation_delay()

        return self._memo_float(f"{name}AnimationDelay", range_, 0.0)

    def animation_respect_reduced_motion(self) -> bool:
        """Whether the animation CSS sits inside a ``prefers-reduced-motion``
        media query. On by default. Renderers that ignore media queries need
        it off, and the app then decides about ``animation`` from the system
        setting.
        """
        return self._memo(
            "animationRespectReducedMotion",
            lambda: self._options.animation_respect_reduced_motion() is not False,
        )

    def title(self) -> str | None:
        return self._memo("title", self._options.title)

    def flip(self) -> str:
        return self._memo(
            "flip", lambda: self._prng.pick("flip", self._options.flip()) or "none"
        )

    def font_family(self) -> str:
        return self._memo(
            "fontFamily",
            lambda: (
                self._prng.pick("fontFamily", self._options.font_family())
                or "system-ui"
            ),
        )

    def font_weight(self) -> int | float:
        return self._memo(
            "fontWeight",
            lambda: self._prng.pick("fontWeight", self._options.font_weight()) or 400,
        )

    def scale(self) -> float:
        return self._memo_float("scale", self._options.scale(), 1.0)

    def border_radius(self) -> float:
        return self._memo_float("borderRadius", self._options.border_radius(), 0.0)

    def rotate(self) -> float:
        return self._memo_float("rotate", self._options.rotate(), 0.0)

    def translate_x(self) -> float:
        return self._memo_float("translateX", self._options.translate_x(), 0.0)

    def translate_y(self) -> float:
        return self._memo_float("translateY", self._options.translate_y(), 0.0)

    def variant(self, name: str) -> str | None:
        """Select a variant for the given component.

        The pool the PRNG draws from is built from the per-component
        ``{name}Variant`` option and the global ``tags`` filter (see
        :meth:`_variant_weights`). Only variants that exist in the style
        definition are considered.
        """
        return self._memo(f"{name}Variant", lambda: self._resolve_variant(name))

    def _resolve_variant(self, name: str) -> str | None:
        component = self._style.components().get(name)

        if (
            component is None
            or self._is_hidden(name)
            or not self._is_visible(name, component)
        ):
            return None

        return self._prng.weighted_pick(
            f"{name}Variant", self._variant_weights(component)
        )

    def _variant_weights(self, component: Component) -> dict[str, int | float]:
        """Build the name → weight map the PRNG draws a variant from.

        The per-component ``{name}Variant`` option is more specific than the
        global ``tags`` filter, so it takes precedence: when set, it fully
        governs the component's pool (its named variants, weighted by the option)
        and the tags filter is ignored for that component. The tags filter
        applies only where the user gave no explicit ``{name}Variant`` (see
        :meth:`_tag_filtered_names`), and falls back to every variant when
        neither is set.

        Names the style does not define are dropped, and an empty
        ``{name}Variant`` (or an empty tag result) yields no variant.
        """
        variants = component.variants()
        named = self._options.component_variant(component.source_name())
        weights: dict[str, int | float] = {}

        if named is not None:
            names: list[str] = list(named.keys())
        elif len(self._options.tags()) > 0:
            names = self._tag_filtered_names(variants)
        else:
            names = list(variants.keys())

        for v in names:
            variant = variants.get(v)

            if variant is not None:
                weights[v] = named[v] if named is not None else variant.weight()

        return weights

    def _tag_filter(
        self,
    ) -> tuple[
        list[tuple[str, list[str]]],
        dict[str, None],
        list[tuple[str, str | None]],
        set[str],
    ]:
        """Classify the parsed :meth:`Options.tags` tokens into the allow
        groups, bare requirements and disallows the filter is composed from.

        The result depends only on the options, never on a component, so it is
        computed once per avatar rather than rebuilt for each of a style's
        components. The fourth element is the subset of the disallows carrying
        no value, kept as a lookup set for the per-component narrowing.
        """
        if self._tag_filter_cache is not None:
            return self._tag_filter_cache

        allows: dict[str, list[str]] = {}
        bares: dict[str, None] = {}
        disallows: list[tuple[str, str | None]] = []
        bare_disallows: set[str] = set()

        for token in self._options.tags():
            if token.negated:
                disallows.append((token.category, token.value))

                if token.value is None:
                    bare_disallows.add(token.category)
            elif token.value is not None:
                allows.setdefault(token.category, []).append(token.value)
            else:
                bares[token.category] = None

        # Materialize the allow groups once, not on every variant.
        self._tag_filter_cache = (
            list(allows.items()),
            bares,
            disallows,
            bare_disallows,
        )

        return self._tag_filter_cache

    def _tag_filtered_names(self, variants: dict[str, ComponentVariant]) -> list[str]:
        """Narrow a component's variants to the names satisfying the global
        ``tags`` filter, applying the parsed :meth:`Options.tags` tokens in one
        pass over the pool:

        - A positive ``cat:value`` token is an axis-scoped allow. Within each
          category some allow mentions, a variant is kept only if it carries no
          tag in that category (untouched) or matches one of the allowed values
          (OR within the category). Distinct allowed categories combine with
          AND, and a category no allow mentions is left unconstrained.
        - A bare positive ``cat`` token requires the category: it drops
          variants that carry no tag in ``cat``. It only binds where the
          category is in use -- a component with no ``cat`` tag on any variant
          is left untouched, so ``animation`` turns on a style's opt-in
          animation without erasing the components that know nothing about it.
        - A negative ``!cat``/``!cat:value`` token disallows, dropping every
          variant carrying any tag in ``cat`` (bare) or the exact ``cat:value``
          tag. Disallows are checked alongside allows but always win.

        Returns the surviving variant names in definition order.
        """
        allow_groups, bares, disallows, bare_disallows = self._tag_filter()

        # A bare token only binds where its category is in use, so this
        # narrowing -- unlike the classification -- is genuinely per-component.
        required = [
            category
            for category in bares
            if category not in bare_disallows
            and any(variant.has_tag(category) for variant in variants.values())
        ]

        names: list[str] = []

        for name, variant in variants.items():
            allowed = all(
                not variant.has_tag(category)
                or any(variant.has_tag(category, value) for value in values)
                for category, values in allow_groups
            ) and all(variant.has_tag(category) for category in required)
            disallowed = any(
                variant.has_tag(category, value) for category, value in disallows
            )

            if allowed and not disallowed:
                names.append(name)

        return names

    def color(self, name: str) -> list[str]:
        return self._memo(f"{name}Color", lambda: self._resolve_color(name))

    def color_fill(self, name: str) -> str:
        def compute() -> str:
            fills = self._options.color_fill(name)
            source = self._derived_from(name)

            if len(fills) == 0 and source is not None:
                return self.color_fill(source)

            return self._prng.pick(f"{name}ColorFill", fills) or "solid"

        return self._memo(f"{name}ColorFill", compute)

    def color_angle(self, name: str) -> float:
        range_ = self._options.color_angle(name)
        source = self._derived_from(name)

        if range_ is None and source is not None:
            return self._memo(f"{name}ColorAngle", lambda: self.color_angle(source))

        return self._memo_float(f"{name}ColorAngle", range_, 0.0)

    def color_order(self, name: str) -> str:
        # Deliberately not memoized: unlike color_fill this is no PRNG pick, so
        # it stays out of the resolved() snapshot.
        order = self._options.color_order(name)
        source = self._derived_from(name)

        if order is None and source is not None:
            return self.color_order(source)

        return order or COLOR_ORDER_RANDOM

    def component_transform(self, name: str) -> dict[str, float]:
        """Pick the rotate/translateX/translateY/scale values for a component.

        Memoized per ``name``, so the four values land in :meth:`resolved` as
        ``{name}Rotate`` / ``{name}TranslateX`` / ``{name}TranslateY`` /
        ``{name}Scale`` for downstream introspection.
        """
        component = self._style.components().get(name)

        return {
            "rotate": self._memo_float(
                f"{name}Rotate",
                component.rotate() if component is not None else None,
                0.0,
            ),
            "translateX": self._memo_float(
                f"{name}TranslateX",
                component.translate().x() if component is not None else None,
                0.0,
            ),
            "translateY": self._memo_float(
                f"{name}TranslateY",
                component.translate().y() if component is not None else None,
                0.0,
            ),
            "scale": self._memo_float(
                f"{name}Scale",
                component.scale() if component is not None else None,
                1.0,
            ),
        }

    def resolved(self) -> dict[str, Any]:
        """Return an informational snapshot of every value the resolver picked.

        Unset entries (``None``) are filtered out so they disappear on JSON
        encode, mirroring the JS behavior. Whole-number floats are emitted as
        ints (``1``, not ``1.0``) so ``to_json()`` is byte-identical to the JS
        and Rust ports. The raw seed is excluded.
        """
        return {k: _num_value(v) for k, v in self._result.items() if v is not None}

    def _probability(self, component: Component) -> int | float:
        """Return the visibility probability (0–100) for the component.

        Aliases read the source component's user-set probability so a single
        ``{source}Probability`` option propagates to every alias of the source.
        """
        raw = self._options.component_probability(component.source_name())

        return raw if raw is not None else component.probability()

    def _is_hidden(self, name: str) -> bool:
        """Return whether a variant picked for another component hides this one.

        It wins over the ``{name}Probability`` and ``{name}Variant`` options.
        The PRNG draws by key, so resolving the hiding component early changes
        none of its picks, and a hidden component draws nothing.

        The validator rules out chains, so for a valid style this looks one
        step ahead. A component met again on the way counts as not hidden, so
        a cycle in a definition that skipped validation ends instead of
        recursing.
        """
        if name in self._hide_resolving:
            return False

        self._hide_resolving.append(name)

        try:
            for hider in self._style.hiders_of(name):
                variant = self.variant(hider.component)

                if variant is not None and variant in hider.variants:
                    return True

            return False
        finally:
            self._hide_resolving.pop()

    def _is_visible(self, name: str, component: Component) -> bool:
        return self._prng.bool(f"{name}Probability", self._probability(component))

    def _resolve_color(self, name: str) -> list[str]:
        """Resolve a named color to its final stop list, applying contrast
        sorting and the ``notEqualTo`` and ``minContrast`` filters from the style
        definition.

        A user-set ``{name}ColorOrder: 'fixed'`` pins the candidates to their
        given order, whether they come from the option or from the style's
        palette: the shuffle and the contrast sort are skipped (the
        ``notEqualTo`` and ``minContrast`` filters still apply), and the gradient
        stop count defaults to the number of candidates instead of 2.

        A derived color takes whatever the user did not set for it from its
        source: the colors, which are calculated then, but also the fill, the
        number of stops, the angle and the order. Colors of its own turn it into
        an ordinary color without constraints.
        """
        user_colors = self._options.color(name)
        style_color = self._style.colors().get(name)

        if user_colors is not None:
            source = user_colors
        elif style_color is not None:
            source = style_color.values()
        else:
            source = []

        candidates = [ColorUtil.to_hex(c) for c in source]
        fixed = self.color_order(name) == COLOR_ORDER_FIXED
        fill = self.color_fill(name)
        stops = (
            1
            if fill == "solid"
            else self._color_fill_stops(name, len(candidates) if fixed else 2)
        )

        if style_color is None:
            return self._order(name, candidates, fixed)[:stops]

        # Detect circular references (e.g. a.contrastTo = b, b.contrastTo = a).
        if name in self._color_resolving:
            raise CircularColorReferenceError([*self._color_resolving, name])

        self._color_resolving.append(name)
        derived_from = style_color.derived_from()
        contrast_to = style_color.contrast_to()
        not_equal_to = style_color.not_equal_to()

        try:
            if derived_from is not None and user_colors is None:
                return self._derive_colors(name, style_color, derived_from)

            if contrast_to is not None and not fixed:
                ref = self.color(contrast_to)
                ref_color = ref[0] if len(ref) > 0 else None

                if ref_color is not None:
                    candidates = ColorUtil.sort_by_contrast(candidates, ref_color)

            if len(not_equal_to) > 0:
                excluded: list[str] = []

                for ref_name in not_equal_to:
                    excluded.extend(self.color(ref_name))

                candidates = ColorUtil.filter_not_equal_to(candidates, excluded)

            # Skip shuffle when sorted by contrast to preserve the ordering.
            ordered = (
                candidates
                if contrast_to is not None
                else self._order(name, candidates, fixed)
            )

            # Filtered after the shuffle, so that a color only changes where it
            # broke the rule: a shorter list would be shuffled differently.
            return ColorUtil.filter_min_contrast(
                ordered, self._min_contrast_references(style_color.min_contrast())
            )[:stops]
        finally:
            self._color_resolving.pop()

    def _derived_from(self, name: str) -> str | None:
        """Return the source of a derived color, ``None`` for any other color."""
        style_color = self._style.colors().get(name)

        return None if style_color is None else style_color.derived_from()

    def _derive_colors(
        self, name: str, style_color: StyleColor, derived_from: str
    ) -> list[str]:
        """Calculate the stops of a derived color.

        There is one for every stop of its source, in the same order. Draws
        nothing from the PRNG for the colors, so a derived color never changes
        another pick. A fill or a stop count set for the derived color itself can
        only take stops away.
        """
        source = self.color(derived_from)
        toward = style_color.toward()
        # Without a color to move to, `derive` falls back to white.
        targets = [] if toward is None else self.color(toward)
        target = targets[0] if len(targets) > 0 else None
        colors = [
            ColorUtil.derive(
                color, style_color.lightness(), style_color.chroma(), target
            )
            for color in source
        ]

        if self.color_fill(name) == "solid":
            return colors[:1]

        range_ = self._options.color_fill_stops(name)

        return (
            colors
            if range_ is None
            else colors[: self._prng.integer(f"{name}ColorFillStops", range_)]
        )

    def _min_contrast_references(
        self, min_contrast: dict[str, float]
    ) -> list[tuple[str, float]]:
        """Resolve the colors a ``minContrast`` object refers to.

        Pairs every stop with the minimum of its group. The names are resolved in
        sorted order, so the order of the keys never decides which circular
        reference is reported.
        """
        return [
            (color, min_contrast[ref])
            for ref in sorted(min_contrast)
            for color in self.color(ref)
        ]

    def _order(self, name: str, candidates: list[str], fixed: bool) -> list[str]:
        """Apply ``{name}ColorOrder`` to the candidate list.

        ``random`` shuffles via the PRNG, ``fixed`` keeps the candidates as
        given, duplicates included.
        """
        return candidates if fixed else self._prng.shuffle(f"{name}Color", candidates)

    def _color_fill_stops(self, name: str, fallback: int) -> int:
        range_ = self._options.color_fill_stops(name)
        source = self._derived_from(name)

        if range_ is None and source is not None:
            return self._color_fill_stops(source, fallback)

        return (
            fallback
            if range_ is None
            else self._prng.integer(f"{name}ColorFillStops", range_)
        )

    def _memo_float(self, key: str, range_: Range | None, fallback: float) -> float:
        return self._memo(
            key, lambda: fallback if range_ is None else self._prng.float(key, range_)
        )

    def _memo(self, key: str, compute: Callable[[], T]) -> T:
        if key in self._result:
            return cast(T, self._result[key])

        value = compute()
        self._result[key] = value

        return value


def _num_value(value: Any) -> Any:
    """Encode a numeric snapshot value the way the JS/Rust ports do.

    A whole-number float becomes a JSON integer (``1``, not ``1.0``) so the
    resolved-options snapshot is byte-identical across ports. ``bool`` is an
    ``int`` subclass but never a ``float``, so it is left untouched; non-floats,
    fractional floats, and non-finite floats (``NaN`` / ``inf``) pass through.
    """
    if isinstance(value, float) and value.is_integer() and abs(value) < 2**53:
        return int(value)

    return value

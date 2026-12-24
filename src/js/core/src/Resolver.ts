import { Options } from './Options.js';
import { Prng } from './Prng.js';
import type { Range } from './StyleDefinition.js';
import { Color } from './Utils/Color.js';
import { CircularColorReferenceError } from './Error/CircularColorReferenceError.js';
import type { Style } from './Style.js';
import type { Color as StyleColor } from './Style/Color.js';
import type { Component } from './Style/Component.js';
import type { ComponentVariant } from './Style/ComponentVariant.js';
import {
  COLOR_ORDER_FIXED,
  COLOR_ORDER_RANDOM,
  type StyleOptionsFlipValue,
  type StyleOptionsColorFillValue,
  type StyleOptionsColorOrderValue,
  type StyleOptions,
} from './StyleOptions.js';

/**
 * The `tags` filter tokens grouped by role, as {@link Resolver} composes them.
 * `bareDisallows` is the subset of `disallows` carrying no value, cached so the
 * per-component narrowing can cancel the matching bare requirements.
 */
type TagFilter = {
  allowGroups: [string, string[]][];
  bares: ReadonlySet<string>;
  disallows: { category: string; value?: string }[];
  bareDisallows: ReadonlySet<string>;
};

/**
 * Bundles the three inputs needed to derive any deterministic value for an
 * avatar — the {@link Style}, the validated user {@link Options}, and a
 * seeded {@link Prng} — and exposes them as named accessors. Each accessor
 * memoizes its result so that repeated calls cannot drift. The memo also
 * serves as the informational snapshot returned by {@link resolved} — every
 * value the resolver picks during one resolution lands there, except for
 * the raw seed.
 */
export class Resolver<D = unknown> {
  #style: Style<D>;
  #options: Options<D>;
  #prng: Prng;
  #colorResolving: string[] = [];
  #hideResolving: string[] = [];
  #result: Record<string, unknown> = {};
  #tagFilterCache?: TagFilter;

  constructor(style: Style<D>, options: Options<D>) {
    this.#style = style;
    this.#options = options;
    this.#prng = new Prng(this.seed());
  }

  seed(): string {
    // Deliberately not memoized — the seed is the only input we keep out of
    // the {@link resolved} snapshot, so a serialized avatar never leaks it.
    return this.#options.seed() ?? '';
  }

  size(): number | undefined {
    return this.#memo('size', () => this.#options.size());
  }

  idRandomization(): boolean {
    return this.#memo(
      'idRandomization',
      () => this.#options.idRandomization() ?? false,
    );
  }

  animation(): boolean {
    // Deliberately without PRNG involvement: whether an avatar animates must
    // not depend on the seed.
    return this.#memo('animation', () => this.#options.animation() ?? false);
  }

  /**
   * Whether one timeline plays. A named timeline follows its
   * `${name}Animation` switch when the user set one, recorded under that
   * key, and the global `animation` switch otherwise. Unnamed timelines
   * always follow the global switch.
   */
  animationPlays(name: string | undefined): boolean {
    const value =
      name === undefined ? undefined : this.#options.animationFor(name);

    if (name === undefined || value === undefined) {
      return this.animation();
    }

    return this.#memo(`${name}Animation`, () => value);
  }

  animationSpeed(): number {
    return this.#memoFloat('animationSpeed', this.#options.animationSpeed(), 1);
  }

  /**
   * Returns the speed factor of one timeline. A named timeline plays at its
   * `${name}AnimationSpeed` option when the user set one, drawn under that
   * key, and at the global factor otherwise. Unnamed timelines always follow
   * the global factor.
   */
  animationSpeedFor(name: string | undefined): number {
    const range =
      name === undefined ? undefined : this.#options.animationSpeedFor(name);

    if (name === undefined || range === undefined) {
      return this.animationSpeed();
    }

    return this.#memoFloat(`${name}AnimationSpeed`, range, 1);
  }

  animationDelay(): number {
    return this.#memoFloat('animationDelay', this.#options.animationDelay(), 0);
  }

  /**
   * Returns the start offset of one timeline in seconds. A named timeline
   * uses its `${name}AnimationDelay` option when the user set one, drawn
   * under that key, and the global offset otherwise. Unnamed timelines
   * always follow the global offset.
   */
  animationDelayFor(name: string | undefined): number {
    const range =
      name === undefined ? undefined : this.#options.animationDelayFor(name);

    if (name === undefined || range === undefined) {
      return this.animationDelay();
    }

    return this.#memoFloat(`${name}AnimationDelay`, range, 0);
  }

  /**
   * Whether the animation CSS sits inside a `prefers-reduced-motion` media
   * query. On by default. Renderers that ignore media queries need it off,
   * and the app then decides about `animation` from the system setting.
   */
  animationRespectReducedMotion(): boolean {
    return this.#memo(
      'animationRespectReducedMotion',
      () => this.#options.animationRespectReducedMotion() ?? true,
    );
  }

  title(): string | undefined {
    return this.#memo('title', () => this.#options.title());
  }

  flip(): StyleOptionsFlipValue {
    return this.#memo(
      'flip',
      () => this.#prng.pick('flip', this.#options.flip()) ?? 'none',
    );
  }

  fontFamily(): string {
    return this.#memo(
      'fontFamily',
      () =>
        this.#prng.pick('fontFamily', this.#options.fontFamily()) ??
        'system-ui',
    );
  }

  fontWeight(): number {
    return this.#memo(
      'fontWeight',
      () => this.#prng.pick('fontWeight', this.#options.fontWeight()) ?? 400,
    );
  }

  scale(): number {
    return this.#memoFloat('scale', this.#options.scale(), 1);
  }

  borderRadius(): number {
    return this.#memoFloat('borderRadius', this.#options.borderRadius(), 0);
  }

  rotate(): number {
    return this.#memoFloat('rotate', this.#options.rotate(), 0);
  }

  translateX(): number {
    return this.#memoFloat('translateX', this.#options.translateX(), 0);
  }

  translateY(): number {
    return this.#memoFloat('translateY', this.#options.translateY(), 0);
  }

  /**
   * Selects a variant for the given component. The pool the PRNG draws from is
   * built from the per-component `${name}Variant` option and the global `tags`
   * filter (see {@link #variantWeights}). Only variants that exist in the style
   * definition are considered.
   */
  variant(name: string): string | undefined {
    return this.#memo(`${name}Variant`, () => {
      const component = this.#style.components().get(name);

      if (
        !component ||
        this.#isHidden(name) ||
        !this.#isVisible(name, component)
      ) {
        return undefined;
      }

      return this.#prng.weightedPick(
        `${name}Variant`,
        this.#variantWeights(component),
      );
    });
  }

  color(name: string): readonly string[] {
    return this.#memo(`${name}Color`, () => this.#resolveColor(name));
  }

  colorFill(name: string): StyleOptionsColorFillValue {
    return this.#memo(`${name}ColorFill`, () => {
      const fills = this.#options.colorFill(name);
      const source = this.#style.colors().get(name)?.derivedFrom();

      if (fills.length === 0 && source !== undefined) {
        return this.colorFill(source);
      }

      return this.#prng.pick(`${name}ColorFill`, fills) ?? 'solid';
    });
  }

  colorAngle(name: string): number {
    const range = this.#options.colorAngle(name);
    const source = this.#style.colors().get(name)?.derivedFrom();

    if (!range && source !== undefined) {
      return this.#memo(`${name}ColorAngle`, () => this.colorAngle(source));
    }

    return this.#memoFloat(`${name}ColorAngle`, range, 0);
  }

  colorOrder(name: string): StyleOptionsColorOrderValue {
    // Deliberately not memoized: unlike colorFill this is no PRNG pick, so it
    // stays out of the {@link resolved} snapshot.
    const order = this.#options.colorOrder(name);
    const source = this.#style.colors().get(name)?.derivedFrom();

    if (order === undefined && source !== undefined) {
      return this.colorOrder(source);
    }

    return order ?? COLOR_ORDER_RANDOM;
  }

  /**
   * Picks the rotate/translateX/translateY/scale values for a single
   * component. Memoized per `name`, so the four values land in
   * {@link resolved} as `${name}Rotate` / `${name}TranslateX` /
   * `${name}TranslateY` / `${name}Scale` for downstream introspection.
   */
  componentTransform(name: string): {
    rotate: number;
    translateX: number;
    translateY: number;
    scale: number;
  } {
    const component = this.#style.components().get(name);

    return {
      rotate: this.#memoFloat(`${name}Rotate`, component?.rotate(), 0),
      translateX: this.#memoFloat(
        `${name}TranslateX`,
        component?.translate().x(),
        0,
      ),
      translateY: this.#memoFloat(
        `${name}TranslateY`,
        component?.translate().y(),
        0,
      ),
      scale: this.#memoFloat(`${name}Scale`, component?.scale(), 1),
    };
  }

  /**
   * Returns an informational snapshot of every value the resolver picked.
   * Includes top-level options (scale/rotate/translate/…), per-component
   * variants/probabilities/colors, and per-component transform picks. The
   * raw seed is deliberately excluded.
   *
   * The snapshot is NOT a round-trip-able options object — extra keys like
   * `${name}Rotate` are not part of {@link StyleOptions} and feeding the
   * snapshot back into a new {@link Avatar} is not supported. Callers that
   * need to reproduce an avatar should pass the original `seed` and
   * user-supplied options.
   *
   * The returned object aliases the internal cache; callers that need
   * isolation (e.g. {@link Avatar.toJSON}) clone it themselves.
   */
  resolved(): StyleOptions<D> {
    return this.#result as StyleOptions<D>;
  }

  /**
   * Returns the visibility probability (0–100) for the given component.
   * Aliases read the source component's user-set probability so a single
   * `<source>Probability` option propagates to every alias of the source.
   */
  #probability(component: Component): number {
    const raw = this.#options.componentProbability(component.sourceName());

    return raw ?? component.probability();
  }

  /**
   * Whether a variant picked for another component hides this one. It wins
   * over the `${name}Probability` and `${name}Variant` options. The PRNG draws
   * by key, so resolving the hiding component early changes none of its
   * picks, and a hidden component draws nothing.
   *
   * The validator rules out chains, so for a valid style this looks one step
   * ahead. The lite entry trusts its input: a component met again on the way
   * counts as not hidden, so a cycle ends instead of recursing.
   */
  #isHidden(name: string): boolean {
    if (this.#hideResolving.includes(name)) {
      return false;
    }

    this.#hideResolving.push(name);

    try {
      for (const { component, variants } of this.#style.hidersOf(name)) {
        const variant = this.variant(component);

        if (variant !== undefined && variants.has(variant)) {
          return true;
        }
      }

      return false;
    } finally {
      this.#hideResolving.pop();
    }
  }

  #isVisible(name: string, component: Component): boolean {
    return this.#prng.bool(`${name}Probability`, this.#probability(component));
  }

  /**
   * Builds the name → weight map the PRNG draws a variant from. The
   * per-component `${name}Variant` option is more specific than the global
   * `tags` filter, so it takes precedence: when set, it fully governs the
   * component's pool (its named variants, weighted by the option) and the tags
   * filter is ignored for that component. The tags filter applies only where
   * the user gave no explicit `${name}Variant` (see {@link #tagFilteredNames}),
   * and falls back to every variant when neither is set.
   *
   * Names the style does not define are dropped, and an empty `${name}Variant`
   * (or an empty tag result) yields no variant. The weight read only ever
   * touches the option's own keys, never Object.prototype.
   */
  #variantWeights(component: Component): Record<string, number> {
    const variants = component.variants();
    const named = this.#options.componentVariant(component.sourceName());
    const weights: Record<string, number> = {};

    const names = named
      ? Object.keys(named)
      : this.#options.tags().length > 0
        ? this.#tagFilteredNames(variants)
        : variants.keys();

    for (const name of names) {
      const variant = variants.get(name);

      if (variant !== undefined) {
        weights[name] = named ? named[name] : variant.weight();
      }
    }

    return weights;
  }

  /**
   * Classifies the parsed {@link Options.tags} tokens into the allow groups,
   * bare requirements and disallows the filter is composed from. The result
   * depends only on the options, never on a component, so it is computed once
   * per avatar rather than rebuilt for each of a style's components.
   */
  #tagFilter(): TagFilter {
    if (this.#tagFilterCache) {
      return this.#tagFilterCache;
    }

    const allows = new Map<string, string[]>();
    const bares = new Set<string>();
    const disallows: { category: string; value?: string }[] = [];
    const bareDisallows = new Set<string>();

    for (const { category, value, negated } of this.#options.tags()) {
      if (negated) {
        disallows.push({ category, value });

        if (value === undefined) {
          bareDisallows.add(category);
        }
      } else if (value !== undefined) {
        const values = allows.get(category) ?? [];

        values.push(value);
        allows.set(category, values);
      } else {
        bares.add(category);
      }
    }

    this.#tagFilterCache = {
      // Materialize the allow groups once, not on every variant.
      allowGroups: [...allows],
      bares,
      disallows,
      bareDisallows,
    };

    return this.#tagFilterCache;
  }

  /**
   * Narrows a component's variants to the names satisfying the global `tags`
   * filter, applying the parsed {@link Options.tags} tokens in one pass over
   * the pool:
   *
   * - A positive `cat:value` token is an axis-scoped allow. Within each
   *   category some allow mentions, a variant is kept only if it carries no
   *   tag in that category (untouched) or matches one of the allowed values
   *   (OR within the category). Distinct allowed categories combine with AND,
   *   and a category no allow mentions is left unconstrained.
   * - A bare positive `cat` token requires the category: it drops variants
   *   that carry no tag in `cat`. It only binds where the category is in use —
   *   a component with no `cat` tag on any variant is left untouched, so
   *   `animation` turns on a style's opt-in animation without erasing the
   *   components that know nothing about it.
   * - A negative `!cat`/`!cat:value` token disallows, dropping every variant
   *   carrying any tag in `cat` (bare) or the exact `cat:value` tag. Disallows
   *   are checked alongside allows but always win.
   *
   * Returns the surviving variant names in definition order.
   */
  #tagFilteredNames(variants: ReadonlyMap<string, ComponentVariant>): string[] {
    const { allowGroups, bares, disallows, bareDisallows } = this.#tagFilter();

    // A bare token only binds where its category is in use, so this narrowing
    // — unlike the classification above — is genuinely per-component.
    const required = [...bares].filter((category) => {
      if (bareDisallows.has(category)) {
        return false;
      }

      for (const variant of variants.values()) {
        if (variant.hasTag(category)) {
          return true;
        }
      }

      return false;
    });

    const names: string[] = [];

    for (const [name, variant] of variants) {
      const allowed =
        allowGroups.every(
          ([category, values]) =>
            !variant.hasTag(category) ||
            values.some((value) => variant.hasTag(category, value)),
        ) && required.every((category) => variant.hasTag(category));
      const disallowed = disallows.some(({ category, value }) =>
        variant.hasTag(category, value),
      );

      if (allowed && !disallowed) {
        names.push(name);
      }
    }

    return names;
  }

  /**
   * Resolves a named color to its final stop list, applying contrast sorting
   * and the `notEqualTo` and `minContrast` filters from the style definition.
   * Detects circular references between colors and throws
   * {@link CircularColorReferenceError}.
   *
   * A user-set `${name}ColorOrder: 'fixed'` pins the candidates to their
   * given order, whether they come from the option or from the style's
   * palette: the shuffle and the contrast sort are skipped (the `notEqualTo`
   * and `minContrast` filters still apply), and the gradient stop count
   * defaults to the number of candidates instead of 2.
   *
   * A derived color takes whatever the user did not set for it from its
   * source: the colors, which are calculated then, but also the fill, the
   * number of stops, the angle and the order. Colors of its own turn it into
   * an ordinary color without constraints.
   */
  #resolveColor(name: string): readonly string[] {
    const userColors = this.#options.color(name);
    const styleColor = this.#style.colors().get(name);
    const source = userColors ?? styleColor?.values() ?? [];

    let candidates = source.map((c) => Color.toHex(c));
    const fixed = this.colorOrder(name) === COLOR_ORDER_FIXED;
    const fill = this.colorFill(name);
    const stops =
      fill === 'solid'
        ? 1
        : this.#colorFillStops(name, fixed ? candidates.length : 2);

    if (!styleColor) {
      return this.#order(name, candidates, fixed).slice(0, stops);
    }

    // Detect circular references (e.g. a.contrastTo = b, b.contrastTo = a)
    if (this.#colorResolving.includes(name)) {
      throw new CircularColorReferenceError(this.#colorResolving.concat(name));
    }

    this.#colorResolving.push(name);
    const derivedFrom = styleColor.derivedFrom();
    const contrastTo = styleColor.contrastTo();
    const notEqualTo = styleColor.notEqualTo();

    try {
      if (derivedFrom !== undefined && userColors === undefined) {
        return this.#deriveColors(name, styleColor, derivedFrom);
      }

      if (contrastTo && !fixed) {
        const refColor = this.color(contrastTo)[0];

        if (refColor) {
          candidates = Color.sortByContrast(candidates, refColor);
        }
      }

      if (notEqualTo.length > 0) {
        const excluded: string[] = [];

        for (const ref of notEqualTo) {
          for (const color of this.color(ref)) {
            excluded.push(color);
          }
        }

        candidates = Color.filterNotEqualTo(candidates, excluded);
      }

      // Skip shuffle when sorted by contrast to preserve the ordering
      const ordered = contrastTo
        ? candidates
        : this.#order(name, candidates, fixed);

      // Filtered after the shuffle, so that a color only changes where it
      // broke the rule: a shorter list would be shuffled differently.
      return Color.filterMinContrast(
        ordered,
        this.#minContrastReferences(styleColor.minContrast()),
      ).slice(0, stops);
    } finally {
      this.#colorResolving.pop();
    }
  }

  /**
   * Calculates the stops of a derived color, one for every stop of its source
   * and in the same order. Draws nothing from the PRNG for the colors, so a
   * derived color never changes another pick. A fill or a stop count set for
   * the derived color itself can only take stops away.
   */
  #deriveColors(
    name: string,
    styleColor: StyleColor,
    derivedFrom: string,
  ): readonly string[] {
    const source = this.color(derivedFrom);
    const toward = styleColor.toward();
    // Without a color to move to, `derive` falls back to white.
    const target = toward === undefined ? undefined : this.color(toward)[0];
    const colors = source.map((color) =>
      Color.derive(color, styleColor.lightness(), styleColor.chroma(), target),
    );

    if (this.colorFill(name) === 'solid') {
      return colors.slice(0, 1);
    }

    const range = this.#options.colorFillStops(name);

    return range
      ? colors.slice(0, this.#prng.integer(`${name}ColorFillStops`, range))
      : colors;
  }

  /**
   * Resolves the colors a `minContrast` object refers to and pairs every stop
   * with the minimum of its group. The names are resolved in sorted order, so
   * the order of the keys never decides which circular reference is reported.
   */
  #minContrastReferences(
    minContrast: Readonly<Record<string, number>>,
  ): { color: string; ratio: number }[] {
    return Object.keys(minContrast)
      .sort()
      .flatMap((ref) =>
        this.color(ref).map((color) => ({ color, ratio: minContrast[ref] })),
      );
  }

  /**
   * Applies `${name}ColorOrder` to the candidate list. `random` shuffles via
   * the PRNG, `fixed` keeps the candidates as given, duplicates included.
   */
  #order(name: string, candidates: string[], fixed: boolean): string[] {
    return fixed ? candidates : this.#prng.shuffle(`${name}Color`, candidates);
  }

  #colorFillStops(name: string, fallback: number): number {
    const range = this.#options.colorFillStops(name);
    const source = this.#style.colors().get(name)?.derivedFrom();

    if (!range && source !== undefined) {
      return this.#colorFillStops(source, fallback);
    }

    return range
      ? this.#prng.integer(`${name}ColorFillStops`, range)
      : fallback;
  }

  #memoFloat(key: string, range: Range | undefined, fallback: number): number {
    return this.#memo(key, () =>
      range ? this.#prng.float(key, range) : fallback,
    );
  }

  #memo<T>(key: string, compute: () => T): T {
    if (key in this.#result) {
      return this.#result[key] as T;
    }

    const value = compute();

    this.#result[key] = value;

    return value;
  }
}

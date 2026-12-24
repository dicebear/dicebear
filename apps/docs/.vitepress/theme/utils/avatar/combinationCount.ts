import type { StyleDefinition } from '@dicebear/core';
import type { AvatarUniqueCount } from '@theme/types';
import { normalizeHex } from './colors.ts';
import { deriveColor } from './deriveColor.ts';

// Locally-mirrored granular pieces of @dicebear/core's `StyleDefinition` —
// the core only re-exports the root type, but we need to address the nested
// pieces directly.
type Components = NonNullable<StyleDefinition['components']>;
export type Component = Components[string];
export type ComponentBase = Extract<Component, { variants: unknown }>;
export type ComponentAlias = Extract<Component, { extends: string }>;
export type Variant = ComponentBase['variants'][string];
type Range = NonNullable<ComponentBase['rotate']>;
export type ColorGroup = NonNullable<StyleDefinition['colors']>[string];

export function isAlias(
  component: Component | undefined,
): component is ComponentAlias {
  return (
    component !== undefined &&
    'extends' in component &&
    typeof component.extends === 'string'
  );
}

function isComponentRef(
  node: unknown,
): node is { type: 'component'; name: string } {
  return (
    typeof node === 'object' &&
    node !== null &&
    (node as { type?: unknown }).type === 'component' &&
    typeof (node as { name?: unknown }).name === 'string'
  );
}

function isColorRef(node: unknown): node is { type: 'color'; name: string } {
  return (
    typeof node === 'object' &&
    node !== null &&
    (node as { type?: unknown }).type === 'color' &&
    typeof (node as { name?: unknown }).name === 'string'
  );
}

function isVariableRef(
  node: unknown,
): node is { type: 'variable'; name: string } {
  return (
    typeof node === 'object' &&
    node !== null &&
    (node as { type?: unknown }).type === 'variable' &&
    typeof (node as { name?: unknown }).name === 'string'
  );
}

type InitialsUsage = { initial: boolean; initials: boolean };

/** What the elements of a canvas or a variant refer to. */
type ElementScan = {
  components: ReadonlySet<string>;
  colors: ReadonlySet<string>;
  variables: ReadonlySet<string>;
};

// A count asks for the references of the same elements many times, and
// `narrowDefinition` hands the elements of the definition on untouched, so one
// walk per element tree lasts for every count of a style.
const scans = new WeakMap<object, ElementScan>();

function scanElements(elements: unknown): ElementScan {
  const known =
    typeof elements === 'object' && elements !== null
      ? scans.get(elements)
      : undefined;

  if (known) {
    return known;
  }

  const components = new Set<string>();
  const colors = new Set<string>();
  const variables = new Set<string>();

  const walk = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) {
      return;
    }

    if (Array.isArray(node)) {
      node.forEach(walk);

      return;
    }

    if (isComponentRef(node)) {
      components.add(node.name);
    } else if (isColorRef(node)) {
      colors.add(node.name);
    } else if (isVariableRef(node)) {
      variables.add(node.name);
    }

    Object.values(node).forEach(walk);
  };

  walk(elements);

  const scan = { components, colors, variables };

  if (typeof elements === 'object' && elements !== null) {
    scans.set(elements, scan);
  }

  return scan;
}

export function resolveBase(
  definition: StyleDefinition,
  componentName: string,
): { name: string; component: ComponentBase } | undefined {
  const seen = new Set<string>();
  let current = componentName;

  while (!seen.has(current)) {
    seen.add(current);

    const component = definition.components?.[current];

    if (component === undefined) {
      return undefined;
    }

    if (isAlias(component)) {
      current = component.extends;

      continue;
    }

    return { name: current, component };
  }

  return undefined;
}

// Mirrors Prng.weightedPick fallback (src/js/core/src/Prng.ts:56-60):
// when every variant has weight 0 the renderer falls back to an unweighted
// pick across all variants, so weight-0 variants only become unreachable
// when at least one positively-weighted sibling exists.
function effectiveVariants(base: ComponentBase): Variant[] {
  const variants = Object.values(base.variants ?? {});
  const allZero =
    variants.length > 0 && variants.every((v) => (v.weight ?? 1) === 0);

  return allZero ? variants : variants.filter((v) => (v.weight ?? 1) > 0);
}

// Perceptual grain for continuous transform ranges. Prng.float rounds to
// four decimals (src/js/core/src/Prng.ts:89-98), but nobody can tell a
// rotation of 12.3456° from 12.3457°, so counting at that resolution would
// inflate the number by orders of magnitude. Continuous ranges are counted
// in whole degrees, whole percent of the component's size, and hundredths
// of the scale factor instead. A definition's own `step` wins when it is
// coarser. Keep in sync with the "Per-component transforms" paragraph on
// pages/understand/how-many-unique-avatars/index.md.
const TRANSFORM_GRAIN = {
  rotate: 1,
  scale: 0.01,
  translate: 1,
} as const;

// Guards against floating point noise in the division below, so a range
// whose width is an exact multiple of the grain still counts both ends.
const GRAIN_EPSILON = 1e-9;

// Counts the visibly distinct outputs of one transform range: a range
// yields floor((max - min) / grain) + 1 buckets, where grain is the larger
// of the definition's `step` and the perceptual grain; `min === max`
// yields 1.
function rangeSlots(range: Range | undefined, grain: number): bigint {
  if (!range) {
    return 1n;
  }

  const min = Math.min(range.min, range.max);
  const max = Math.max(range.min, range.max);

  if (min === max) {
    return 1n;
  }

  const step = Math.max(range.step ?? 0, grain);

  return BigInt(Math.floor((max - min) / step + GRAIN_EPSILON) + 1);
}

function transformMultiplier(base: ComponentBase): bigint {
  return (
    rangeSlots(base.rotate, TRANSFORM_GRAIN.rotate) *
    rangeSlots(base.scale, TRANSFORM_GRAIN.scale) *
    rangeSlots(base.translate?.x, TRANSFORM_GRAIN.translate) *
    rangeSlots(base.translate?.y, TRANSFORM_GRAIN.translate)
  );
}

// A bitmask over the definition's color groups, one bit per group in
// declaration order. Bigint so that the count never depends on how many
// groups a style declares.
type GroupMask = bigint;

// Distinct renderings keyed by the set of color groups they actually
// reference. Splitting the count by mask lets the color palettes be counted
// only where a color is visible: a hat color on an avatar without a hat
// changes nothing on screen.
type Outcomes = Map<GroupMask, bigint>;

function addOutcome(target: Outcomes, mask: GroupMask, count: bigint): void {
  target.set(mask, (target.get(mask) ?? 0n) + count);
}

class GroupIndex {
  readonly #bits = new Map<string, GroupMask>();
  // The bit of a group together with the bits of the groups it is calculated
  // from. A derived color shows what they picked, on an avatar that does not
  // draw them too.
  readonly #shown = new Map<string, GroupMask>();

  // The renderer paints a `background` group behind every avatar without
  // any element referencing it (Renderer.ts, `#renderBackground`), so it
  // counts as visible whenever the definition declares it.
  readonly always: GroupMask;

  constructor(definition: StyleDefinition) {
    const entries = Object.entries(definition.colors ?? {});

    entries.forEach(([name], i) => {
      this.#bits.set(name, 1n << BigInt(i));
    });

    for (const [name, group] of entries) {
      let mask = this.bitOf(name);

      if (group.derivedFrom !== undefined) {
        mask |= this.bitOf(group.derivedFrom);
        mask |= group.toward === undefined ? 0n : this.bitOf(group.toward);
      }

      this.#shown.set(name, mask);
    }

    this.always = this.#shown.get('background') ?? 0n;
  }

  maskOf(node: unknown): GroupMask {
    let mask = this.always;

    for (const name of scanElements(node).colors) {
      mask |= this.#shown.get(name) ?? 0n;
    }

    return mask;
  }

  bitOf(name: string): GroupMask {
    return this.#bits.get(name) ?? 0n;
  }
}

// A bitmask over the components a style can draw, one bit per component.
type ComponentMask = bigint;

/**
 * The names a `hides` entry reaches: the component itself and, for a base
 * component, its aliases. Mirrors `Style.hidersOf` in the core.
 */
function hideReach(definition: StyleDefinition, target: string): string[] {
  const components = definition.components ?? {};

  if (!Object.prototype.hasOwnProperty.call(components, target)) {
    return [];
  }

  if (isAlias(components[target])) {
    return [target];
  }

  return Object.keys(components).filter((name) => {
    const component = components[name];

    return (
      name === target || (isAlias(component) && component.extends === target)
    );
  });
}

/**
 * For every component that can hide others, the names each of its pickable
 * variants hides, in the order of `effectiveVariants`. An alias hides like its
 * source, because it picks from the same variants.
 */
function hidingVariants(definition: StyleDefinition): Map<string, string[][]> {
  const result = new Map<string, string[][]>();

  for (const name of Object.keys(definition.components ?? {})) {
    const base = resolveBase(definition, name);
    const hides = (base ? effectiveVariants(base.component) : []).map(
      (variant) =>
        (variant.hides ?? []).flatMap((target) =>
          hideReach(definition, target),
        ),
    );

    if (hides.some((names) => names.length > 0)) {
      result.set(name, hides);
    }
  }

  return result;
}

/**
 * The components the canvas can reach, each after every component that can
 * draw it. The core rejects a definition whose components draw each other in a
 * circle.
 */
function drawingOrder(definition: StyleDefinition): string[] {
  const order: string[] = [];
  const visited = new Set<string>();

  const visit = (name: string): void => {
    if (visited.has(name)) {
      return;
    }

    visited.add(name);

    const base = resolveBase(definition, name);

    for (const variant of base ? effectiveVariants(base.component) : []) {
      scanElements(variant.elements).components.forEach(visit);
    }

    order.push(name);
  };

  scanElements(definition.canvas?.elements).components.forEach(visit);

  return order.reverse();
}

// What the hiding components may have picked, given what has been drawn: one
// tuple per combination still possible, with one mask per hiding component of
// the components it hides. Picks that hide the same are one entry, since they
// can only be told apart where the component is drawn. Kept sorted, so equal
// sets share a key.
type Picks = readonly (readonly ComponentMask[])[];

const picksKey = (picks: Picks): string =>
  picks.map((tuple) => tuple.join(',')).join(';');

const pickSet = (picks: Iterable<readonly ComponentMask[]>): Picks =>
  [...new Map([...picks].map((tuple) => [tuple.join(','), tuple])).entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, tuple]) => tuple);

const hiddenBy = (tuple: readonly ComponentMask[]): ComponentMask =>
  tuple.reduce((all, mask) => all | mask, 0n);

// Counts per set of components that are still to be drawn, per set of hiding
// picks that still fit, and per color mask.
class DrawingStates {
  readonly #counts = new Map<
    string,
    { open: ComponentMask; picks: Picks; outcomes: Outcomes }
  >();

  add(open: ComponentMask, picks: Picks, mask: GroupMask, count: bigint): void {
    const key = `${open}|${picksKey(picks)}`;
    let entry = this.#counts.get(key);

    if (!entry) {
      entry = { open, picks, outcomes: new Map() };
      this.#counts.set(key, entry);
    }

    addOutcome(entry.outcomes, mask, count);
  }

  *[Symbol.iterator](): Generator<[ComponentMask, Picks, GroupMask, bigint]> {
    for (const { open, picks, outcomes } of this.#counts.values()) {
      for (const [mask, count] of outcomes) {
        yield [open, picks, mask, count];
      }
    }
  }
}

/**
 * Counts the distinct renderings of a definition, grouped by the color groups
 * they reference. Mirrors {@link Resolver.variant},
 * {@link Resolver.componentTransform}, and the probability short-circuit in
 * `Resolver.#isVisible`.
 *
 * The resolver picks the variant and the transform of a component once per
 * avatar, no matter how many other components draw it. Jonna, for example,
 * draws the head again within the hair. So the components are gone through one
 * by one, and all that is kept is how many renderings wait for which components:
 * a component adds its choices where one of the picks so far draws it, and
 * changes nothing anywhere else.
 */
function componentOutcomes(
  definition: StyleDefinition,
  groups: GroupIndex,
): Outcomes {
  const order = drawingOrder(definition);
  const bits = new Map(order.map((name, i) => [name, 1n << BigInt(i)]));
  const bitsOf = (names: Iterable<string>): ComponentMask => {
    let open = 0n;

    for (const name of names) {
      open |= bits.get(name) ?? 0n;
    }

    return open;
  };
  const drawnBy = (elements: unknown): ComponentMask =>
    bitsOf(scanElements(elements).components);

  // The resolver lets a picked variant hide whether its component is drawn or
  // not, and before or after the component it hides. So every hiding
  // component starts with all it can pick, and drawing it narrows that down.
  const hiders = [...hidingVariants(definition)].map(([name, hides]) => {
    const { variants, absent } = componentChoices(
      definition,
      groups,
      name,
      drawnBy,
    );
    const masks = hides.map(bitsOf);

    return {
      name,
      masks,
      choices: [
        ...new Set([
          ...(variants.length > 0 ? masks : []),
          ...(absent ? [0n] : []),
        ]),
      ],
    };
  });
  const hiderIndex = new Map(hiders.map(({ name }, i) => [name, i]));
  const allPicks = pickSet(
    hiders.reduce<ComponentMask[][]>(
      (tuples, { choices }) =>
        tuples.flatMap((tuple) => choices.map((mask) => [...tuple, mask])),
      [[]],
    ),
  );

  const canvas = definition.canvas?.elements;
  let states = new DrawingStates();
  // The components already gone through. Their bits are dropped from the picks.
  let finished = 0n;

  states.add(drawnBy(canvas), allPicks, groups.maskOf(canvas), 1n);

  for (const name of order) {
    const bit = bits.get(name) ?? 0n;
    const { variants, absent } = componentChoices(
      definition,
      groups,
      name,
      drawnBy,
    );
    const own = hiderIndex.get(name);
    const next = new DrawingStates();
    // A hiding component that is done, or is never drawn, has nothing left to
    // compare its picks with, so what it hides among the components gone
    // through no longer tells picks apart. A hiding component still to come
    // keeps them: its variant must fit what it hid.
    const gone = finished | bit;
    const settled = hiders.map(
      (hider, i) =>
        i === own ||
        !bits.has(hider.name) ||
        (bits.get(hider.name)! & finished) !== 0n,
    );
    const done = (picks: Picks): Picks =>
      pickSet(
        picks.map((tuple) =>
          tuple.map((mask, i) => (settled[i] ? mask & ~gone : mask)),
        ),
      );

    for (const [open, picks, mask, count] of states) {
      if ((open & bit) === 0n) {
        next.add(open, done(picks), mask, count);

        continue;
      }

      const others = open & ~bit;
      const shown = picks.filter((tuple) => (hiddenBy(tuple) & bit) === 0n);

      variants.forEach(({ drawn, colors, count: choices }, i) => {
        const fitting =
          own === undefined
            ? shown
            : shown.filter((tuple) => tuple[own] === hiders[own].masks[i]);

        if (fitting.length > 0) {
          next.add(
            others | drawn,
            done(fitting),
            mask | colors,
            count * choices,
          );
        }
      });

      // Not drawn: hidden by another pick, or left out on its own. A hiding
      // component that is left out hides nothing.
      const missing = picks.filter(
        (tuple) =>
          (hiddenBy(tuple) & bit) !== 0n ||
          (absent && (own === undefined || tuple[own] === 0n)),
      );

      if (missing.length > 0) {
        next.add(others, done(missing), mask, count);
      }
    }

    states = next;
    finished |= bit;
  }

  const total: Outcomes = new Map();

  for (const [, , mask, count] of states) {
    addOutcome(total, mask, count);
  }

  return total;
}

/**
 * What a component adds to the avatars that draw it: one entry per pickable
 * variant, in the order of `effectiveVariants`, and whether it can be left
 * out on its own.
 */
function componentChoices(
  definition: StyleDefinition,
  groups: GroupIndex,
  name: string,
  drawnBy: (elements: unknown) => ComponentMask,
): {
  variants: { drawn: ComponentMask; colors: GroupMask; count: bigint }[];
  absent: boolean;
} {
  const component = resolveBase(definition, name)?.component;
  const variants = component ? effectiveVariants(component) : [];
  const probability = component?.probability ?? 100;
  const transforms = component ? transformMultiplier(component) : 1n;

  return {
    variants:
      component && probability > 0
        ? variants.map(({ elements }) => ({
            drawn: drawnBy(elements),
            colors: groups.maskOf(elements),
            count: transforms,
          }))
        : [],
    absent: probability < 100 || variants.length === 0 || !component,
  };
}

function linearizeChannel(channel: number): number {
  const s = channel / 255;

  if (s <= 0.04045) {
    return s / 12.92;
  }

  return ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 0xff;
  const g = (value >> 8) & 0xff;
  const b = value & 0xff;

  return (
    0.2126 * linearizeChannel(r) +
    0.7152 * linearizeChannel(g) +
    0.0722 * linearizeChannel(b)
  );
}

type Swatch = { hex: string; luminance: number };

function toSwatch(value: string): Swatch {
  const hex = normalizeHex(value);

  return { hex, luminance: luminance(hex) };
}

function contrastRatio(a: Swatch, b: Swatch): number {
  return (
    (Math.max(a.luminance, b.luminance) + 0.05) /
    (Math.min(a.luminance, b.luminance) + 0.05)
  );
}

// Mirrors Color.filterMinContrast in the core: the candidates that reach every
// minimum, or the ones that come closest when none does.
function filterMinContrast(
  candidates: Swatch[],
  references: readonly { swatch: Swatch; ratio: number }[],
): Swatch[] {
  const scores = candidates.map((color) =>
    Math.min(
      ...references.map((ref) => contrastRatio(color, ref.swatch) / ref.ratio),
    ),
  );
  const passing = candidates.filter((_, i) => scores[i] >= 1);

  if (passing.length > 0) {
    return passing;
  }

  const best = Math.max(...scores);

  return candidates.filter((_, i) => scores[i] === best);
}

// A color group with everything that decides about its pick, the other groups
// given as positions in the list of groups.
type Palette = {
  bit: GroupMask;
  swatches: Swatch[];
  contrastTo: number | undefined;
  notEqualTo: number[];
  minContrast: { group: number; ratio: number }[];
  /** The groups a derived color is calculated from. */
  derived: { source: number; toward: number | undefined } | undefined;
  /** The groups the pick depends on, each once. */
  references: number[];
  /** The positions left to pick from, by what the references picked. */
  candidates: Map<number, readonly number[]>;
};

const HIDDEN = -1;

function nextRadix(key: number, size: number): number {
  const next = key * size;

  if (!Number.isSafeInteger(next)) {
    throw new RangeError('The color groups have too many combinations.');
  }

  return next;
}

/**
 * Counts the color tuples a set of visible groups can produce.
 *
 * Goes through the groups one by one and only keeps what later groups still
 * ask for: the number of tuples per pick of those groups. A group nobody
 * asks for just multiplies, and groups that constrain each other cost the
 * combinations of the few that are open at the same time instead of the
 * product of all palettes. What a group can pick, given the picks it depends
 * on, is worked out once and shared by all sets of visible groups.
 */
class ColorCounter {
  readonly #palettes: Palette[];

  constructor(definition: StyleDefinition, groups: GroupIndex) {
    const entries = Object.entries(definition.colors ?? {});
    const positions = new Map(entries.map(([name], i) => [name, i]));
    const position = (name: string | undefined) =>
      name === undefined ? undefined : positions.get(name);

    const paletteSwatches = (index: number | undefined): Swatch[] =>
      index === undefined ? [] : (entries[index][1].values ?? []).map(toSwatch);

    this.#palettes = entries.map(([name, group]) => {
      if (group.derivedFrom !== undefined) {
        const source = position(group.derivedFrom);
        const toward = position(group.toward);

        // The core refuses a definition with an unknown source.
        if (source === undefined) {
          throw new RangeError(`The color ${name} has no source.`);
        }

        // One color for every pair of picks, the source counting first.
        const targets = paletteSwatches(toward);
        const swatches = paletteSwatches(source).flatMap(({ hex }) =>
          (targets.length > 0 ? targets : [undefined]).map((target) =>
            toSwatch(
              deriveColor(hex, group.lightness, group.chroma, target?.hex),
            ),
          ),
        );

        return {
          bit: groups.bitOf(name),
          swatches,
          contrastTo: undefined,
          notEqualTo: [],
          minContrast: [],
          derived: { source, toward },
          references: [
            ...new Set(toward === undefined ? [source] : [source, toward]),
          ],
          candidates: new Map<number, readonly number[]>(),
        };
      }

      const contrastTo = position(group.contrastTo);
      const notEqualTo = (group.notEqualTo ?? [])
        .map(position)
        .filter((i) => i !== undefined);
      const minContrast = Object.entries(group.minContrast ?? {}).flatMap(
        ([ref, ratio]) => {
          const i = position(ref);

          return i === undefined ? [] : [{ group: i, ratio }];
        },
      );

      return {
        bit: groups.bitOf(name),
        swatches: (group.values ?? []).map(toSwatch),
        contrastTo,
        notEqualTo,
        minContrast,
        derived: undefined,
        references: [
          ...new Set([
            ...(contrastTo === undefined ? [] : [contrastTo]),
            ...notEqualTo,
            ...minContrast.map((minimum) => minimum.group),
          ]),
        ],
        candidates: new Map<number, readonly number[]>(),
      };
    });
  }

  /**
   * The distinct color tuples over the groups in `mask`. Groups outside the
   * mask are dropped along with the constraints that point at them: a
   * `notEqualTo` against a color nobody sees excludes no visible outcome
   * (every hidden palette with two or more colors lets the visible group
   * reach its whole palette), and a `contrastTo` against a hidden color is
   * counted as a free pick over its palette, which can overcount by that
   * palette's size (2 in every shipped style, and never reached). A
   * `minContrast` against a hidden color is counted as a free pick too. That
   * overcounts where a value has too little contrast to the whole hidden
   * palette.
   */
  count(mask: GroupMask): bigint {
    const order = this.#order(mask);

    if (!order) {
      return 1n;
    }

    // The last group of the order that asks for the pick of a group.
    const lastUse = new Map<number, number>();

    order.forEach((group, step) => {
      for (const ref of this.#palettes[group].references) {
        lastUse.set(ref, step);
      }
    });

    const picks = new Array<number>(this.#palettes.length).fill(HIDDEN);
    let open: number[] = [];
    let tuples = new Map<number, bigint>([[0, 1n]]);

    order.forEach((group, step) => {
      const { swatches } = this.#palettes[group];

      if (swatches.length === 0) {
        return;
      }

      const stillAsked = (g: number) => (lastUse.get(g) ?? -1) > step;
      const kept = open.filter(stillAsked);
      const asked = stillAsked(group);
      const next = new Map<number, bigint>();

      for (const [key, count] of tuples) {
        this.#readPicks(key, open, picks);

        const candidates = this.#candidates(group, picks);
        const base = this.#writePicks(kept, picks);

        if (!asked) {
          next.set(
            base,
            (next.get(base) ?? 0n) + count * BigInt(candidates.length),
          );

          continue;
        }

        const shifted = nextRadix(base, swatches.length);

        for (const pick of candidates) {
          const target = shifted + pick;

          next.set(target, (next.get(target) ?? 0n) + count);
        }
      }

      for (const g of open) {
        picks[g] = HIDDEN;
      }

      open = asked ? [...kept, group] : kept;
      tuples = next;
    });

    let total = 0n;

    for (const count of tuples.values()) {
      total += count;
    }

    return total;
  }

  #writePicks(open: readonly number[], picks: readonly number[]): number {
    let key = 0;

    for (const group of open) {
      key =
        nextRadix(key, this.#palettes[group].swatches.length) + picks[group];
    }

    return key;
  }

  #readPicks(key: number, open: readonly number[], picks: number[]): void {
    for (let i = open.length - 1; i >= 0; i--) {
      const size = this.#palettes[open[i]].swatches.length;

      picks[open[i]] = key % size;
      key = Math.floor(key / size);
    }
  }

  // The rules apply in the order of Resolver.#resolveColor. A derived color
  // leaves nothing to pick: the picks it is calculated from decide.
  #candidates(group: number, picks: readonly number[]): readonly number[] {
    const palette = this.#palettes[group];

    if (palette.derived) {
      const { source, toward } = palette.derived;
      const targets =
        toward === undefined ? 1 : this.#palettes[toward].swatches.length;

      return [
        toward === undefined
          ? picks[source]
          : picks[source] * targets + picks[toward],
      ];
    }

    let key = 0;

    for (const ref of palette.references) {
      key =
        nextRadix(key, this.#palettes[ref].swatches.length + 1) +
        picks[ref] +
        1;
    }

    const known = palette.candidates.get(key);

    if (known) {
      return known;
    }

    const picked = (ref: number): Swatch | undefined =>
      this.#palettes[ref].swatches[picks[ref]];
    const contrastRef =
      palette.contrastTo === undefined ? undefined : picked(palette.contrastTo);
    let candidates = contrastRef
      ? palette.swatches.toSorted(
          (a, b) =>
            contrastRatio(b, contrastRef) - contrastRatio(a, contrastRef),
        )
      : palette.swatches;

    const excluded = new Set(palette.notEqualTo.map((ref) => picked(ref)?.hex));
    const different = candidates.filter(({ hex }) => !excluded.has(hex));

    if (different.length > 0) {
      candidates = different;
    }

    const minimums = palette.minContrast.flatMap(({ group: ref, ratio }) => {
      const swatch = picked(ref);

      return swatch ? [{ swatch, ratio }] : [];
    });

    if (minimums.length > 0) {
      candidates = filterMinContrast(candidates, minimums);
    }

    if (contrastRef) {
      candidates = candidates.slice(0, 1);
    }

    const positions = candidates.map((swatch) =>
      palette.swatches.indexOf(swatch),
    );

    palette.candidates.set(key, positions);

    return positions;
  }

  /**
   * The visible groups, each after the groups it depends on, or `undefined`
   * when they depend on each other in a circle. Among the groups that could
   * come next, the one that leaves the fewest combinations open goes first.
   */
  #order(mask: GroupMask): number[] | undefined {
    const visible = this.#palettes.flatMap(({ bit }, group) =>
      (bit & mask) === 0n ? [] : [group],
    );
    const pending = new Map(
      visible.map((group) => [
        group,
        this.#palettes[group].references.filter((ref) => visible.includes(ref)),
      ]),
    );
    const order: number[] = [];

    const openAfter = (group: number): number => {
      const asked = new Set(
        [...pending].flatMap(([g, refs]) => (g === group ? [] : refs)),
      );

      return [...order, group]
        .filter((g) => asked.has(g))
        .reduce((n, g) => n * this.#palettes[g].swatches.length, 1);
    };

    while (pending.size > 0) {
      const ready = [...pending.keys()].filter((group) =>
        pending.get(group)!.every((ref) => !pending.has(ref)),
      );

      if (ready.length === 0) {
        return undefined;
      }

      let best = ready[0];
      let fewest = openAfter(best);

      for (const group of ready.slice(1)) {
        const open = openAfter(group);

        if (open < fewest) {
          best = group;
          fewest = open;
        }
      }

      order.push(best);
      pending.delete(best);
    }

    return order;
  }
}

function initialsUsage(definition: StyleDefinition): InitialsUsage {
  const usage: InitialsUsage = { initial: false, initials: false };
  const collect = (elements: unknown): void => {
    const { variables } = scanElements(elements);

    usage.initial ||= variables.has('initial');
    usage.initials ||= variables.has('initials');
  };

  collect(definition.canvas?.elements);

  for (const component of Object.values(definition.components ?? {})) {
    if (isAlias(component)) {
      continue;
    }

    for (const variant of Object.values(component.variants ?? {})) {
      collect(variant.elements);
    }
  }

  return usage;
}

// Counts distinct uppercased characters reachable through `\p{L}` — the
// character class Initials.fromSeed (src/js/core/src/Utils/Initials.ts:21)
// uses to match base letters. Reflects the host runtime's Unicode tables (~140k
// codepoints, ~200 ms), so it only runs for a style that draws letters, once.
let letterCardinality: number | undefined;

function countLetters(): number {
  const upper = new Set<string>();
  const letter = /\p{L}/u;

  for (let cp = 0; cp <= 0x10ffff; cp++) {
    const c = String.fromCodePoint(cp);

    if (letter.test(c)) {
      upper.add(c.toUpperCase());
    }
  }

  return upper.size;
}

// Distinct text outcomes the renderer can emit when a definition references
// the `initial` and/or `initials` variables. `initials` returns 0, 1, or 2
// uppercased letters (Initials.fromSeed); `initial` is its first UTF-16 unit
// (Renderer.ts:519-522), so it adds no extra distinct outputs when the
// definition also uses `initials`. Combining marks (`\p{M}*`) are ignored —
// they extend the symbol space without changing the leading-letter cardinality
// the seed actually drives.
function initialsTextCardinality(usage: InitialsUsage): bigint {
  if (!usage.initial && !usage.initials) {
    return 1n;
  }

  letterCardinality ??= countLetters();

  const n = BigInt(letterCardinality);

  if (usage.initials) {
    return n * n + n + 1n;
  }

  return n + 1n;
}

// Below this many digits the number is shown as comma-grouped digits;
// above it we switch to scientific notation with 3 significant figures,
// since 30+ digit groupings are unreadable in the docs table.
const SCIENTIFIC_THRESHOLD_DIGITS = 16;

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};

function toSuperscript(n: number): string {
  return String(n)
    .split('')
    .map((c) => SUPERSCRIPT_DIGITS[c] ?? c)
    .join('');
}

function formatCount(count: bigint): string {
  const digits = count.toString().length;

  if (digits <= SCIENTIFIC_THRESHOLD_DIGITS) {
    return count.toLocaleString('en-US');
  }

  // Round to 3 significant figures using BigInt arithmetic so we never lose
  // precision converting through Number.
  const exp = digits - 1;
  const divisor = 10n ** BigInt(exp - 2);
  let rounded = (count + divisor / 2n) / divisor;
  let realExp = exp;

  if (rounded.toString().length === 4) {
    // Rounding overflowed (e.g. 9.99 → 10.00); shift the exponent.
    rounded = rounded / 10n;
    realExp = exp + 1;
  }

  const mantissaDigits = rounded.toString();
  const mantissa = `${mantissaDigits[0]}.${mantissaDigits.slice(1)}`;

  return `≈ ${mantissa} × 10${toSuperscript(realExp)}`;
}

// BigInts aren't JSON-serializable, so we ship a `Math.log10`-style magnitude
// alongside the display string. Doubles handle exponents up to ~308, well
// above any count we produce. Leading-digit precision is bounded by the 15
// digits taken into `head` — plenty for sort comparisons.
function bigintLog10(n: bigint): number {
  const s = n.toString();

  if (s.length === 0 || s === '0') {
    return 0;
  }

  const headLength = Math.min(s.length, 15);
  const head = Number(s.slice(0, headLength));

  return s.length - headLength + Math.log10(head);
}

export function computeCount(definition: StyleDefinition): AvatarUniqueCount {
  const groups = new GroupIndex(definition);
  const colors = new ColorCounter(definition, groups);
  let count = 0n;

  for (const [mask, renderings] of componentOutcomes(definition, groups)) {
    count += renderings * colors.count(mask);
  }

  count *= initialsTextCardinality(initialsUsage(definition));

  return { display: formatCount(count), log10: bigintLog10(count) };
}

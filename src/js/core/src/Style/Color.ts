import type { StyleDefinitionColor } from '../StyleDefinition.js';

/**
 * Read-only view over an entry in a style definition's `colors` block.
 */
export class Color {
  #data: StyleDefinitionColor;

  constructor(data: StyleDefinitionColor) {
    this.#data = data;
  }

  /**
   * Returns the candidate color values, in definition order, or an empty list
   * for a color that is calculated from another one.
   */
  values(): readonly string[] {
    return this.#data.values ?? [];
  }

  /**
   * Returns the colors that the resolver should avoid picking, or an empty
   * list when the field is unset.
   */
  notEqualTo(): readonly string[] {
    return this.#data.notEqualTo ?? [];
  }

  /**
   * Returns the name of another color that this one should contrast against,
   * or `undefined` when no contrast constraint is defined.
   */
  contrastTo(): string | undefined {
    return this.#data.contrastTo;
  }

  /**
   * Returns the minimum contrast ratio this color should keep to other colors,
   * keyed by their names, or an empty object when the field is unset.
   */
  minContrast(): Readonly<Record<string, number>> {
    return this.#data.minContrast ?? {};
  }

  /**
   * Returns the name of the color this one is calculated from, or `undefined`
   * when it has a palette of its own.
   */
  derivedFrom(): string | undefined {
    return this.#data.derivedFrom;
  }

  /**
   * Returns the name of the color whose lightness a derived color moves to, or
   * `undefined` when the target is white or black.
   */
  toward(): string | undefined {
    return this.#data.derivedFrom === undefined ? undefined : this.#data.toward;
  }

  /**
   * Returns how far the lightness of a derived color moves to its target, 0
   * for a color with a palette.
   */
  lightness(): number {
    return this.#data.derivedFrom === undefined ? 0 : this.#data.lightness;
  }

  /**
   * Returns the factor for the chroma of a derived color, 1 when unset.
   */
  chroma(): number {
    return this.#data.derivedFrom === undefined ? 1 : (this.#data.chroma ?? 1);
  }
}

import type {
  StyleDefinition,
  StyleDefinitionAttributes,
  StyleDefinitionComponent,
  StyleDefinitionElement,
} from './StyleDefinition.js';
import { Meta } from './Style/Meta.js';
import { Canvas } from './Style/Canvas.js';
import { Component } from './Style/Component.js';
import { Color } from './Style/Color.js';

export type { StyleDefinition } from './StyleDefinition.js';

/** Key of the type-only member that carries the definition type. */
declare const definitionType: unique symbol;

/**
 * A component that can hide another one, with the names of its variants that
 * do. See {@link Style.hidersOf}.
 */
export type Hider = {
  readonly component: string;
  readonly variants: ReadonlySet<string>;
};

/**
 * Lazily-decomposed wrapper around a style definition. Construction stores a
 * deep clone of the input so that later mutation of the source object cannot
 * leak into the rendered avatar. It validates nothing: the package root runs
 * {@link StyleValidator} first, the lite entry trusts its input.
 */
export class Style<D = unknown> {
  /**
   * Carries `D` in the shape of the class, so the definition type survives
   * when a style is passed around, and `new Avatar(style, options)` checks the
   * options against it. It exists for the type checker only and is never set.
   */
  declare readonly [definitionType]?: D;

  #data: StyleDefinition;
  #meta?: Meta;
  #canvas?: Canvas;
  #components?: ReadonlyMap<string, Component>;
  #hiders?: ReadonlyMap<string, readonly Hider[]>;
  #colors?: ReadonlyMap<string, Color>;
  #hasAnimations?: boolean;
  #animationNames?: readonly string[];

  constructor(data: D) {
    this.#data = structuredClone(data) as StyleDefinition;
  }

  /**
   * Returns the definition's `$id`, or `undefined` when not set.
   */
  id(): string | undefined {
    return this.#data.$id;
  }

  /**
   * Returns the definition's `$schema` URI, or `undefined` when not set.
   */
  schema(): string | undefined {
    return this.#data.$schema;
  }

  /**
   * Returns the definition's `$comment`, or `undefined` when not set.
   */
  comment(): string | undefined {
    return this.#data.$comment;
  }

  /**
   * Returns the {@link Meta} view, lazily constructed on first access.
   */
  meta(): Meta {
    this.#meta ??= new Meta(this.#data.meta ?? {});

    return this.#meta;
  }

  /**
   * Returns a deep clone of the root SVG attributes from the definition,
   * defaulting to an empty object.
   */
  attributes(): StyleDefinitionAttributes {
    return structuredClone(this.#data.attributes ?? {});
  }

  /**
   * Returns a deep clone of the underlying definition.
   */
  definition(): StyleDefinition {
    return structuredClone(this.#data);
  }

  /**
   * Returns the {@link Canvas} view, lazily constructed on first access.
   */
  canvas(): Canvas {
    this.#canvas ??= new Canvas(this.#data.canvas);

    return this.#canvas;
  }

  /**
   * Returns a name → {@link Component} map for all defined components, built
   * lazily on first access.
   */
  components(): ReadonlyMap<string, Component> {
    if (this.#components) {
      return this.#components;
    }

    const entries = Object.entries(this.#data.components ?? {});
    const map = new Map<string, Component>();

    for (const [name, data] of entries) {
      if (!Style.#isAlias(data)) {
        map.set(name, new Component(name, data));
      }
    }

    for (const [name, data] of entries) {
      if (Style.#isAlias(data)) {
        map.set(name, new Component(name, data, map.get(data.extends)));
      }
    }

    this.#components = map;

    return this.#components;
  }

  /**
   * Returns the components that can hide the given one, each with the names
   * of its variants that do. A variant hides what its `hides` list names. The
   * name of a base component reaches its aliases too, the name of an alias
   * reaches only that alias. Aliases of a hiding component hide as well,
   * since they share its variants. The index is built once, on first access.
   */
  hidersOf(name: string): readonly Hider[] {
    this.#hiders ??= this.#buildHiders();

    return this.#hiders.get(name) ?? [];
  }

  #buildHiders(): ReadonlyMap<string, readonly Hider[]> {
    const index = new Map<string, Map<string, Set<string>>>();

    for (const [hider, component] of this.components()) {
      for (const [variantName, variant] of component.variants()) {
        for (const target of variant.hides()) {
          for (const reached of this.#reachedBy(target)) {
            const byHider = index.get(reached) ?? new Map();
            const variants = byHider.get(hider) ?? new Set();

            variants.add(variantName);
            byHider.set(hider, variants);
            index.set(reached, byHider);
          }
        }
      }
    }

    return new Map(
      [...index].map(([name, byHider]) => [
        name,
        [...byHider].map(([component, variants]) => ({ component, variants })),
      ]),
    );
  }

  /**
   * Returns the components a name in a `hides` list reaches: the component
   * itself and, for a base component, its aliases. An unknown name reaches
   * nothing.
   */
  #reachedBy(target: string): string[] {
    const components = this.components();
    const component = components.get(target);

    if (!component) {
      return [];
    }

    if (component.extendsName() !== undefined) {
      return [target];
    }

    return [...components]
      .filter(
        ([name, entry]) => name === target || entry.extendsName() === target,
      )
      .map(([name]) => name);
  }

  static #isAlias(
    data: StyleDefinitionComponent,
  ): data is Extract<StyleDefinitionComponent, { extends: string }> {
    return 'extends' in data;
  }

  /**
   * Walks every element in the definition — the canvas tree and every
   * component variant tree — and invokes `visit` with the element and its
   * JSON pointer path.
   */
  #visitElements(
    visit: (element: StyleDefinitionElement, path: string) => void,
  ): void {
    const walk = (
      elements: readonly StyleDefinitionElement[],
      path: string,
    ): void => {
      elements.forEach((element, index) => {
        const elementPath = `${path}/${index}`;

        visit(element, elementPath);

        if (element.children) {
          walk(element.children, `${elementPath}/children`);
        }
      });
    };

    walk(this.#data.canvas.elements, '/canvas/elements');

    for (const [name, component] of Object.entries(
      this.#data.components ?? {},
    )) {
      if (Style.#isAlias(component)) {
        continue;
      }

      for (const [variantName, variant] of Object.entries(component.variants)) {
        walk(
          variant.elements,
          `/components/${name}/variants/${variantName}/elements`,
        );
      }
    }
  }

  /**
   * Returns whether any element in the definition carries declarative
   * animations. Computed once and cached. Consumed by the options
   * descriptor to advertise the `animation` options only where they have an
   * effect.
   */
  hasAnimations(): boolean {
    if (this.#hasAnimations === undefined) {
      let found = false;

      this.#visitElements((element) => {
        if (element.animations !== undefined && element.animations.length > 0) {
          found = true;
        }
      });

      this.#hasAnimations = found;
    }

    return this.#hasAnimations;
  }

  /**
   * Returns the sorted distinct names of the definition's animation
   * timelines. Computed once and cached. Consumed by the options descriptor
   * so tooling can offer a switch, a speed and a delay per animation name.
   * Sorted so every port reports the same order regardless of how it walks
   * the definition.
   */
  animationNames(): readonly string[] {
    if (this.#animationNames === undefined) {
      const names = new Set<string>();

      this.#visitElements((element) => {
        for (const animation of element.animations ?? []) {
          if (animation.name !== undefined) {
            names.add(animation.name);
          }
        }
      });

      this.#animationNames = Array.from(names).sort();
    }

    return this.#animationNames;
  }

  /**
   * Returns a name → {@link Color} map for all defined colors, built lazily
   * on first access.
   */
  colors(): ReadonlyMap<string, Color> {
    this.#colors ??= new Map(
      Object.entries(this.#data.colors ?? {}).map(([name, data]) => [
        name,
        new Color(data),
      ]),
    );

    return this.#colors;
  }
}

import { Style } from '@dicebear/core';
import { describe, expect, it } from 'vitest';
import { findHideChain, hideOptions, hidersOf, hidesOthers, reachOf, toDefinitionHides } from './hideChains';
import type { ExportComponentGroup, ExportData } from './types';

type Components = ExportData['components'];

const settings = (hides: Record<string, string[]> = {}): ExportComponentGroup['settings'] => ({
  defaults: {},
  weights: {},
  tags: {},
  hides,
  probability: null,
  rotation: null,
  scale: null,
  translateX: null,
  translateY: null,
});

/** A base group with one variant per key of `hides` and one that hides nothing. */
const base = (hides: Record<string, string[]> = {}): ExportComponentGroup => ({
  settings: settings({ plain: [], ...hides }),
  collection: Object.fromEntries(['plain', ...Object.keys(hides)].map((name) => [name, { id: name, name }])),
  width: 1,
  height: 1,
});

const alias = (source: string): ExportComponentGroup => ({
  settings: settings(),
  collection: {},
  width: 1,
  height: 1,
  extendsGroup: source,
});

describe('reachOf', () => {
  const components: Components = { ear: base(), leftEar: alias('ear'), rightEar: alias('ear'), hat: base() };

  it('takes in the aliases of a base group', () => {
    expect(reachOf(components, 'ear')).toEqual(['ear', 'leftEar', 'rightEar']);
    expect(reachOf(components, 'hat')).toEqual(['hat']);
  });

  it('keeps an alias to itself', () => {
    expect(reachOf(components, 'leftEar')).toEqual(['leftEar']);
  });
});

describe('toDefinitionHides', () => {
  const components: Components = {
    top: base(),
    topBack: alias('top'),
    beard: base(),
    ear: base(),
    leftEar: alias('ear'),
  };

  it('keeps the groups of the definition once each, in their order', () => {
    expect(toDefinitionHides(components, 'top', ['leftEar', 'beard', 'leftEar'])).toEqual(['leftEar', 'beard']);
  });

  it('drops names the definition does not hold', () => {
    expect(toDefinitionHides(components, 'top', ['moustache', 'beard', 'constructor'])).toEqual(['beard']);
  });

  it('drops the own group and its aliases', () => {
    expect(toDefinitionHides(components, 'top', ['top', 'topBack', 'ear'])).toEqual(['ear']);
  });
});

describe('hideOptions', () => {
  it('lists every other group and alias, sorted', () => {
    const components: Components = { top: base(), topBack: alias('top'), mouth: base(), beard: base(), b: alias('x') };

    expect(hideOptions(components, 'top')).toEqual(['b', 'beard', 'mouth']);
  });
});

describe('chains', () => {
  const components: Components = {
    top: base({ hijab: ['beard', 'leftEar'] }),
    beard: base(),
    ear: base(),
    leftEar: alias('ear'),
    hat: base({ cap: ['ear'] }),
    hatShadow: alias('hat'),
  };

  it('knows which groups hide others, aliases of them included', () => {
    expect(['top', 'hat', 'hatShadow'].every((name) => hidesOthers(components, name))).toBe(true);
    expect(['beard', 'ear', 'leftEar'].some((name) => hidesOthers(components, name))).toBe(false);
  });

  it('knows which groups hide a group, through its aliases too', () => {
    expect(hidersOf(components, 'beard')).toEqual(['top']);
    expect(hidersOf(components, 'ear')).toEqual(['top', 'hat']);
    expect(hidersOf(components, 'leftEar')).toEqual(['top', 'hat']);
    expect(hidersOf(components, 'top')).toEqual([]);
  });

  it('reports none without a group that hides and is hidden', () => {
    expect(findHideChain(components)).toBeNull();
  });

  it('reports a group that hides a group that hides', () => {
    const chain = { ...components, beard: base({ full: ['hat'] }) };

    expect(findHideChain(chain)).toEqual(['top', 'beard', 'hat']);
    expect(findHideChain(chain, 'beard')).toEqual(['top', 'beard', 'hat']);
    expect(findHideChain(chain, 'hat')).toEqual(['beard', 'hat', 'ear']);
    expect(findHideChain(chain, 'ear')).toBeNull();
  });

  it('reports a chain through an alias of a group that hides', () => {
    const chain = { ...components, beard: base({ full: ['hatShadow'] }) };

    expect(findHideChain(chain, 'beard')).toEqual(['top', 'beard', 'hatShadow']);
    expect(findHideChain(chain, 'hat')).toEqual(['beard', 'hatShadow', 'ear']);
  });

  it('reports two groups that hide each other', () => {
    expect(findHideChain({ a: base({ x: ['b'] }), b: base({ y: ['a'] }) })).toEqual(['a', 'b', 'a']);
  });

  it('ignores names the export drops', () => {
    expect(findHideChain({ a: base({ x: ['a', 'b'] }), b: base({ y: ['nothing'] }) })).toBeNull();
  });

  it('ignores the list of a variant the group does not have', () => {
    const a = base({ x: ['b'] });

    a.settings.hides.gone = ['b'];

    expect(findHideChain({ a, b: base({ gone: [] }) })).toBeNull();
  });

  // The panel and the warning are only worth something when they agree with
  // the core, so this compares both on many random sets of rules.
  it('agrees with the core', () => {
    const names = ['a', 'b', 'c', 'aliasA', 'aliasB', 'unknown'];
    let seed = 7;
    let chains = 0;
    const random = () => (seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;

    for (let i = 0; i < 400; i++) {
      const pick = () => names.filter(() => random() < 0.12);
      const components: Components = {
        a: base({ one: pick(), two: pick() }),
        b: base({ one: pick() }),
        c: base({ one: pick() }),
        aliasA: alias('a'),
        aliasB: alias('b'),
      };
      const definition = {
        canvas: {
          width: 1,
          height: 1,
          elements: Object.keys(components).map((name) => ({ type: 'component', name })),
        },
        components: Object.fromEntries(
          Object.entries(components).map(([name, entry]) => [
            name,
            entry.extendsGroup
              ? { extends: entry.extendsGroup }
              : {
                  width: 1,
                  height: 1,
                  variants: Object.fromEntries(
                    Object.keys(entry.collection).map((variant) => {
                      const hides = toDefinitionHides(components, name, entry.settings.hides[variant]);

                      return [
                        variant,
                        { elements: [{ type: 'element', name: 'rect' }], ...(hides.length > 0 ? { hides } : {}) },
                      ];
                    }),
                  ),
                },
          ]),
        ),
      };

      let throws = false;

      try {
        new Style(definition as never);
      } catch {
        throws = true;
      }

      expect(findHideChain(components) !== null).toBe(throws);
      chains += Number(throws);
    }

    expect(chains).toBeGreaterThan(50);
    expect(chains).toBeLessThan(350);
  });
});

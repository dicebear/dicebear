import { describe, expect, it } from 'vitest';
import type { ColorGroupSettings } from '../types';
import {
  fromDefinitionColor,
  fromDefinitionConstraints,
  toDefinitionConstraints,
  toDefinitionDerivedColor,
} from './colorConstraints';
import { getColorGroupSettings } from './getColorGroupSettings';

const settings = (patch: Partial<ColorGroupSettings>): ColorGroupSettings => ({
  notEqualTo: {},
  contrastTo: null,
  minContrast: {},
  derivation: null,
  ...patch,
});

const used =
  (...groups: string[]) =>
  (group: string) =>
    groups.includes(group);

describe('toDefinitionConstraints', () => {
  it('leaves out every rule that names no group', () => {
    expect(toDefinitionConstraints(settings({}), used('skin'))).toEqual({});
    expect(toDefinitionConstraints(settings({ contrastTo: '' }), used('skin'))).toEqual({});
  });

  it('sorts the references by code point', () => {
    const result = toDefinitionConstraints(
      settings({
        notEqualTo: { skin: true, hair: true, hairB: true, haira: true },
        minContrast: { skin: 2, hair: 1.4, hairB: 3, haira: 4.5 },
      }),
      used('skin', 'hair', 'hairB', 'haira'),
    );

    expect(result.notEqualTo).toEqual(['hair', 'hairB', 'haira', 'skin']);
    expect(Object.entries(result.minContrast!)).toEqual([
      ['hair', 1.4],
      ['hairB', 3],
      ['haira', 4.5],
      ['skin', 2],
    ]);
  });

  it('drops references to groups the definition does not hold', () => {
    const result = toDefinitionConstraints(
      settings({
        notEqualTo: { skin: true, gone: true },
        contrastTo: 'gone',
        minContrast: { skin: 1.4, gone: 2 },
      }),
      used('skin'),
    );

    expect(result).toEqual({ notEqualTo: ['skin'], minContrast: { skin: 1.4 } });
  });

  it('keeps references to the background, which no component has to use', () => {
    const result = toDefinitionConstraints(
      settings({ notEqualTo: { background: true }, contrastTo: 'background', minContrast: { background: 4.5 } }),
      used(),
    );

    expect(result).toEqual({
      notEqualTo: ['background'],
      contrastTo: 'background',
      minContrast: { background: 4.5 },
    });
  });

  it('leaves the object out when no reference is left in it', () => {
    const result = toDefinitionConstraints(settings({ minContrast: { gone: 2 } }), used('skin'));

    expect(result.minContrast).toBeUndefined();
  });

  it('skips a rule that is switched off', () => {
    expect(toDefinitionConstraints(settings({ notEqualTo: { skin: false } }), used('skin'))).toEqual({});
  });

  it('drops ratios the schema would reject', () => {
    const minContrast = { a: 1, b: 0, c: -2, d: 21.1, e: NaN, f: '2', g: null, h: 1.0001, i: 21 };
    const result = toDefinitionConstraints(
      settings({ minContrast: minContrast as unknown as Record<string, number> }),
      () => true,
    );

    expect(result.minContrast).toEqual({ h: 1.0001, i: 21 });
  });
});

describe('fromDefinitionConstraints', () => {
  it('reads every rule', () => {
    expect(
      fromDefinitionConstraints({
        notEqualTo: ['skin'],
        contrastTo: 'background',
        minContrast: { skin: 1.4, background: 2 },
      }),
    ).toEqual({
      notEqualTo: { skin: true },
      contrastTo: 'background',
      minContrast: { skin: 1.4, background: 2 },
      derivation: null,
    });
  });

  it('starts without rules when the definition has none', () => {
    expect(fromDefinitionConstraints({})).toEqual({
      notEqualTo: {},
      contrastTo: null,
      minContrast: {},
      derivation: null,
    });
  });

  it('copies the object of the definition', () => {
    const minContrast = { skin: 1.4 };

    fromDefinitionConstraints({ minContrast }).minContrast.skin = 21;

    expect(minContrast).toEqual({ skin: 1.4 });
  });
});

describe('a calculated color', () => {
  it('leaves out what the definition does not need', () => {
    const derivation = { derivedFrom: 'icon', toward: null, lightness: 0, chroma: 1 };

    expect(JSON.stringify(toDefinitionDerivedColor(derivation))).toBe('{"derivedFrom":"icon","lightness":0}');
  });

  it('comes back from the settings as it was', () => {
    for (const color of [
      { derivedFrom: 'icon', lightness: -0.25 },
      { derivedFrom: 'icon', toward: 'background', lightness: 0, chroma: 0 },
      { derivedFrom: 'icon', toward: 'background', lightness: 0.5, chroma: 0.75 },
    ]) {
      const { derivation, ...rules } = fromDefinitionColor(color);

      expect(rules).toEqual({ notEqualTo: {}, contrastTo: null, minContrast: {} });
      expect(JSON.stringify(toDefinitionDerivedColor(derivation!))).toBe(JSON.stringify(color));
    }
  });

  it('is none when the group has a palette', () => {
    expect(fromDefinitionColor({ values: ['#000000'], notEqualTo: ['skin'] })).toEqual(
      fromDefinitionConstraints({ notEqualTo: ['skin'] }),
    );
  });
});

describe('getColorGroupSettings', () => {
  it('reads a file that was written before the later settings existed', () => {
    const frame = {
      getPluginData: () => JSON.stringify({ notEqualTo: { skin: true }, contrastTo: null }),
    } as unknown as FrameNode;

    expect(getColorGroupSettings(frame, 'hair')).toEqual({
      notEqualTo: { skin: true },
      contrastTo: null,
      minContrast: {},
      derivation: null,
    });
  });
});

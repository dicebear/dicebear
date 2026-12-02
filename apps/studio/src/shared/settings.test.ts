import { describe, expect, it } from 'vitest';
import { isValidComponentName, isValidMinContrast, MAX_VARIANT_HIDES, sanitizeComponentSettings } from './settings';
import type { ComponentGroupSettings } from './types';

const componentSettings = (patch: Partial<ComponentGroupSettings> = {}): ComponentGroupSettings => ({
  defaults: {},
  weights: {},
  tags: {},
  hides: {},
  probability: null,
  rotation: null,
  scale: null,
  translateX: null,
  translateY: null,
  ...patch,
});

describe('isValidMinContrast', () => {
  it('accepts ratios above 1 and up to 21', () => {
    for (const ratio of [1.0001, 1.4, 2, 21]) {
      expect(isValidMinContrast(ratio)).toBe(true);
    }
  });

  it('rejects everything else', () => {
    for (const ratio of [1, 0, -2, 21.1, NaN, Infinity, '2', null, undefined, {}]) {
      expect(isValidMinContrast(ratio)).toBe(false);
    }
  });
});

describe('isValidComponentName', () => {
  it('accepts camelCase names up to 64 characters', () => {
    for (const name of ['beard', 'facialHair', 'earring2', 'a'.repeat(64)]) {
      expect(isValidComponentName(name)).toBe(true);
    }
  });

  it('rejects everything else', () => {
    for (const name of ['', 'Beard', '2beard', 'facial-hair', 'facial hair', 'hair:long', 'a'.repeat(65)]) {
      expect(isValidComponentName(name)).toBe(false);
    }
  });
});

describe('sanitizeComponentSettings and hides', () => {
  it('keeps valid names once each, in their order', () => {
    const settings = componentSettings({ hides: { hijab: ['beard', 'Beard', 'mouth', 'beard', 'facial-hair'] } });

    sanitizeComponentSettings(settings);

    expect(settings.hides).toEqual({ hijab: ['beard', 'mouth'] });
  });

  it('caps a list at 64 names', () => {
    const names = Array.from({ length: 70 }, (_, index) => `part${index}`);
    const settings = componentSettings({ hides: { hijab: names } });

    sanitizeComponentSettings(settings);

    expect(settings.hides.hijab).toEqual(names.slice(0, MAX_VARIANT_HIDES));
  });

  it('turns anything but a list into an empty one', () => {
    const settings = componentSettings({ hides: { a: 'beard', b: null, c: [1, 'beard'] } as never });

    sanitizeComponentSettings(settings);

    expect(settings.hides).toEqual({ a: [], b: [], c: ['beard'] });
  });

  it('gives settings from before the setting an empty record', () => {
    for (const hides of [undefined, null, ['beard'], 'beard']) {
      const settings = componentSettings({ hides: hides as never });

      sanitizeComponentSettings(settings);

      expect(settings.hides).toEqual({});
    }
  });

  it('leaves the tags as they were sanitized before', () => {
    const settings = componentSettings({ tags: { hijab: ['headwear:headscarf', 'Bad', 'headwear:headscarf'] } });

    sanitizeComponentSettings(settings);

    expect(settings.tags).toEqual({ hijab: ['headwear:headscarf'] });
  });
});

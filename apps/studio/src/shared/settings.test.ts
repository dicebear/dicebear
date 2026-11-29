import { describe, expect, it } from 'vitest';
import { isValidMinContrast } from './settings';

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

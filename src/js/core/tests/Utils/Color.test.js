import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Color } from '../../lib/Utils/Color.js';

describe('Color', () => {
  describe('toRgbHex', () => {
    it('should normalize 6-digit hex', () => {
      assert.equal(Color.toRgbHex('#ff0000'), '#ff0000');
    });

    it('should normalize 3-digit hex', () => {
      assert.equal(Color.toRgbHex('#f00'), '#ff0000');
    });

    it('should normalize 4-digit hex (strip alpha)', () => {
      assert.equal(Color.toRgbHex('#f008'), '#ff0000');
    });

    it('should normalize 8-digit hex (strip alpha)', () => {
      assert.equal(Color.toRgbHex('#ff000080'), '#ff0000');
    });

    it('should lowercase', () => {
      assert.equal(Color.toRgbHex('#FF0000'), '#ff0000');
      assert.equal(Color.toRgbHex('#F00'), '#ff0000');
    });

    it('should handle missing # prefix', () => {
      assert.equal(Color.toRgbHex('ff0000'), '#ff0000');
      assert.equal(Color.toRgbHex('f00'), '#ff0000');
    });
  });

  describe('parseHex', () => {
    it('should parse 6-digit hex', () => {
      assert.deepEqual(Color.parseHex('#ff0000'), [255, 0, 0]);
      assert.deepEqual(Color.parseHex('#00ff00'), [0, 255, 0]);
      assert.deepEqual(Color.parseHex('#0000ff'), [0, 0, 255]);
    });

    it('should parse 3-digit hex', () => {
      assert.deepEqual(Color.parseHex('#f00'), [255, 0, 0]);
      assert.deepEqual(Color.parseHex('#fff'), [255, 255, 255]);
    });

    it('should parse 4-digit hex', () => {
      assert.deepEqual(Color.parseHex('#f008'), [255, 0, 0]);
    });

    it('should parse 8-digit hex', () => {
      assert.deepEqual(Color.parseHex('#ff000080'), [255, 0, 0]);
    });

    it('should be case-insensitive', () => {
      assert.deepEqual(Color.parseHex('#FF0000'), [255, 0, 0]);
    });
  });

  describe('luminance', () => {
    it('should return 0 for black', () => {
      assert.equal(Color.luminance('#000000'), 0);
    });

    it('should return 1 for white', () => {
      assert.equal(Color.luminance('#ffffff'), 1);
    });

    it('should return correct value for mid-gray', () => {
      const lum = Color.luminance('#808080');

      assert.ok(lum > 0.2 && lum < 0.25);
    });

    it('should handle 3-digit hex', () => {
      assert.equal(Color.luminance('#000'), 0);
      assert.equal(Color.luminance('#fff'), 1);
    });
  });

  describe('sortByContrast', () => {
    it('should sort by descending contrast to reference', () => {
      const result = Color.sortByContrast(['#ffffff', '#808080', '#000000'], '#ffffff');

      assert.equal(result[0], '#000000');
      assert.equal(result[2], '#ffffff');
    });

    it('should sort relative to a colored reference', () => {
      const result = Color.sortByContrast(['#000000', '#ffffff'], '#f0c8a0');

      assert.equal(result[0], '#000000');
    });

    it('should not change array length', () => {
      const result = Color.sortByContrast(['#ff0000', '#00ff00', '#0000ff'], '#ffffff');

      assert.equal(result.length, 3);
    });
  });

  describe('filterNotEqualTo', () => {
    it('should filter exact matches', () => {
      const result = Color.filterNotEqualTo(['#ff0000', '#00ff00', '#0000ff'], ['#ff0000']);

      assert.deepEqual(result, ['#00ff00', '#0000ff']);
    });

    it('should filter case-insensitively', () => {
      const result = Color.filterNotEqualTo(['#ff0000', '#00ff00'], ['#FF0000']);

      assert.deepEqual(result, ['#00ff00']);
    });

    it('should match short and long hex forms', () => {
      const result = Color.filterNotEqualTo(['#ff0000', '#00ff00'], ['#f00']);

      assert.deepEqual(result, ['#00ff00']);
    });

    it('should keep all when filtering would empty the list', () => {
      const result = Color.filterNotEqualTo(['#ff0000'], ['#ff0000']);

      assert.deepEqual(result, ['#ff0000']);
    });

    it('should handle multiple exclusions', () => {
      const result = Color.filterNotEqualTo(['#ff0000', '#00ff00', '#0000ff'], ['#ff0000', '#0000ff']);

      assert.deepEqual(result, ['#00ff00']);
    });
  });

  describe('filterMinContrast', () => {
    const white = (ratio) => ({ color: '#ffffff', ratio });
    const black = (ratio) => ({ color: '#000000', ratio });

    it('should keep the candidates that reach the minimum, in their order', () => {
      const result = Color.filterMinContrast(['#ffffff', '#222222', '#eeeeee', '#111111', '#222222'], [white(3)]);

      assert.deepEqual(result, ['#222222', '#111111', '#222222']);
    });

    it('should keep a candidate that is exactly on the minimum', () => {
      assert.deepEqual(Color.filterMinContrast(['#ffffff', '#000000'], [white(21)]), ['#000000']);
    });

    it('should require the minimum of every reference', () => {
      const result = Color.filterMinContrast(['#000000', '#808080', '#ffffff'], [white(3), black(3)]);

      assert.deepEqual(result, ['#808080']);
    });

    it('should keep the best candidates when none reaches the minimum', () => {
      const result = Color.filterMinContrast(['#dddddd', '#bbbbbb', '#eeeeee', 'bbbbbb'], [white(3)]);

      assert.deepEqual(result, ['#bbbbbb', 'bbbbbb']);
    });

    it('should let the weakest reference decide when none reaches all minimums', () => {
      // #333333 meets the minimum to white, #777777 meets neither but misses
      // both by less than #333333 misses the one to black.
      const result = Color.filterMinContrast(['#333333', '#777777', '#cccccc'], [white(10), black(10)]);

      assert.deepEqual(result, ['#777777']);
    });

    it('should rate a contrast relative to its minimum', () => {
      const result = Color.filterMinContrast(['#606060', '#999999'], [white(2), black(14)]);

      assert.deepEqual(result, ['#999999']);
    });

    it('should ignore the alpha channel', () => {
      const result = Color.filterMinContrast(['#00000000', '#ffffffff'], [{ color: '#ffffff80', ratio: 3 }]);

      assert.deepEqual(result, ['#00000000']);
    });

    it('should keep all candidates without references', () => {
      assert.deepEqual(Color.filterMinContrast(['#ff0000', '#00ff00'], []), ['#ff0000', '#00ff00']);
    });

    it('should return an empty list without candidates', () => {
      assert.deepEqual(Color.filterMinContrast([], [white(3)]), []);
    });

    it('should not change the given lists', () => {
      const candidates = Object.freeze(['#ffffff', '#000000']);
      const references = Object.freeze([Object.freeze(white(3))]);

      assert.deepEqual(Color.filterMinContrast(candidates, references), ['#000000']);
      assert.deepEqual(candidates, ['#ffffff', '#000000']);
    });
  });

  describe('derive', () => {
    const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

    it('should return the color itself without a change', () => {
      for (const color of ['#a43b38', '#000001', '#fffffe', '#00ff00', '#0000ff', '#808080']) {
        assert.equal(Color.derive(color, 0, 1), color);
      }
    });

    it('should move toward white and black', () => {
      assert.equal(Color.derive('#a43b38', 0.5, 1), '#fa8880');
      assert.equal(Color.derive('#a43b38', -0.4, 1), '#5d0008');
    });

    it('should return pure white and black at the ends', () => {
      for (const color of ['#a43b38', '#ffff00', '#0000ff', '#000000', '#ffffff']) {
        assert.equal(Color.derive(color, 1, 2), '#ffffff');
        assert.equal(Color.derive(color, -1, 2), '#000000');
      }
    });

    it('should take the lightness of the target, but not its hue', () => {
      const target = '#1a1a2e';
      const result = Color.derive('#a43b38', 0.5, 1, target);

      assert.ok(Color.luminance(result) < Color.luminance('#a43b38'));
      assert.ok(Color.luminance(result) > Color.luminance(target));

      const [r, g, b] = channels(result);

      assert.ok(r > g && r > b);

      const [gray, ...rest] = channels(Color.derive('#808080', 1, 1, '#0000ff'));

      assert.deepEqual(rest, [gray, gray]);
    });

    it('should keep gray gray and turn a color gray without chroma', () => {
      for (const result of [
        Color.derive('#808080', 0.3, 2),
        Color.derive('#a43b38', 0, 0),
        Color.derive('#1034b1', 0.5, 0),
      ]) {
        const [r, g, b] = channels(result);

        assert.ok(r === g && g === b, result);
      }
    });

    it('should reduce the chroma instead of clipping a channel', () => {
      // Clipping would give #398cff, #ff6954 and #42ff3b.
      assert.equal(Color.derive('#0000ff', 0.5, 1), '#79a4ff');
      assert.equal(Color.derive('#ff0000', 0.5, 1), '#ffa89b');
      assert.equal(Color.derive('#00ff00', 0.5, 1), '#b7ffb0');
    });

    it('should carry the alpha channel of the color over', () => {
      assert.equal(Color.derive('#a43b3880', 0.5, 1), '#fa888080');
      assert.equal(Color.derive('#a43b3880', 1, 1), '#ffffff80');
      assert.equal(Color.derive('#a43b3880', -1, 1), '#00000080');
    });

    it('should ignore the alpha channel of the target', () => {
      assert.equal(
        Color.derive('#a43b38', 0.5, 1, '#1a1a2e00'),
        Color.derive('#a43b38', 0.5, 1, '#1a1a2e'),
      );
    });

    it('should accept short, uppercase and unprefixed values', () => {
      assert.equal(Color.derive('0AF', 0, 1), '#00aaff');
      assert.equal(Color.derive('#0af8', 0, 1), '#00aaff88');
    });
  });
});

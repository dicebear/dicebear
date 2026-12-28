import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Style, Avatar, OptionsValidationError } from '../lib/index.js';

const minimalStyleData = {
  canvas: { width: 100, height: 100, elements: [] },
};

const minimalStyle = new Style(minimalStyleData);

describe('Avatar', () => {
  describe('constructor', () => {
    it('should accept Style instance and raw options', () => {
      const avatar = new Avatar(minimalStyle, { seed: 'test' });

      assert.ok(avatar instanceof Avatar);
    });

    it('should reject a raw style definition', () => {
      assert.throws(
        () => new Avatar(minimalStyleData, { seed: 'test' }),
        (error) =>
          error instanceof TypeError &&
          /new Style\(definition\)/.test(error.message),
      );
    });

    it('should accept raw style data and raw options', () => {
      const avatar = new Avatar(new Style(minimalStyleData), { seed: 'test' });

      assert.ok(avatar instanceof Avatar);
    });

    it('should work without options', () => {
      const avatar = new Avatar(minimalStyle);

      assert.ok(avatar instanceof Avatar);
    });
  });

  describe('names in the options', () => {
    const style = new Style({
      ...minimalStyleData,
      components: {
        eyes: {
          width: 10,
          height: 10,
          variants: { open: { elements: [] }, closed: { elements: [] } },
        },
        eyesRight: { extends: 'eyes' },
      },
      colors: { hair: { values: ['#000000'] } },
    });

    const details = (options) => {
      try {
        new Avatar(style, options);
      } catch (error) {
        assert.ok(error instanceof OptionsValidationError);

        return error.details.map((d) => `${d.instancePath} ${d.message}`);
      }

      return [];
    };

    it('should name the option and the unknown variant', () => {
      assert.deepEqual(details({ eyesVariant: 'nope' }), [
        '/eyesVariant references unknown variant "nope"',
      ]);
      assert.deepEqual(details({ eyesVariant: ['open', 'nope'] }), [
        '/eyesVariant/1 references unknown variant "nope"',
      ]);
      assert.deepEqual(details({ eyesVariant: { open: 1, nope: 0 } }), [
        '/eyesVariant/nope references unknown variant "nope"',
      ]);
    });

    it('should name the unknown component and the unknown color', () => {
      assert.deepEqual(details({ nopeVariant: 'open' }), [
        '/nopeVariant references unknown component "nope"',
      ]);
      assert.deepEqual(details({ nopeColorFill: 'linear' }), [
        '/nopeColorFill references unknown color "nope"',
      ]);
    });

    it('should point from an alias to the option of its source', () => {
      assert.deepEqual(details({ eyesRightProbability: 50 }), [
        '/eyesRightProbability references alias "eyesRight" — use "eyesProbability" instead',
      ]);
    });

    it('should list every unknown name in one error', () => {
      assert.deepEqual(
        details({
          eyesVariant: ['nope', 'gone'],
          noseProbability: 50,
          skinColor: '#ffffff',
        }),
        [
          '/eyesVariant/0 references unknown variant "nope"',
          '/eyesVariant/1 references unknown variant "gone"',
          '/noseProbability references unknown component "nose"',
          '/skinColor references unknown color "skin"',
        ],
      );
    });
  });

  describe('toString()', () => {
    it('should return a string', () => {
      const avatar = new Avatar(minimalStyle, { seed: 'test' });

      assert.equal(typeof avatar.toString(), 'string');
    });
  });

  describe('toJSON()', () => {
    it('should return an object with svg and options', () => {
      const avatar = new Avatar(minimalStyle, { seed: 'test' });
      const json = avatar.toJSON();

      assert.equal(typeof json.svg, 'string');
      assert.ok(json.options !== null && typeof json.options === 'object');
    });

    it('should have consistent svg with toString()', () => {
      const avatar = new Avatar(minimalStyle, { seed: 'test' });

      assert.equal(avatar.toJSON().svg, avatar.toString());
    });

    it('should return a deep copy of options', () => {
      const avatar = new Avatar(minimalStyle, { seed: 'test' });
      const json1 = avatar.toJSON();
      const json2 = avatar.toJSON();

      json1.options.injected = 'modified';

      assert.equal('injected' in json2.options, false);
    });

    it('should not include the seed in options', () => {
      const avatar = new Avatar(minimalStyle, { seed: 'test' });

      assert.ok(!('seed' in avatar.toJSON().options));
    });
  });

  describe('toDataUri()', () => {
    it('should return a data URI string', () => {
      const avatar = new Avatar(minimalStyle, { seed: 'test' });

      assert.ok(
        avatar.toDataUri().startsWith('data:image/svg+xml;charset=utf-8,'),
      );
    });

    it('should contain the encoded SVG', () => {
      const avatar = new Avatar(minimalStyle, { seed: 'test' });

      assert.ok(
        avatar.toDataUri().includes(encodeURIComponent(avatar.toString())),
      );
    });
  });
});

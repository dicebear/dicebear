import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Style } from '../lib/index.js';
import { StyleValidationError } from '../lib/Error/StyleValidationError.js';
import { ValidationError } from '../lib/Error/ValidationError.js';

const minimal = {
  canvas: { width: 100, height: 100, elements: [] },
};

const full = {
  $schema: 'https://example.com/schema.json',
  $comment: 'Test style',
  meta: {
    license: { name: 'MIT', url: 'https://example.com/license', text: 'MIT License' },
    creator: { name: 'Test', url: 'https://example.com' },
    source: { name: 'Source', url: 'https://example.com/source' },
  },
  canvas: {
    width: 200,
    height: 200,
    elements: [
      {
        type: 'element',
        name: 'rect',
        attributes: { width: '100', height: '100', fill: '#ff0000' },
        children: [
          { type: 'text', value: 'hello' },
        ],
      },
      {
        type: 'component',
        name: 'eyes',
      },
      {
        type: 'text',
        value: { type: 'variable', name: 'initials' },
      },
    ],
  },
  components: {
    eyes: {
      width: 50,
      height: 50,
      probability: 100,
      rotate: { min: -10, max: 10 },
      translate: { x: { min: 0, max: 5 }, y: { min: -2, max: 2 } },
      variants: {
        open: {
          elements: [
            { type: 'element', name: 'circle', attributes: { r: '10', cx: '25', cy: '25' } },
          ],
        },
        closed: {
          elements: [
            { type: 'element', name: 'line', attributes: { x1: '10', y1: '25', x2: '40', y2: '25' } },
          ],
        },
      },
    },
  },
  colors: {
    skin: {
      values: ['#f0c8a0', '#d4a574', '#8d5524'],
    },
    hair: {
      values: ['#2c1b18', '#b55239'],
      notEqualTo: ['skin'],
      minContrast: { skin: 1.4 },
    },
    background: {
      values: ['#ffffff', '#000000'],
      contrastTo: 'skin',
    },
  },
};

describe('Style', () => {
  describe('constructor', () => {
    it('should accept a minimal definition', () => {
      const style = new Style(minimal);

      assert.ok(style);
    });

    it('should accept a full definition', () => {
      const style = new Style(full);

      assert.ok(style);
    });

    it('should throw StyleValidationError for invalid data', () => {
      assert.throws(() => new Style({}), StyleValidationError);
    });

    it('should throw an instance of ValidationError', () => {
      assert.throws(() => new Style({}), ValidationError);
    });

    it('should throw an instance of Error', () => {
      assert.throws(() => new Style({}), Error);
    });

    it('should include details on the error', () => {
      try {
        new Style({});
        assert.fail('Expected error');
      } catch (e) {
        assert.ok(e instanceof StyleValidationError);
        assert.ok(Array.isArray(e.details));
        assert.ok(e.details.length > 0);
      }
    });
  });

  describe('primitive methods', () => {
    it('should return schema', () => {
      assert.equal(new Style(full).schema(), full.$schema);
    });

    it('should return comment', () => {
      assert.equal(new Style(full).comment(), full.$comment);
    });

    it('should return undefined for missing optional primitives', () => {
      const style = new Style(minimal);

      assert.equal(style.schema(), undefined);
      assert.equal(style.comment(), undefined);
    });

    it('should return defaults for missing optional objects', () => {
      const style = new Style(minimal);

      assert.ok(style.meta());
      assert.equal(style.meta().license().name(), undefined);
      assert.equal(style.meta().creator().name(), undefined);
      assert.equal(style.meta().source().name(), undefined);
      assert.deepEqual(style.attributes(), {});
    });
  });

  describe('canvas', () => {
    it('should return width and height', () => {
      const style = new Style(full);

      assert.equal(style.canvas().width(), 200);
      assert.equal(style.canvas().height(), 200);
    });

    it('should return elements', () => {
      const style = new Style(full);

      assert.equal(style.canvas().elements().length, 3);
      assert.equal(style.canvas().elements()[0].type(), 'element');
      assert.equal(style.canvas().elements()[0].name(), 'rect');
      assert.equal(style.canvas().elements()[1].type(), 'component');
      assert.equal(style.canvas().elements()[1].name(), 'eyes');
    });

    it('should return element children', () => {
      const style = new Style(full);
      const children = style.canvas().elements()[0].children();

      assert.ok(children);
      assert.equal(children.length, 1);
      assert.equal(children[0].type(), 'text');
      assert.equal(children[0].value(), 'hello');
    });

    it('should return element attributes', () => {
      const style = new Style(full);
      const attrs = style.canvas().elements()[0].attributes();

      assert.ok(attrs);
      assert.equal(attrs['width'], '100');
      assert.equal(attrs['fill'], '#ff0000');
    });

    it('should return element with variable reference value', () => {
      const style = new Style(full);
      const el = style.canvas().elements()[2];

      assert.equal(el.type(), 'text');
      assert.deepEqual(el.value(), { type: 'variable', name: 'initials' });
    });

    it('should cache elements', () => {
      const style = new Style(full);

      assert.equal(style.canvas().elements(), style.canvas().elements());
    });
  });

  describe('meta', () => {
    it('should return license', () => {
      const style = new Style(full);

      assert.ok(style.meta().license());
      assert.equal(style.meta().license().name(), 'MIT');
      assert.equal(style.meta().license().url(), 'https://example.com/license');
      assert.equal(style.meta().license().text(), 'MIT License');
    });

    it('should return creator', () => {
      const style = new Style(full);

      assert.ok(style.meta().creator());
      assert.equal(style.meta().creator().name(), 'Test');
      assert.equal(style.meta().creator().url(), 'https://example.com');
    });

    it('should return source', () => {
      const style = new Style(full);

      assert.ok(style.meta().source());
      assert.equal(style.meta().source().name(), 'Source');
    });

    it('should cache meta', () => {
      const style = new Style(full);

      assert.equal(style.meta(), style.meta());
    });
  });

  describe('components', () => {
    it('should return components as a Map', () => {
      const style = new Style(full);

      assert.ok(style.components() instanceof Map);
      assert.equal(style.components().size, 1);
      assert.ok(style.components().has('eyes'));
    });

    it('should return component properties', () => {
      const style = new Style(full);
      const eyes = style.components().get('eyes');

      assert.ok(eyes);
      assert.equal(eyes.width(), 50);
      assert.equal(eyes.height(), 50);
      assert.equal(eyes.probability(), 100);
      assert.deepEqual(eyes.rotate(), { min: -10, max: 10 });
    });

    it('should return component translate', () => {
      const style = new Style(full);
      const translate = style.components().get('eyes')?.translate();

      assert.ok(translate);
      assert.deepEqual(translate.x(), { min: 0, max: 5 });
      assert.deepEqual(translate.y(), { min: -2, max: 2 });
    });

    it('should return component variants as a Map', () => {
      const style = new Style(full);
      const eyes = style.components().get('eyes');

      assert.ok(eyes);
      assert.ok(eyes.variants() instanceof Map);
      assert.equal(eyes.variants().size, 2);
      assert.ok(eyes.variants().has('open'));
      assert.ok(eyes.variants().has('closed'));
    });

    it('should return variant elements', () => {
      const style = new Style(full);
      const open = style.components().get('eyes')?.variants().get('open');

      assert.ok(open);
      assert.equal(open.elements().length, 1);
      assert.equal(open.elements()[0].name(), 'circle');
    });

    it('should return empty Map when no components', () => {
      const style = new Style(minimal);

      assert.equal(style.components().size, 0);
    });

    it('should cache components', () => {
      const style = new Style(full);

      assert.equal(style.components(), style.components());
    });
  });

  describe('component aliases', () => {
    const aliasDefinition = {
      canvas: { width: 100, height: 100, elements: [] },
      components: {
        eyes: {
          width: 50,
          height: 60,
          probability: 80,
          rotate: { min: -10, max: 10 },
          scale: { min: 0.9, max: 1.1 },
          translate: { x: { min: -5, max: 5 }, y: { min: -2, max: 2 } },
          variants: {
            open: { elements: [{ type: 'element', name: 'circle', attributes: { r: '5' } }] },
            closed: { elements: [{ type: 'element', name: 'line', attributes: { x1: '0', x2: '10' } }] },
          },
        },
        eyesRight: { extends: 'eyes' },
      },
    };

    it('should expose aliases as map entries', () => {
      const style = new Style(aliasDefinition);

      assert.ok(style.components().has('eyesRight'));
      assert.equal(style.components().get('eyesRight').extendsName(), 'eyes');
      assert.equal(style.components().get('eyes').extendsName(), undefined);
    });

    it('should inherit width and height from the source', () => {
      const alias = new Style(aliasDefinition).components().get('eyesRight');

      assert.equal(alias.width(), 50);
      assert.equal(alias.height(), 60);
    });

    it('should inherit variants from the source', () => {
      const alias = new Style(aliasDefinition).components().get('eyesRight');

      assert.deepEqual(Array.from(alias.variants().keys()), ['open', 'closed']);
    });

    it('should delegate probability/rotate/scale/translate to the source', () => {
      const alias = new Style(aliasDefinition).components().get('eyesRight');

      assert.equal(alias.probability(), 80);
      assert.deepEqual(alias.rotate(), { min: -10, max: 10 });
      assert.deepEqual(alias.scale(), { min: 0.9, max: 1.1 });
      assert.deepEqual(alias.translate().x(), { min: -5, max: 5 });
      assert.deepEqual(alias.translate().y(), { min: -2, max: 2 });
    });

    it('should reject definition-level overrides on alias components', () => {
      assert.throws(
        () =>
          new Style({
            canvas: { width: 100, height: 100, elements: [] },
            components: {
              eyes: {
                width: 50,
                height: 50,
                variants: { open: { elements: [] } },
              },
              eyesRight: {
                extends: 'eyes',
                probability: 50,
              },
            },
          }),
        StyleValidationError,
      );
    });

    it('should reject extends pointing at an unknown component', () => {
      assert.throws(
        () =>
          new Style({
            canvas: { width: 100, height: 100, elements: [] },
            components: {
              eyesRight: { extends: 'missing' },
            },
          }),
        StyleValidationError,
      );
    });

    it('should reject extends naming an Object.prototype member', () => {
      for (const target of ['constructor', 'toString', 'valueOf']) {
        assert.throws(
          () =>
            new Style({
              canvas: { width: 100, height: 100, elements: [] },
              components: {
                eyesRight: { extends: target },
              },
            }),
          StyleValidationError,
          target,
        );
      }
    });

    it('should reject extends pointing at another alias', () => {
      assert.throws(
        () =>
          new Style({
            canvas: { width: 100, height: 100, elements: [] },
            components: {
              eyes: {
                width: 10,
                height: 10,
                variants: { open: { elements: [] } },
              },
              eyesRight: { extends: 'eyes' },
              eyesRightAgain: { extends: 'eyesRight' },
            },
          }),
        StyleValidationError,
      );
    });
  });

  describe('component cycles', () => {
    const component = (...elements) => ({
      width: 10,
      height: 10,
      variants: { only: { elements } },
    });
    const reference = (name) => ({ type: 'component', name });
    const styleWith = (components) => ({
      canvas: { width: 10, height: 10, elements: [reference('a')] },
      components,
    });

    it('should reject a component that references itself', () => {
      assert.throws(
        () => new Style(styleWith({ a: component(reference('a')) })),
        (error) =>
          error instanceof StyleValidationError &&
          error.details.some(
            (d) => d.instancePath === '/components/a/variants/only/elements/0',
          ),
      );
    });

    it('should reject a cycle through several components', () => {
      assert.throws(
        () =>
          new Style(
            styleWith({
              a: component(reference('b')),
              b: component(reference('c')),
              c: component(reference('a')),
            }),
          ),
        StyleValidationError,
      );
    });

    it('should reject a cycle through an alias of the component', () => {
      assert.throws(
        () =>
          new Style(
            styleWith({
              a: component(reference('aCopy')),
              aCopy: { extends: 'a' },
            }),
          ),
        StyleValidationError,
      );
    });

    it('should reject a cycle nested inside a group', () => {
      assert.throws(
        () =>
          new Style(
            styleWith({
              a: component({
                type: 'element',
                name: 'g',
                children: [reference('a')],
              }),
            }),
          ),
        StyleValidationError,
      );
    });

    it('should reject a cycle the canvas never reaches', () => {
      assert.throws(
        () =>
          new Style(
            styleWith({
              a: component(),
              b: component(reference('c')),
              c: component(reference('b')),
            }),
          ),
        StyleValidationError,
      );
    });

    it('should accept components shared without a cycle', () => {
      const style = new Style(
        styleWith({
          a: component(reference('b'), reference('c'), reference('bCopy')),
          b: component(reference('d')),
          c: component(reference('d')),
          d: component(reference('missing')),
          bCopy: { extends: 'b' },
        }),
      );

      assert.equal(style.components().size, 5);
    });
  });

  describe('component hiding', () => {
    const rect = { type: 'element', name: 'rect', attributes: { width: '10', height: '10' } };
    const component = (variants) => ({ width: 10, height: 10, variants });
    const styleWith = (components) => ({
      canvas: {
        width: 10,
        height: 10,
        elements: Object.keys(components).map((name) => ({ type: 'component', name })),
      },
      components,
    });
    const hat = (hides) =>
      component({ hood: { elements: [rect], hides }, none: { elements: [rect] } });
    const beard = component({ full: { elements: [rect] } });
    const rejects = (components, instancePath, message) =>
      assert.throws(
        () => new Style(styleWith(components)),
        (error) =>
          error instanceof StyleValidationError &&
          error.details.some((d) => d.instancePath === instancePath && d.message === message),
      );
    const hiders = (style, name) =>
      style.hidersOf(name).map(({ component, variants }) => [component, [...variants]]);

    it('should index the hiding variants of each component', () => {
      const style = new Style(styleWith({ hat: hat(['beard']), beard }));

      assert.deepEqual(hiders(style, 'beard'), [['hat', ['hood']]]);
      assert.deepEqual(hiders(style, 'hat'), []);
    });

    it('should reach the aliases of a base component', () => {
      const style = new Style(
        styleWith({ hat: hat(['beard']), beard, beardEcho: { extends: 'beard' } }),
      );

      assert.deepEqual(hiders(style, 'beardEcho'), [['hat', ['hood']]]);
    });

    it('should reach only the alias an alias name names', () => {
      const style = new Style(
        styleWith({ hat: hat(['beardEcho']), beard, beardEcho: { extends: 'beard' } }),
      );

      assert.deepEqual(hiders(style, 'beard'), []);
      assert.deepEqual(hiders(style, 'beardEcho'), [['hat', ['hood']]]);
    });

    it('should let an alias of the hiding component hide too', () => {
      const style = new Style(
        styleWith({ hat: hat(['beard']), hatTwin: { extends: 'hat' }, beard }),
      );

      assert.deepEqual(hiders(style, 'beard'), [
        ['hat', ['hood']],
        ['hatTwin', ['hood']],
      ]);
    });

    it('should reject an unknown component', () => {
      rejects(
        { hat: hat(['moustache']), beard },
        '/components/hat/variants/hood/hides/0',
        'references unknown component "moustache"',
      );
    });

    it('should reject a name inherited from Object.prototype', () => {
      rejects(
        { hat: hat(['constructor']), beard },
        '/components/hat/variants/hood/hides/0',
        'references unknown component "constructor"',
      );
    });

    it('should reject hiding its own component', () => {
      rejects(
        { hat: hat(['hat']), beard },
        '/components/hat/variants/hood/hides/0',
        'hides "hat", a component of its own',
      );
    });

    it('should reject hiding its own component through an alias', () => {
      rejects(
        { hat: hat(['hatTwin']), hatTwin: { extends: 'hat' }, beard },
        '/components/hat/variants/hood/hides/0',
        'hides "hatTwin", a component of its own',
      );
    });

    it('should reject a chain at both ends', () => {
      const components = {
        hat: hat(['beard']),
        beard: component({ full: { elements: [rect], hides: ['mouth'] } }),
        mouth: component({ open: { elements: [rect] } }),
      };

      rejects(
        components,
        '/components/hat/variants/hood/hides/0',
        'hides "beard", which hides components itself — chains are not allowed',
      );
      rejects(
        components,
        '/components/beard/variants/full/hides/0',
        'belongs to "beard", which is hidden itself — chains are not allowed',
      );
    });

    it('should reject a chain through an alias', () => {
      rejects(
        {
          hat: hat(['beardEcho']),
          beard: component({ full: { elements: [rect], hides: ['mouth'] } }),
          beardEcho: { extends: 'beard' },
          mouth: component({ open: { elements: [rect] } }),
        },
        '/components/hat/variants/hood/hides/0',
        'hides "beardEcho", which hides components itself — chains are not allowed',
      );
    });

    it('should accept several components hiding the same one', () => {
      const style = new Style(
        styleWith({ hat: hat(['beard']), scarf: hat(['beard']), beard }),
      );

      assert.equal(style.hidersOf('beard').length, 2);
    });
  });

  describe('colors', () => {
    it('should return colors as a Map', () => {
      const style = new Style(full);

      assert.ok(style.colors() instanceof Map);
      assert.equal(style.colors().size, 3);
    });

    it('should return color values', () => {
      const style = new Style(full);
      const skin = style.colors().get('skin');

      assert.ok(skin);
      assert.deepEqual(skin.values(), ['#f0c8a0', '#d4a574', '#8d5524']);
    });

    it('should return notEqualTo', () => {
      const style = new Style(full);
      const hair = style.colors().get('hair');

      assert.ok(hair);
      assert.deepEqual(hair.notEqualTo(), ['skin']);
    });

    it('should return contrastTo', () => {
      const style = new Style(full);
      const bg = style.colors().get('background');

      assert.ok(bg);
      assert.equal(bg.contrastTo(), 'skin');
    });

    it('should return minContrast', () => {
      const style = new Style(full);
      const hair = style.colors().get('hair');

      assert.ok(hair);
      assert.deepEqual(hair.minContrast(), { skin: 1.4 });
    });

    it('should return an empty minContrast when the field is unset', () => {
      const style = new Style(full);
      const skin = style.colors().get('skin');

      assert.ok(skin);
      assert.deepEqual(skin.minContrast(), {});
    });

    describe('derived', () => {
      const derived = (light, more = {}) => ({
        canvas: { width: 100, height: 100, elements: [] },
        colors: { icon: { values: ['#a43b38'] }, light, ...more },
      });
      const errorOf = (definition) => {
        try {
          new Style(definition);
        } catch (e) {
          assert.ok(e instanceof StyleValidationError);

          return e.details;
        }

        assert.fail('the definition passed');
      };

      it('should return the fields of a derived color', () => {
        const light = new Style(
          derived({
            derivedFrom: 'icon',
            toward: 'background',
            lightness: 0.5,
            chroma: 0.75,
          }),
        )
          .colors()
          .get('light');

        assert.equal(light.derivedFrom(), 'icon');
        assert.equal(light.toward(), 'background');
        assert.equal(light.lightness(), 0.5);
        assert.equal(light.chroma(), 0.75);
        assert.deepEqual(light.values(), []);
      });

      it('should keep the full chroma by default', () => {
        const style = new Style(derived({ derivedFrom: 'icon', lightness: 0 }));

        assert.equal(style.colors().get('light').chroma(), 1);
        assert.equal(style.colors().get('light').toward(), undefined);
        assert.equal(style.colors().get('icon').derivedFrom(), undefined);
      });

      it('should reject an unknown source and target', () => {
        assert.deepEqual(
          errorOf(derived({ derivedFrom: 'nothing', lightness: 0.5 })),
          [
            {
              instancePath: '/colors/light/derivedFrom',
              message: 'references unknown color "nothing"',
            },
          ],
        );
        assert.equal(
          errorOf(
            derived({ derivedFrom: 'icon', toward: 'nothing', lightness: 0.5 }),
          )[0].instancePath,
          '/colors/light/toward',
        );
      });

      it('should reject a chain', () => {
        const [detail] = errorOf(
          derived(
            { derivedFrom: 'icon', lightness: 0.5 },
            { lighter: { derivedFrom: 'light', lightness: 0.5 } },
          ),
        );

        assert.equal(detail.instancePath, '/colors/lighter/derivedFrom');
        assert.match(detail.message, /derived color "light"/);
      });

      it('should reject a color that derives from itself', () => {
        assert.match(
          errorOf(derived({ derivedFrom: 'light', lightness: 0.5 }))[0].message,
          /derived color "light"/,
        );
      });

      it('should accept background as a target without a palette', () => {
        assert.doesNotThrow(
          () =>
            new Style(
              derived({
                derivedFrom: 'icon',
                toward: 'background',
                lightness: 0.5,
              }),
            ),
        );
      });
    });

    it('should return empty Map when no colors', () => {
      const style = new Style(minimal);

      assert.equal(style.colors().size, 0);
    });

    it('should cache colors', () => {
      const style = new Style(full);

      assert.equal(style.colors(), style.colors());
    });
  });

  describe('animations', () => {
    const track = (keyframes) => ({
      duration: 1,
      tracks: { opacity: { keyframes } },
    });

    it('should report hasAnimations for canvas elements', () => {
      const style = new Style({
        canvas: {
          width: 100,
          height: 100,
          elements: [
            {
              type: 'element',
              name: 'g',
              animations: [track([{ at: 0, value: 1 }])],
            },
          ],
        },
      });

      assert.equal(style.hasAnimations(), true);
    });

    it('should report hasAnimations for nested variant elements', () => {
      const style = new Style({
        canvas: { width: 100, height: 100, elements: [] },
        components: {
          shape: {
            width: 20,
            height: 20,
            variants: {
              a: {
                elements: [
                  {
                    type: 'element',
                    name: 'g',
                    children: [
                      {
                        type: 'element',
                        name: 'rect',
                        animations: [track([{ at: 0, value: 1 }])],
                      },
                    ],
                  },
                ],
              },
            },
          },
        },
      });

      assert.equal(style.hasAnimations(), true);
    });

    it('should report no animations for static styles', () => {
      const style = new Style({
        canvas: { width: 100, height: 100, elements: [] },
      });

      assert.equal(style.hasAnimations(), false);
    });

    it('should reject keyframes out of order', () => {
      assert.throws(
        () =>
          new Style({
            canvas: {
              width: 100,
              height: 100,
              elements: [
                {
                  type: 'element',
                  name: 'g',
                  animations: [
                    track([
                      { at: 50, value: 1 },
                      { at: 20, value: 0 },
                    ]),
                  ],
                },
              ],
            },
          }),
        /greater than the previous keyframe/,
      );
    });

    it('should reject duplicate keyframe positions', () => {
      assert.throws(
        () =>
          new Style({
            canvas: {
              width: 100,
              height: 100,
              elements: [
                {
                  type: 'element',
                  name: 'g',
                  animations: [
                    track([
                      { at: 50, value: 1 },
                      { at: 50, value: 0 },
                    ]),
                  ],
                },
              ],
            },
          }),
        /greater than the previous keyframe/,
      );
    });
  });
});

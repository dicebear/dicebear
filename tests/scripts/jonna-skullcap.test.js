import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { Avatar, OptionsDescriptor, Style } from '@dicebear/core';
import { reactive, ref, toRaw } from 'vue';
import { useVariantWeights } from '../../apps/docs/.vitepress/theme/composables/useVariantWeights.ts';
import {
  hairChoices,
  hairPerson,
} from '../../apps/docs/.vitepress/theme/config/inclusiveAvatars.ts';
import {
  getPreviewRowSeeds,
  getStyleCardSeeds,
  getOgTileSeeds,
} from '../../apps/docs/.vitepress/theme/config/previewRowSeeds.ts';
import {
  styleCardOptions,
  teaserOptions,
} from '../../apps/docs/.vitepress/theme/utils/avatar/teaser.ts';

for (const name of ['jonna', 'jonna-kids']) {
  const { default: definition } = await import(
    `@dicebear/styles/${name}.json`,
    {
      with: { type: 'json' },
    }
  );
  const style = new Style(definition);
  const render = (seed, options = {}) =>
    new Avatar(style, { seed, ...options }).toJSON();

  test(`${name} renders independent skullcap, stripe and hair colors with accessories`, () => {
    const { svg, options } = render('Uri', {
      hairVariant: ['skullcap'],
      headwearColor: ['2364ab'],
      accentColor: ['fef6e4'],
      hairColor: ['4e2f18'],
      glassesProbability: 100,
      earringsProbability: 100,
      hearingAidProbability: 100,
    });

    assert.equal(options.hairVariant, 'skullcap');
    assert.match(svg, /href="#hair-skullcap-/);
    assert.match(svg, /fill="#2364ab"/);
    assert.match(svg, /stroke="#fef6e4"/);
    assert.match(svg, /fill="#4e2f18"/);
    for (const component of ['glasses', 'earrings', 'hearingAid']) {
      assert.ok(options[component + 'Variant'], component);
    }
  });

  test(`${name} preserves default seeded avatars with the skullcap available`, () => {
    const previous = structuredClone(definition);
    const variants = previous.components.hair.variants;
    assert.equal(variants.skullcap.weight, 0);
    delete variants.skullcap;
    const before = new Style(previous);
    const seeds = [
      ...getPreviewRowSeeds(name),
      ...Array.from({ length: 64 }, (_, i) => `review-${i}`),
    ];
    for (const seed of seeds) {
      assert.equal(
        render(seed).svg,
        new Avatar(before, { seed }).toString(),
        seed,
      );
    }
  });

  test(`${name} supports selecting the skullcap by tag`, () => {
    const tags = ['headwear', 'headwear:skullcap'];
    assert.equal(render('Milo', { tags }).options.hairVariant, 'skullcap');
  });

  test(`${name} lets the Playground toggle the skullcap on and reset it`, () => {
    const options = reactive({});
    const weights = Object.fromEntries(
      [...style.components().get('hair').variants()].map(([id, v]) => [
        id,
        v.weight(),
      ]),
    );
    const picker = useVariantWeights(
      options,
      ref('hair'),
      ref(Object.keys(weights)),
      ref(true),
      ref(weights),
    );
    assert.equal(picker.variantWeights.value.skullcap, undefined);
    picker.toggleVariant('skullcap');
    assert.equal(options.hairVariant.skullcap, 1);
    picker.toggleVariant('skullcap');
    assert.equal(options.hairVariant, undefined);
    picker.selectNone();
    picker.toggleVariant('skullcap');
    assert.equal(render('Eli', toRaw(options)).options.hairVariant, 'skullcap');
  });

  test(`${name} offers a dedicated skullcap preset without changing Head Coverings`, () => {
    const variants = new OptionsDescriptor(style).toJSON().hairVariant.values;
    const choices = hairChoices(name);
    assert.ok(choices.some(({ variant }) => variant === 'skullcap'));
    for (const { variant } of choices) {
      const { seed, options } = hairPerson(name, variant);
      assert.ok(variants.includes(variant), variant);
      assert.equal(render(seed, options).options.hairVariant, variant);
    }

    const file = new URL(
      `../../apps/docs/.vitepress/theme/presets/${name}.json`,
      import.meta.url,
    );
    const { presets } = JSON.parse(readFileSync(file, 'utf8'));
    const preset = (id) => presets.find((p) => p.id === id).options;
    assert.deepEqual(preset('skullcap').hairVariant, ['skullcap']);
    assert.equal(
      render('Kai', preset('skullcap')).options.hairVariant,
      'skullcap',
    );
    assert.deepEqual(preset('head-coverings').hairVariant, [
      'headscarf',
      'turban',
      'headwrap',
    ]);
  });

  test(`${name} displays the skullcap on style, catalog and social cards`, () => {
    for (const getSeeds of [getStyleCardSeeds, getOgTileSeeds]) {
      const variants = getSeeds(name).map(
        (seed, index) =>
          render(seed, teaserOptions(styleCardOptions(name, seed, index)))
            .options.hairVariant,
      );
      assert.equal(variants[0], 'skullcap');
      assert.ok(!variants.slice(1).includes('skullcap'));
    }
  });
}

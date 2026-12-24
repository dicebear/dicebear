import { Avatar, Style } from '@dicebear/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createColorGraph, findCycle } from '@shared/colorCycles';
import type { ColorDerivation, ColorGroupSettings } from '@shared/types';
import { importDefinition } from '../import/importDefinition';
import type { DefinitionColors } from '../types';
import { createExportDefinition } from './createExportDefinition';
import { prepareExport } from './prepareExport';
import { setUpFile } from './testFile';

vi.mock('./createTemplateString', () => ({ createTemplateString: async () => '' }));
vi.mock('../utils/postProgress', () => ({ postProgress: async () => {} }));
vi.mock('../import/createThumbnail', () => ({ createThumbnail: async () => {} }));
vi.mock('../import/createGuide', () => ({ createGuide: async () => null }));

const PALETTES = {
  background: { values: ['#def8e8', '#e3e8fe'] },
  icon: { values: ['#a43b38', '#1034b1'] },
  iconDark: { values: ['#111111'] },
  iconLight: { values: ['#cccccc'] },
};

const derive = (patch: Partial<ColorDerivation> = {}): Partial<ColorGroupSettings> => ({
  derivation: { derivedFrom: 'icon', toward: null, lightness: 0.5, chroma: 1, ...patch },
});

/** Writes the settings of color groups, and of the frame, the way the panel stores them. */
function store(frame: FrameNode, groups: Record<string, unknown>, background = 'background') {
  frame.setPluginData('settings', JSON.stringify({ backgroundColorGroupName: background }));

  for (const [group, settings] of Object.entries(groups)) {
    frame.setPluginData(`colors/${group}/settings`, JSON.stringify(settings));
  }
}

async function exportColors(frame: FrameNode) {
  const warnings: string[] = [];
  const definition = await createExportDefinition(await prepareExport(frame), (message) => warnings.push(message));

  return { colors: JSON.parse(definition).colors as DefinitionColors, warnings };
}

/** Loads colors the way the core does, on a canvas with one layer per color. */
function renders(colors: DefinitionColors, seed = 'test') {
  const style = new Style({
    canvas: {
      width: 1,
      height: 1,
      elements: Object.keys(colors).map((name) => ({
        type: 'element',
        name: 'rect',
        attributes: { fill: { type: 'color', name } },
      })),
    },
    colors,
  } as never);

  return () => new Avatar(style, { seed }).toString();
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the export of a calculated color', () => {
  it('holds the calculation in place of the color styles and the rules', async () => {
    const { frame } = setUpFile(PALETTES, ['icon', 'iconDark', 'iconLight']);

    store(frame, {
      iconDark: derive({ lightness: -0.25 }),
      iconLight: {
        ...derive({ toward: 'background', chroma: 0.75 }),
        notEqualTo: { icon: true },
        contrastTo: 'icon',
        minContrast: { icon: 2 },
      },
    });

    const { colors, warnings } = await exportColors(frame);

    expect(JSON.stringify(colors)).toBe(
      JSON.stringify({
        background: PALETTES.background,
        icon: PALETTES.icon,
        iconDark: { derivedFrom: 'icon', lightness: -0.25 },
        iconLight: { derivedFrom: 'icon', toward: 'background', lightness: 0.5, chroma: 0.75 },
      }),
    );
    expect(warnings).toEqual([]);
    expect(renders(colors)).not.toThrow();
  });

  it('takes the groups along that no layer uses', async () => {
    const { frame } = setUpFile(PALETTES, ['iconLight']);

    store(frame, { iconLight: derive({ toward: 'iconDark' }) });

    expect(Object.keys((await exportColors(frame)).colors)).toEqual(['background', 'icon', 'iconDark', 'iconLight']);

    // Without the calculation nothing needs them.
    store(frame, { iconLight: {} });

    expect(Object.keys((await exportColors(frame)).colors)).toEqual(['background', 'iconLight']);
  });

  it('can go toward a background the style does not have', async () => {
    const { frame } = setUpFile({ icon: PALETTES.icon, iconLight: PALETTES.iconLight }, ['iconLight']);

    store(frame, { iconLight: derive({ toward: 'background' }) }, '');

    const { colors, warnings } = await exportColors(frame);

    expect(colors.iconLight).toEqual({ derivedFrom: 'icon', toward: 'background', lightness: 0.5 });
    expect(warnings).toEqual([]);
    expect(renders({ icon: colors.icon, iconLight: colors.iconLight })).not.toThrow();
  });

  it('works for the background, under its own name and as another palette', async () => {
    const { frame } = setUpFile(PALETTES, ['icon']);

    store(frame, { background: derive({ lightness: 0.9 }) });

    expect((await exportColors(frame)).colors).toEqual({
      background: { derivedFrom: 'icon', lightness: 0.9 },
      icon: PALETTES.icon,
    });

    store(frame, { iconLight: derive({ lightness: 0.8 }) }, 'iconLight');

    const { colors, warnings } = await exportColors(frame);

    expect(colors).toEqual({ background: { derivedFrom: 'icon', lightness: 0.8 }, icon: PALETTES.icon });
    expect(warnings).toEqual([]);
  });

  it.each([
    ['a group that is gone', { iconLight: derive({ derivedFrom: 'gone' }) }, 'gone is not a color group'],
    ['a target that is gone', { iconLight: derive({ toward: 'gone' }) }, 'gone is not a color group'],
    ['an inherited name', { iconLight: derive({ derivedFrom: 'constructor' }) }, 'constructor is not a color group'],
    ['itself', { iconLight: derive({ derivedFrom: 'iconLight' }) }, 'iconLight is this group itself'],
    ['a chain', { icon: derive({ derivedFrom: 'iconDark' }), iconLight: derive() }, 'icon is calculated from another'],
  ])('falls back to the color styles for %s and says so', async (_, settings, message) => {
    const { frame } = setUpFile(PALETTES, ['icon', 'iconLight']);

    store(frame, settings);

    const { colors, warnings } = await exportColors(frame);

    expect(colors.iconLight).toEqual(PALETTES.iconLight);
    expect(warnings).toEqual([expect.stringContaining(message)]);
    expect(renders(colors)).not.toThrow();
  });

  it('keeps stored numbers within the schema and ignores what is not a calculation', async () => {
    const { frame } = setUpFile(PALETTES, ['icon', 'iconLight']);
    const exported = async (derivation: unknown) => {
      store(frame, { iconLight: { derivation } });

      return (await exportColors(frame)).colors.iconLight;
    };

    expect(await exported({ derivedFrom: 'icon', lightness: -3, chroma: 9 })).toEqual({
      derivedFrom: 'icon',
      lightness: -1,
      chroma: 2,
    });
    expect(await exported({ derivedFrom: 'icon', toward: 'background', lightness: -0.5 })).toEqual({
      derivedFrom: 'icon',
      toward: 'background',
      lightness: 0,
    });

    for (const stored of [undefined, null, 'icon', {}, { derivedFrom: 'icon' }, { derivedFrom: '', lightness: 1 }]) {
      expect(await exported(stored)).toEqual(PALETTES.iconLight);
    }
  });

  it('reports a circle through a calculated color', async () => {
    const { frame } = setUpFile(PALETTES, ['icon', 'iconLight']);

    store(frame, { icon: { minContrast: { iconLight: 2 } }, iconLight: derive() });

    const { colors, warnings } = await exportColors(frame);

    expect(warnings).toEqual([expect.stringMatching(/in a circle \(icon → iconLight → icon\)/)]);
    expect(renders(colors)).toThrow();
  });
});

// Whatever a file holds, the exported colors have to load, and the warning
// about a circle has to say the same as the core.
describe('random settings', () => {
  it('agree with the core', async () => {
    const names = ['a', 'b', 'c', 'd', 'background'];
    let seed = 7;
    const random = () => (seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
    const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
    const seen = { circles: 0, derived: 0, problems: 0, derivedBackgrounds: 0 };

    for (let run = 0; run < 600; run++) {
      const present = names.filter((name) => name !== 'background' || random() < 0.6);
      const { frame } = setUpFile(
        Object.fromEntries(present.map((name) => [name, { values: ['#204060', '#f0e0d0'] }])),
        present.filter(() => random() < 0.6),
      );

      store(
        frame,
        Object.fromEntries(
          present.map((name) => [
            name,
            {
              contrastTo: random() < 0.15 ? pick(names) : null,
              notEqualTo: random() < 0.15 ? { [pick(names)]: true } : {},
              minContrast: random() < 0.15 ? { [pick(names)]: 2 } : {},
              derivation:
                random() < 0.35
                  ? {
                      derivedFrom: pick(names),
                      toward: random() < 0.5 ? pick(names) : null,
                      lightness: 0.5,
                      chroma: 1,
                    }
                  : null,
            },
          ]),
        ),
        pick(['', ...present]),
      );

      const { colors = {}, warnings } = await exportColors(frame);

      if (Object.keys(colors).length === 0) {
        continue;
      }

      let throws = false;
      const render = renders(colors, String(run));

      try {
        render();
      } catch {
        throws = true;
      }

      const cycle = findCycle(createColorGraph(await prepareExport(frame)));

      expect([run, cycle !== null]).toEqual([run, throws]);
      expect(warnings.some((warning) => warning.includes('in a circle'))).toBe(throws);
      seen.circles += Number(throws);
      seen.derived += Number(Object.values(colors).some((color) => 'derivedFrom' in color));
      seen.derivedBackgrounds += Number('background' in colors && 'derivedFrom' in colors.background);
      seen.problems += Number(warnings.some((warning) => warning.includes('cannot be calculated')));
    }

    // Enough of each kind to mean something.
    for (const count of Object.values(seen)) {
      expect(count).toBeGreaterThan(25);
    }
  });
});

describe('the import of a calculated color', () => {
  const COLORS: DefinitionColors = {
    background: { values: ['#def8e8'] },
    icon: { values: ['#a43b38', '#1034b1'] },
    iconDark: { derivedFrom: 'icon', lightness: -0.25 },
    iconLight: { derivedFrom: 'icon', toward: 'background', lightness: 0.5, chroma: 0.75 },
  };

  async function runImport(colors: DefinitionColors, derivedColors: Record<string, string>, used: string[]) {
    const file = setUpFile(PALETTES, used);
    const { getLocalPaintStylesAsync } = figma;

    figma.getLocalPaintStylesAsync = async () => [];

    const warnings = await importDefinition(
      {
        canvas: {
          elements: used.map((name) => ({
            type: 'element',
            name: 'rect',
            attributes: { fill: { type: 'color', name } },
          })),
          width: 100,
          height: 100,
        },
        colors,
      } as never,
      'Test',
      {},
      derivedColors,
    );

    figma.getLocalPaintStylesAsync = getLocalPaintStylesAsync;

    return { ...file, warnings: warnings.filter((warning) => warning.startsWith('palette')) };
  }

  it('survives an import and an export', async () => {
    const { frame } = await runImport(COLORS, {}, ['icon', 'iconDark', 'iconLight']);

    expect(JSON.stringify((await exportColors(frame)).colors)).toBe(
      JSON.stringify({ ...COLORS, background: PALETTES.background }),
    );
  });

  it('creates one color style for the layers, in the calculated color', async () => {
    const { created } = await runImport(COLORS, { iconDark: '#5e0c10', iconLight: '#c7807a' }, ['icon']);

    expect(created.map((style) => [style.name, style.paints])).toEqual([
      ['background/01 def8e8', [{ type: 'SOLID', hex: '#def8e8' }]],
      ['icon/01 a43b38', [{ type: 'SOLID', hex: '#a43b38' }]],
      ['icon/02 1034b1', [{ type: 'SOLID', hex: '#1034b1' }]],
      ['iconDark/01 5e0c10', [{ type: 'SOLID', hex: '#5e0c10' }]],
      ['iconLight/01 c7807a', [{ type: 'SOLID', hex: '#c7807a' }]],
    ]);
  });

  it('takes the color of the source when the renderer gave none', async () => {
    const { created } = await runImport(COLORS, {}, ['icon']);

    expect(created.map((style) => style.name)).toContain('iconLight/01 a43b38');
  });

  it('only warns about groups the export will leave out', async () => {
    expect((await runImport(COLORS, {}, ['iconLight'])).warnings).toEqual([
      expect.stringContaining('palette "iconDark" is not used'),
    ]);
    expect((await runImport(COLORS, {}, [])).warnings).toHaveLength(3);

    const towardDark = { ...PALETTES, iconLight: { derivedFrom: 'icon', toward: 'iconDark', lightness: 0.5 } };

    expect((await runImport(towardDark, {}, ['iconLight'])).warnings).toEqual([]);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { importDefinition } from '../import/importDefinition';
import { fromDefinitionConstraints } from '../settings/colorConstraints';
import type { DefinitionColors } from '../types';
import { createExportDefinition } from './createExportDefinition';
import { prepareExport } from './prepareExport';

// The element trees and the pages an import adds are not what this file is
// about.
vi.mock('./createTemplateString', () => ({ createTemplateString: async () => '' }));
vi.mock('../utils/postProgress', () => ({ postProgress: async () => {} }));
vi.mock('../import/createThumbnail', () => ({ createThumbnail: async () => {} }));
vi.mock('../import/createGuide', () => ({ createGuide: async () => null }));

const DEFINITION_COLORS: DefinitionColors = {
  background: { values: ['#ffffff'] },
  hair: {
    notEqualTo: ['skin'],
    contrastTo: 'background',
    minContrast: { background: 2, shirt: 4.5, skin: 1.4 },
    values: ['#241d22', '#b48c50'],
  },
  shirt: { values: ['#9b3025'] },
  skin: { values: ['#f4d7c3', '#3b2219'] },
};

/** A frame with one layer per color group in `layers`, with the palettes of `colors` as paint styles. */
function setUpFile(colors: DefinitionColors, layers: string[]) {
  const data = new Map<string, string>();
  const styles = Object.entries(colors).flatMap(([group, { values }]) =>
    values.map((hex, index) => ({
      id: `${group}-${index}`,
      name: `${group}/0${index + 1} ${hex.slice(1)}`,
      remote: false,
      paints: [
        {
          type: 'SOLID',
          opacity: 1,
          color: {
            r: parseInt(hex.slice(1, 3), 16) / 255,
            g: parseInt(hex.slice(3, 5), 16) / 255,
            b: parseInt(hex.slice(5, 7), 16) / 255,
          },
        },
      ],
    })),
  );
  const nodes = layers.map((group) => ({ type: 'RECTANGLE', fillStyleId: `${group}-0` }));
  const frame = {
    id: 'frame',
    width: 100,
    getPluginData: (key: string) => data.get(key) ?? '',
    setPluginData: (key: string, value: string) => data.set(key, value),
    findAll: (match: (node: unknown) => boolean) => nodes.filter(match),
    resize: () => {},
    findOne: () => null,
    setFillStyleIdAsync: async () => {},
  } as unknown as FrameNode;

  const page = () => ({ appendChild: () => {}, remove: () => {}, children: [] });

  vi.stubGlobal('figma', {
    commitUndo: () => {},
    notify: () => {},
    createFrame: () => frame,
    createPage: page,
    createPaintStyle: () => ({ name: '', paints: [] }),
    setCurrentPageAsync: async () => {},
    util: { solidPaint: () => ({}) },
    viewport: { scrollAndZoomIntoView: () => {} },
    group: () => ({}),
    loadAllPagesAsync: async () => {},
    getLocalPaintStylesAsync: async () => styles,
    getStyleByIdAsync: async (id: string) => styles.find((style) => style.id === id),
    getNodeByIdAsync: async () => frame,
    root: { children: [], findAllWithCriteria: () => [], insertChild: () => {}, setPluginData: () => {} },
  });

  frame.setPluginData('settings', JSON.stringify({ backgroundColorGroupName: 'background' }));

  return frame;
}

async function exportColors(frame: FrameNode, warn?: (message: string) => void): Promise<DefinitionColors> {
  return JSON.parse(await createExportDefinition(await prepareExport(frame), warn)).colors;
}

describe('color constraints through an import and an export', () => {
  let frame: FrameNode;

  beforeEach(() => {
    frame = setUpFile(DEFINITION_COLORS, ['skin', 'hair', 'shirt']);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Runs the import on an empty canvas. The palettes only exist for the export after it. */
  const importConstraints = async () => {
    const { getLocalPaintStylesAsync } = figma;

    figma.getLocalPaintStylesAsync = async () => [];
    await importDefinition(
      { canvas: { elements: [], width: 100, height: 100 }, colors: DEFINITION_COLORS } as never,
      'Test',
      {},
    );
    figma.getLocalPaintStylesAsync = getLocalPaintStylesAsync;
  };

  it('come back as they were', async () => {
    await importConstraints();

    expect(JSON.stringify(await exportColors(frame), null, 2)).toBe(JSON.stringify(DEFINITION_COLORS, null, 2));
  });

  it('are absent from a file without any', async () => {
    const colors = await exportColors(frame);

    for (const group of Object.values(colors)) {
      expect(Object.keys(group)).toEqual(['values']);
    }
  });

  it('lose a reference to a group that no layer uses', async () => {
    frame = setUpFile(DEFINITION_COLORS, ['skin', 'hair']);
    await importConstraints();

    expect((await exportColors(frame)).hair.minContrast).toEqual({ background: 2, skin: 1.4 });
  });

  it('are read from a file that holds no usable minimums', async () => {
    for (const stored of [undefined, null, 'skin', 2]) {
      frame.setPluginData('colors/hair/settings', JSON.stringify({ notEqualTo: {}, minContrast: stored }));

      const data = await prepareExport(frame);

      expect(data.colors.hair.settings.minContrast).toEqual({});
      expect('minContrast' in (await exportColors(frame)).hair).toBe(false);
    }
  });

  it('keep the rules of a background that no layer uses', async () => {
    const rules = { notEqualTo: ['hair'], contrastTo: 'shirt', minContrast: { skin: 2 } };

    frame.setPluginData('colors/background/settings', JSON.stringify(fromDefinitionConstraints(rules)));

    const { values, ...background } = (await exportColors(frame)).background;

    expect(background).toEqual(rules);
    expect(values).toEqual(['#ffffff']);
  });

  it('leave the rules of another palette that serves as the background with that palette', async () => {
    frame.setPluginData('settings', JSON.stringify({ backgroundColorGroupName: 'shirt' }));
    frame.setPluginData(
      'colors/shirt/settings',
      JSON.stringify(fromDefinitionConstraints({ notEqualTo: ['background'], minContrast: { skin: 2 } })),
    );

    const colors = await exportColors(frame);

    expect(colors.background).toEqual({ values: ['#9b3025'] });
    expect(colors.shirt.minContrast).toEqual({ skin: 2 });
  });

  it('are reported when they go in a circle', async () => {
    const warnings: string[] = [];

    frame.setPluginData(
      'colors/hair/settings',
      JSON.stringify(fromDefinitionConstraints({ minContrast: { skin: 2 } })),
    );
    frame.setPluginData('colors/skin/settings', JSON.stringify(fromDefinitionConstraints({ notEqualTo: ['hair'] })));
    await exportColors(frame, (message) => warnings.push(message));

    expect(warnings).toEqual([expect.stringMatching(/in a circle \((hair → skin → hair|skin → hair → skin)\)/)]);
  });

  it('are not reported without a circle', async () => {
    const warnings: string[] = [];

    await importConstraints();
    await exportColors(frame, (message) => warnings.push(message));

    expect(warnings).toEqual([]);
  });
});

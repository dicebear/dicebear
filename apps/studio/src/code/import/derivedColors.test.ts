import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DefinitionFile } from '../types';
import { applyColorPicks } from './createThumbnail';
import { paletteValues } from './paletteValues';
import { createDefinitionSerializer } from './serializeDefinition';

describe('paletteValues', () => {
  const colors = {
    icon: { values: ['#a43b38', '#1034b1'] },
    iconLight: { derivedFrom: 'icon', lightness: 0.5 },
    constructor: { derivedFrom: 'icon', lightness: 0.5 },
    chain: { derivedFrom: 'iconLight', lightness: 0.5 },
  };

  it('are the values of a palette and the one color of a calculated group', () => {
    expect(paletteValues(colors, 'icon', {})).toEqual(['#a43b38', '#1034b1']);
    expect(paletteValues(colors, 'iconLight', { iconLight: '#c7807a' })).toEqual(['#c7807a']);
    expect(paletteValues(colors, 'unknown', {})).toEqual([]);
    expect(paletteValues(undefined, 'icon', {})).toEqual([]);
  });

  it('fall back to the source, also for the name of an inherited member', () => {
    expect(paletteValues(colors, 'iconLight', {})).toEqual(['#a43b38']);
    expect(paletteValues(colors, 'constructor', {})).toEqual(['#a43b38']);
    expect(paletteValues(colors, 'chain', {})).toEqual(['#000000']);
  });
});

describe('a gradient stop in a calculated color', () => {
  it('takes the calculated color', () => {
    const definition = {
      canvas: { width: 10, height: 10, elements: [] },
      colors: { icon: { values: ['#a43b38'] }, iconLight: { derivedFrom: 'icon', lightness: 0.5 } },
    } as DefinitionFile;
    const serializer = createDefinitionSerializer(definition, () => {}, { iconLight: '#c7807a' });
    const stop = {
      type: 'element',
      name: 'stop',
      attributes: { offset: '0', 'stop-color': { type: 'color', name: 'iconLight' } },
    };
    const gradient = { type: 'element', name: 'linearGradient', attributes: { id: 'a' }, children: [stop] };

    const rect = { type: 'element', name: 'rect', attributes: { width: '10', height: '10', fill: 'url(#a)' } };

    expect(serializer.serialize([gradient, rect] as never, 10, 10, 'canvas').svg).toContain('stop-color="#c7807a"');
  });
});

describe('the sample avatars of the thumbnail', () => {
  beforeEach(() => {
    vi.stubGlobal('figma', { util: { solidPaint: (hex: string) => ({ type: 'SOLID', hex }) } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** A layer that remembers whether it got a color style or a plain color. */
  const layer = (style: string) => ({
    fillStyleId: style,
    strokeStyleId: style,
    fills: null as unknown,
    strokes: null as unknown,
    async setFillStyleIdAsync(id: string) {
      this.fillStyleId = id;
    },
    async setStrokeStyleIdAsync(id: string) {
      this.strokeStyleId = id;
    },
  });

  it('get the calculated color as a plain color and a palette color as a style', async () => {
    const icon = layer('icon-1');
    const light = layer('light-1');
    const other = layer('other');
    const root = { findAll: () => [icon, light, other] };

    await applyColorPicks(
      root as never,
      { iconColor: ['#1034b1'], iconLightColor: ['#8a9be0'] },
      {
        paintStylesByGroup: new Map([
          [
            'icon',
            [
              { id: 'icon-1', name: 'icon/01 a43b38' },
              { id: 'icon-2', name: 'icon/02 1034b1' },
            ],
          ],
          ['iconLight', [{ id: 'light-1', name: 'iconLight/01 c7807a' }]],
        ]) as never,
        derivedGroups: new Set(['iconLight']),
      },
    );

    expect([icon.fillStyleId, icon.strokeStyleId, icon.fills]).toEqual(['icon-2', 'icon-2', null]);
    expect([light.fills, light.strokes]).toEqual([
      [{ type: 'SOLID', hex: '#8a9be0' }],
      [{ type: 'SOLID', hex: '#8a9be0' }],
    ]);
    expect([other.fillStyleId, other.fills]).toEqual(['other', null]);
  });

  it('get the calculated color when no palette color changes', async () => {
    const light = layer('light-1');

    await applyColorPicks(
      { findAll: () => [light] } as never,
      { iconLightColor: ['#8a9be0'] },
      {
        paintStylesByGroup: new Map([['iconLight', [{ id: 'light-1', name: 'iconLight/01 c7807a' }]]]) as never,
        derivedGroups: new Set(['iconLight']),
      },
    );

    expect(light.fills).toEqual([{ type: 'SOLID', hex: '#8a9be0' }]);
  });
});

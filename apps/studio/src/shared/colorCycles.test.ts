import { Avatar, Style } from '@dicebear/core';
import { describe, expect, it } from 'vitest';
import { closesCycle, createColorGraph, findCycle, findPath } from './colorCycles';
import type { ColorGroupSettings, ExportColorGroup, ExportData } from './types';

const group = (patch: Partial<ColorGroupSettings> = {}, isUsedByComponents = true): ExportColorGroup => ({
  settings: { notEqualTo: {}, contrastTo: null, minContrast: {}, derivation: null, ...patch },
  isUsedByComponents,
  collection: {},
});

const data = (colors: Record<string, ExportColorGroup>, backgroundColorGroupName = ''): ExportData => ({
  frame: { id: 'frame', settings: { backgroundColorGroupName } as ExportData['frame']['settings'] },
  components: {},
  colors,
});

describe('createColorGraph', () => {
  it('collects the references of all three rules', () => {
    const graph = createColorGraph(
      data({
        hair: group({
          contrastTo: 'skin',
          notEqualTo: { shirt: true, hat: false },
          minContrast: { background: 2, a: 1 },
        }),
        skin: group({ contrastTo: '' }),
      }),
    );

    expect([...graph]).toEqual([
      ['hair', ['skin', 'shirt', 'background']],
      ['skin', []],
    ]);
  });

  it('leaves out groups whose rules are not exported', () => {
    const colors = {
      unused: group({ contrastTo: 'skin' }, false),
      background: group({ contrastTo: 'skin' }, false),
      skin: group(),
    };

    expect([...createColorGraph(data(colors)).keys()]).toEqual(['skin']);
    expect([...createColorGraph(data(colors, 'background')).keys()]).toEqual(['background', 'skin']);
    expect([...createColorGraph(data(colors, 'unused')).keys()]).toEqual(['skin']);
  });
});

describe('circles', () => {
  const graph = createColorGraph(
    data({
      hair: group({ minContrast: { skin: 1.4 } }),
      beard: group({ notEqualTo: { hair: true } }),
      skin: group({ contrastTo: 'background' }),
      shirt: group(),
      background: group(),
    }),
  );

  it('finds the way from one group to another', () => {
    expect(findPath(graph, 'beard', 'background')).toEqual(['beard', 'hair', 'skin', 'background']);
    expect(findPath(graph, 'background', 'beard')).toBeNull();
    expect(findPath(graph, 'nothing', 'skin')).toBeNull();
  });

  it('knows which references would close one', () => {
    expect(closesCycle(graph, 'skin', 'hair')).toBe(true);
    expect(closesCycle(graph, 'skin', 'beard')).toBe(true);
    expect(closesCycle(graph, 'skin', 'skin')).toBe(true);
    expect(closesCycle(graph, 'skin', 'shirt')).toBe(false);
    expect(closesCycle(graph, 'hair', 'skin')).toBe(false);
    expect(closesCycle(graph, 'beard', 'background')).toBe(false);
  });

  it('reports none in a graph without one', () => {
    expect(findCycle(graph)).toBeNull();
  });

  it('reports a circle, also behind a group that is not part of it', () => {
    const circle = createColorGraph(
      data({
        hat: group({ contrastTo: 'hair' }),
        hair: group({ minContrast: { skin: 1.4 } }),
        skin: group({ notEqualTo: { hair: true } }),
      }),
    );

    expect(findCycle(circle)).toEqual(['hair', 'skin', 'hair']);
    expect(findCycle(createColorGraph(data({ a: group({ contrastTo: 'a' }) })))).toEqual(['a', 'a']);
  });

  // The panel and the warning are only worth something when they agree with
  // the core, so this compares both on many random sets of rules.
  it('agrees with the core', () => {
    const names = ['a', 'b', 'c', 'background'];
    let seed = 42;
    let circles = 0;
    const random = () => (seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;

    for (let i = 0; i < 400; i++) {
      const colors = Object.fromEntries(
        names.map((name) => {
          const others = names.filter(() => random() < 0.15);
          const settings: ColorGroupSettings = {
            contrastTo: random() < 0.12 ? names[Math.floor(random() * 4)] : null,
            notEqualTo: Object.fromEntries(others.slice(0, 1).map((other) => [other, true])),
            minContrast: Object.fromEntries(others.slice(1).map((other) => [other, 1.4])),
            derivation: null,
          };

          return [name, group(settings)];
        }),
      );
      const style = new Style({
        canvas: {
          width: 1,
          height: 1,
          elements: names.map((name) => ({
            type: 'element',
            name: 'rect',
            attributes: { fill: { type: 'color', name } },
          })),
        },
        colors: Object.fromEntries(
          names.map((name) => {
            const { contrastTo, notEqualTo, minContrast } = colors[name].settings;

            return [
              name,
              {
                values: ['#000000', '#ffffff'],
                ...(contrastTo ? { contrastTo } : {}),
                notEqualTo: Object.keys(notEqualTo),
                ...(Object.keys(minContrast).length > 0 ? { minContrast } : {}),
              },
            ];
          }),
        ),
      } as never);

      let throws = false;

      try {
        new Avatar(style, { seed: String(i) }).toString();
      } catch {
        throws = true;
      }

      expect(findCycle(createColorGraph(data(colors))) !== null).toBe(throws);
      circles += Number(throws);
    }

    expect(circles).toBeGreaterThan(50);
    expect(circles).toBeLessThan(350);
  });
});

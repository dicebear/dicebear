import { vi } from 'vitest';

/**
 * Stubs `figma` with a frame that has one layer per color group in `layers` and
 * the palettes of `colors` as paint styles. `created` lists the styles an
 * import adds.
 */
export function setUpFile(colors: Record<string, { values: string[] }>, layers: string[]) {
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

  const created: { id: string; name: string; paints: unknown[] }[] = [];
  const page = () => ({ appendChild: () => {}, remove: () => {}, children: [] });

  vi.stubGlobal('figma', {
    commitUndo: () => {},
    notify: () => {},
    createFrame: () => frame,
    createPage: page,
    createPaintStyle: () => {
      const style = { id: `created-${created.length}`, name: '', paints: [] };

      created.push(style);

      return style;
    },
    setCurrentPageAsync: async () => {},
    util: { solidPaint: (hex: string) => ({ type: 'SOLID', hex }) },
    viewport: { scrollAndZoomIntoView: () => {} },
    group: () => ({}),
    loadAllPagesAsync: async () => {},
    getLocalPaintStylesAsync: async () => styles,
    getStyleByIdAsync: async (id: string) => styles.find((style) => style.id === id),
    getNodeByIdAsync: async () => frame,
    root: { children: [], findAllWithCriteria: () => [], insertChild: () => {}, setPluginData: () => {} },
  });

  frame.setPluginData('settings', JSON.stringify({ backgroundColorGroupName: 'background' }));

  return { frame, created };
}

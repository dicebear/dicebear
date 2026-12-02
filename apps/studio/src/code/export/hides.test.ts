import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fromDefinitionComponent } from '../settings/fromDefinitionComponent';
import { setComponentGroupSettings } from '../settings/setComponentGroupSettings';
import type { DefinitionComponentBase, DefinitionComponents } from '../types';
import { createExportDefinition } from './createExportDefinition';
import { prepareExport } from './prepareExport';

// The element trees are not what this file is about.
vi.mock('./createTemplateString', () => ({ createTemplateString: async () => '' }));
vi.mock('../utils/postProgress', () => ({ postProgress: async () => {} }));

const variant = (patch: Partial<DefinitionComponentBase['variants'][string]> = {}) => ({ elements: [], ...patch });

const DEFINITION_COMPONENTS: DefinitionComponents = {
  beard: { width: 10, height: 10, variants: { full: variant(), none: variant() } },
  ear: { width: 10, height: 10, variants: { round: variant() } },
  leftEar: { extends: 'ear' },
  top: {
    width: 10,
    height: 10,
    variants: {
      hijab: variant({ tags: ['headwear:headscarf'], hides: ['beard', 'leftEar'] }),
      short: variant(),
    },
  },
};

/**
 * A file with a component per variant of `definition` and an instance of each
 * group on the avatar frame. An alias is an instance renamed to it.
 */
function setUpFile(definition: DefinitionComponents) {
  const data = new Map<string, string>();
  const components: Record<string, unknown>[] = [];
  const instances: Record<string, unknown>[] = [];

  for (const [group, entry] of Object.entries(definition)) {
    const source = 'extends' in entry ? entry.extends : group;

    if (!('extends' in entry)) {
      for (const name of Object.keys(entry.variants)) {
        components.push({
          id: `${group}/${name}`,
          name: `${group}/${name}`,
          type: 'COMPONENT',
          parent: { type: 'PAGE' },
          remote: false,
          visible: true,
          children: [{}],
          width: entry.width,
          height: entry.height,
          findAll: () => [],
        });
      }
    }

    instances.push({
      id: `instance/${group}`,
      type: 'INSTANCE',
      name: group,
      fillStyleId: '',
      getMainComponentAsync: async () => components.find(({ name }) => String(name).startsWith(`${source}/`)),
    });
  }

  const frame = {
    id: 'frame',
    width: 100,
    getPluginData: (key: string) => data.get(key) ?? '',
    setPluginData: (key: string, value: string) => data.set(key, value),
    findAll: (match: (node: unknown) => boolean) => instances.filter(match),
  } as unknown as FrameNode;

  vi.stubGlobal('figma', {
    loadAllPagesAsync: async () => {},
    getLocalPaintStylesAsync: async () => [],
    getNodeByIdAsync: async (id: string) => components.find((component) => component.id === id) ?? frame,
    root: { findAllWithCriteria: () => components },
  });

  return frame;
}

/** Writes the settings of every base component as the import does. */
function importSettings(frame: FrameNode, definition: DefinitionComponents) {
  for (const [group, entry] of Object.entries(definition)) {
    if (!('extends' in entry)) {
      setComponentGroupSettings(frame, group, fromDefinitionComponent(entry, Object.keys(entry.variants)));
    }
  }
}

async function exportComponents(frame: FrameNode, warn?: (message: string) => void): Promise<DefinitionComponents> {
  return JSON.parse(await createExportDefinition(await prepareExport(frame), warn)).components;
}

/** The `hides` of a variant in an export, or undefined. */
function hidesOf(components: DefinitionComponents, group: string, name: string): string[] | undefined {
  return (components[group] as DefinitionComponentBase).variants[name].hides;
}

/** Stores the lists of hidden groups of `group` without touching its other settings. */
function storeHides(frame: FrameNode, group: string, hides: unknown) {
  const stored = JSON.parse(frame.getPluginData(`components/${group}/settings`) || '{}');

  frame.setPluginData(`components/${group}/settings`, JSON.stringify({ ...stored, hides }));
}

describe('hidden groups through an import and an export', () => {
  let frame: FrameNode;

  beforeEach(() => {
    frame = setUpFile(DEFINITION_COMPONENTS);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('come back as they were', async () => {
    importSettings(frame, DEFINITION_COMPONENTS);

    expect(await exportComponents(frame)).toEqual(DEFINITION_COMPONENTS);
  });

  it('are absent from a file without any', async () => {
    const components = await exportComponents(frame);

    for (const [group, name] of [
      ['beard', 'full'],
      ['top', 'hijab'],
      ['top', 'short'],
    ]) {
      expect(hidesOf(components, group, name)).toBeUndefined();
    }
  });

  it('are written only for a variant that hides something', async () => {
    importSettings(frame, DEFINITION_COMPONENTS);
    storeHides(frame, 'top', { hijab: ['beard'], short: [] });

    const components = await exportComponents(frame);

    expect(hidesOf(components, 'top', 'hijab')).toEqual(['beard']);
    expect('hides' in (components.top as DefinitionComponentBase).variants.short).toBe(false);
  });

  it('lose groups the definition does not hold and the own group', async () => {
    storeHides(frame, 'top', { hijab: ['moustache', 'top', 'beard', 'constructor'], short: ['top'] });
    storeHides(frame, 'ear', { round: ['leftEar'] });

    const components = await exportComponents(frame);

    expect(hidesOf(components, 'top', 'hijab')).toEqual(['beard']);
    expect(hidesOf(components, 'top', 'short')).toBeUndefined();
    expect(hidesOf(components, 'ear', 'round')).toBeUndefined();
  });

  it('are read from a file that holds no usable lists', async () => {
    for (const stored of [undefined, null, 'beard', ['beard'], { hijab: 'beard' }, { hijab: [1, null] }]) {
      storeHides(frame, 'top', stored);

      const data = await prepareExport(frame);

      expect(data.components.top.settings.hides).toEqual({ hijab: [], short: [] });
      expect(hidesOf(await exportComponents(frame), 'top', 'hijab')).toBeUndefined();
    }
  });

  it('are reported when they form a chain', async () => {
    const warnings: string[] = [];

    importSettings(frame, DEFINITION_COMPONENTS);
    storeHides(frame, 'beard', { full: ['ear'] });
    await exportComponents(frame, (message) => warnings.push(message));

    expect(warnings).toEqual([expect.stringContaining('form a chain (top hides beard, which hides ear)')]);
  });

  it('are not reported without a chain', async () => {
    const warnings: string[] = [];

    importSettings(frame, DEFINITION_COMPONENTS);
    await exportComponents(frame, (message) => warnings.push(message));

    expect(warnings).toEqual([]);
  });
});

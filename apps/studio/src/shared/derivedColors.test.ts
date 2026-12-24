import { describe, expect, it } from 'vitest';
import { findDerivationProblem, findDerivedGroups, getDerivation, getExportedColorGroups } from './derivedColors';
import type { ColorDerivation, ExportColorGroup, ExportData } from './types';

const group = (derivation: Partial<ColorDerivation> | null = null, isUsedByComponents = true): ExportColorGroup => ({
  settings: {
    notEqualTo: {},
    contrastTo: null,
    minContrast: {},
    derivation: derivation && { derivedFrom: 'icon', toward: null, lightness: 0.5, chroma: 1, ...derivation },
  },
  isUsedByComponents,
  collection: {},
});

const data = (colors: Record<string, ExportColorGroup>, backgroundColorGroupName = ''): ExportData => ({
  frame: { id: 'frame', settings: { backgroundColorGroupName } as ExportData['frame']['settings'] },
  components: {},
  colors,
});

describe('background as a reference', () => {
  const paper = group(null, false);

  it('means the palette that serves as the background', () => {
    const colors = { icon: group(), paper, light: group({ derivedFrom: 'background' }) };

    expect(findDerivationProblem(data(colors, 'paper'), 'light')).toBeNull();
    expect(findDerivationProblem(data(colors), 'light')).toMatch(/background is not a color group/);
  });

  it('is the group itself when the group serves as the background', () => {
    const colors = { icon: group(), paper: group({ toward: 'background' }, false) };

    expect(findDerivationProblem(data(colors, 'paper'), 'paper')).toMatch(/background is this group itself/);
    expect(getDerivation(data(colors, 'paper'), 'paper')).toBeNull();
  });

  it('is only the group of that name when that group is part of the definition', () => {
    const colors = { icon: group(), background: group(null, false), light: group({ derivedFrom: 'background' }) };

    expect(findDerivationProblem(data(colors), 'light')).toMatch(/background is not a color group/);
    expect(findDerivationProblem(data(colors, 'background'), 'light')).toBeNull();
  });
});

describe('findDerivationProblem', () => {
  it('allows the source as the target', () => {
    expect(findDerivationProblem(data({ icon: group(), light: group({ toward: 'icon' }) }), 'light')).toBeNull();
  });
});

describe('getExportedColorGroups', () => {
  it('adds the groups a calculated one needs, but only for the ones that are exported', () => {
    const colors = {
      icon: group(null, false),
      paper: group(null, false),
      other: group(null, false),
      light: group({ toward: 'paper' }),
      unused: group({ derivedFrom: 'other' }, false),
    };

    expect([...getExportedColorGroups(data(colors))].sort()).toEqual(['icon', 'light', 'paper']);
    expect([...getExportedColorGroups(data(colors, 'unused'))].sort()).toEqual(['icon', 'light', 'other', 'paper']);
  });
});

describe('findDerivedGroups', () => {
  it('finds sources, targets and the palette behind the background', () => {
    const colors = {
      icon: group(),
      paper: group(),
      light: group({ toward: 'background' }),
      dark: group({ lightness: -0.5 }),
    };

    expect(findDerivedGroups(data(colors, 'paper'), 'icon')).toEqual(['light', 'dark']);
    expect(findDerivedGroups(data(colors, 'paper'), 'paper')).toEqual(['light']);
    expect(findDerivedGroups(data(colors), 'paper')).toEqual([]);
  });
});

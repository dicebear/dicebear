import { Avatar, Style } from '@dicebear/core';
import { describe, expect, it } from 'vitest';
import { calculateDerivedColors, previewDerivation } from './derivedColors';

const COLORS = {
  background: { values: ['#111111', '#ffffff'] },
  icon: { values: ['#a43b38', '#1034b1'], minContrast: { background: 4 } },
  iconLight: { derivedFrom: 'icon', toward: 'background', lightness: 0.5, chroma: 0.75 },
  iconDark: { derivedFrom: 'icon', lightness: -0.25 },
};

/** What an avatar gets when the first color of every palette is picked. */
function rendered(name: string, icon: string, background: string): string {
  const style = new Style({
    canvas: {
      width: 1,
      height: 1,
      elements: [{ type: 'element', name: 'rect', attributes: { fill: { type: 'color', name } } }],
    },
    colors: COLORS,
  } as never);
  const { options } = new Avatar(style, { seed: 'a', iconColor: [icon], backgroundColor: [background] }).toJSON();

  return (options as Record<string, string[]>)[`${name}Color`][0];
}

describe('calculateDerivedColors', () => {
  it('gives every calculated group the color for the first colors of the palettes', () => {
    expect(calculateDerivedColors({ colors: COLORS })).toEqual({
      iconLight: rendered('iconLight', '#a43b38', '#111111'),
      iconDark: rendered('iconDark', '#a43b38', '#111111'),
    });
  });

  it('has nothing to give without calculated groups or for a definition the renderer rejects', () => {
    expect(calculateDerivedColors({})).toEqual({});
    expect(calculateDerivedColors({ colors: { icon: COLORS.icon } })).toEqual({});
    expect(calculateDerivedColors({ colors: { iconDark: COLORS.iconDark } })).toEqual({});
  });
});

describe('previewDerivation', () => {
  it('calculates every color of the source the way the avatar gets it', () => {
    expect(previewDerivation(COLORS.icon.values, COLORS.iconLight, '#111111')).toEqual(
      COLORS.icon.values.map((icon) => rendered('iconLight', icon, '#111111')),
    );
    expect(previewDerivation(['#a43b38'], { lightness: -0.25, chroma: 1 })).toEqual([
      rendered('iconDark', '#a43b38', '#ffffff'),
    ]);
  });

  it('goes to white and black at the ends', () => {
    expect(previewDerivation(['#a43b38'], { lightness: 1, chroma: 1 })).toEqual(['#ffffff']);
    expect(previewDerivation(['#a43b38'], { lightness: -1, chroma: 1 })).toEqual(['#000000']);
    expect(previewDerivation([], { lightness: 1, chroma: 1 })).toEqual([]);
  });
});

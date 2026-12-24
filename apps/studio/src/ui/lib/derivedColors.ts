import { Avatar, Style } from '@dicebear/core';
import { hasOwn } from '@shared/hasOwn';
import type { ColorDerivation } from '@shared/types';

type Palette = { values: string[] };
type DerivedColor = { derivedFrom: string; toward?: string; lightness: number; chroma?: number };
type Colors = Record<string, Palette | DerivedColor>;

/**
 * The colors the renderer gives the calculated groups. The style it draws
 * holds one layer per calculated group and nothing else, so no probability and
 * no other rule can keep a group out of the avatar.
 */
function calculate(colors: Colors): Record<string, string> {
  const groups = Object.keys(colors).filter((name) => 'derivedFrom' in colors[name]);

  if (groups.length === 0) {
    return {};
  }

  try {
    const style = new Style({
      canvas: {
        width: 1,
        height: 1,
        elements: groups.map((name) => ({
          type: 'element',
          name: 'rect',
          attributes: { fill: { type: 'color', name } },
        })),
      },
      colors,
    } as never);
    const options = new Avatar(style, { seed: '' }).toJSON().options as Record<string, unknown>;

    return Object.fromEntries(
      groups.flatMap((name) => {
        const [value] = [options[`${name}Color`]].flat();

        return typeof value === 'string' ? [[name, value]] : [];
      }),
    );
  } catch {
    return {};
  }
}

/** The color of every calculated group of a definition, for the first color of the groups it refers to. */
export function calculateDerivedColors(definition: unknown): Record<string, string> {
  const colors = (definition as { colors?: Colors } | null)?.colors ?? {};

  return calculate(
    Object.fromEntries(
      Object.entries(colors).map(([name, color]) => [
        name,
        'derivedFrom' in color ? color : { values: color.values.slice(0, 1) },
      ]),
    ),
  );
}

/** What the renderer calculates for each of the `sources`, null where it cannot. */
export function previewDerivation(
  sources: readonly string[],
  { lightness, chroma }: Pick<ColorDerivation, 'lightness' | 'chroma'>,
  toward?: string,
): (string | null)[] {
  const colors: Colors = toward === undefined ? {} : { toward: { values: [toward] } };

  sources.forEach((value, index) => {
    colors[`source${index}`] = { values: [value] };
    colors[`derived${index}`] = {
      derivedFrom: `source${index}`,
      ...(toward === undefined ? {} : { toward: 'toward' }),
      lightness,
      chroma,
    };
  });

  const calculated = calculate(colors);

  return sources.map((_, index) => (hasOwn(calculated, `derived${index}`) ? calculated[`derived${index}`] : null));
}

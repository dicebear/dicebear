import { hasOwn } from '@shared/hasOwn';
import type { DefinitionColors } from '../types';

/**
 * The colors an imported group gets in Figma. A calculated group has none in
 * the definition, but its layers need a color style. It gets one, in the color
 * the renderer calculates from the first color of the source.
 */
export function paletteValues(
  colors: DefinitionColors | undefined,
  group: string,
  derivedColors: Record<string, string>,
): string[] {
  if (!colors || !hasOwn(colors, group)) {
    return [];
  }

  const color = colors[group];

  if (!('derivedFrom' in color)) {
    return color.values ?? [];
  }

  if (hasOwn(derivedColors, group)) {
    return [derivedColors[group]];
  }

  // The renderer rejected the definition. The color of the source is the
  // closest stand-in.
  const source = hasOwn(colors, color.derivedFrom) ? colors[color.derivedFrom] : undefined;

  return source && 'values' in source ? source.values.slice(0, 1) : ['#000000'];
}

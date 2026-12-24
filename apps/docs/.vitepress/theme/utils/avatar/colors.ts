import type { Style } from '@dicebear/core';

export function stripHash(hex: string): string {
  return hex.replace(/^#/, '');
}

/** Any hex form as lowercase `#rrggbb`, without alpha. */
export function normalizeHex(input: string): string {
  let raw = input.trim();

  if (raw.startsWith('#')) {
    raw = raw.slice(1);
  }

  if (raw.length === 3 || raw.length === 4) {
    raw = raw
      .slice(0, 3)
      .split('')
      .map((c) => c + c)
      .join('');
  }

  if (raw.length === 8) {
    raw = raw.slice(0, 6);
  }

  return '#' + raw.toLowerCase();
}

export function getStyleColorsMap(style: Style): Record<string, string[]> {
  const result: Record<string, string[]> = {};

  for (const [name, color] of style.colors()) {
    result[name] = color.values().map(stripHash);
  }

  return result;
}

export const fallbackColors = [
  'ff8aab',
  'ffbe47',
  '5bc971',
  '4da6ff',
  'a67df5',
] as const;

export function padColors(values: readonly string[], min = 4): string[] {
  if (values.length >= min) return [...values];

  const pool = fallbackColors.filter((c) => !values.includes(c));

  return [...values, ...pool.slice(0, min - values.length)];
}

export function resolveColors(
  colorName: string,
  styleColors?: Readonly<Record<string, readonly string[]>>,
): readonly string[] {
  const values = styleColors?.[colorName];

  if (values && values.length > 0) return values;

  return fallbackColors;
}

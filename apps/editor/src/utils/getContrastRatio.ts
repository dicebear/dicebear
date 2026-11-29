import toRgbHex from '@/utils/toRgbHex';

/** WCAG 2.1 contrast ratio between two colors, from 1 to 21. */
export default function getContrastRatio(a: string, b: string): number {
  const la = getLuminance(a);
  const lb = getLuminance(b);

  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function getLuminance(hex: string): number {
  const h = toRgbHex(hex);
  const r = linearize(parseInt(h.slice(1, 3), 16));
  const g = linearize(parseInt(h.slice(3, 5), 16));
  const b = linearize(parseInt(h.slice(5, 7), 16));

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function linearize(channel: number): number {
  const s = channel / 255;

  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

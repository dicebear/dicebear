import { normalizeHex } from './colors.ts';

type Triple = [number, number, number];

function toOklab(color: string): Triple {
  const hex = normalizeHex(color);
  const [r, g, b] = [1, 3, 5].map((start) => {
    const s = parseInt(hex.slice(start, start + 2), 16) / 255;

    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toLinear([l, a, b]: Triple): Triple {
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
    -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
  ];
}

function toByte(linear: number): string {
  const v = Math.min(Math.max(linear, 0), 1);
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;

  return Math.round(s * 255)
    .toString(16)
    .padStart(2, '0');
}

/**
 * Calculates a derived color the way Color.derive does in the core, which does
 * not export it. The core avoids `**` and `Math.cbrt`, because they are allowed
 * to differ between engines. The count and the swatches do not depend on that, so
 * the short form is enough. An alpha channel is dropped.
 */
export function deriveColor(
  color: string,
  lightness: number,
  chroma = 1,
  toward?: string,
): string {
  const [sourceL, sourceA, sourceB] = toOklab(color);
  const target =
    toward === undefined ? (lightness < 0 ? 0 : 1) : toOklab(toward)[0];
  const l = sourceL + (target - sourceL) * Math.abs(lightness);

  if (l <= 0) return '#000000';
  if (l >= 1) return '#ffffff';

  const at = (share: number) =>
    toLinear([l, sourceA * chroma * share, sourceB * chroma * share]);
  const isInGamut = (share: number) =>
    at(share).every((v) => v >= -0.0001 && v <= 1.0001);
  let low = 1;

  if (!isInGamut(1)) {
    let high = 1;

    low = 0;

    for (let i = 0; i < 20; i++) {
      const middle = (low + high) / 2;

      if (isInGamut(middle)) {
        low = middle;
      } else {
        high = middle;
      }
    }
  }

  return `#${at(low).map(toByte).join('')}`;
}

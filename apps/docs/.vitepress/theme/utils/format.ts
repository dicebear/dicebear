export interface NumberParts {
  value: string;
  unit: string;
}

/** A unit as `[scale, decimals, unit]`, e.g. `[1e6, 1, 'M']`. */
export type UnitStep = readonly [scale: number, decimals: number, unit: string];

/**
 * Scales `value` to the largest of `steps` (largest first) that it reaches,
 * counting a value that rounds up to the next unit as reaching it: with
 * `[[1e6, 1, 'M'], [1e3, 0, 'K']]`, 999,700 reads 1.0M and not 1000K.
 * Returns undefined below the smallest step.
 */
export function scaleToUnit(
  value: number,
  steps: readonly UnitStep[],
): NumberParts | undefined {
  for (let i = 0; i < steps.length; i++) {
    const [scale, decimals, unit] = steps[i];
    const lower = steps[i + 1];
    const reaches =
      value >= scale ||
      (lower !== undefined &&
        Number((value / lower[0]).toFixed(lower[1])) * lower[0] >= scale);

    if (reaches) {
      return { value: (value / scale).toFixed(decimals), unit };
    }
  }

  return undefined;
}

export function formatNumberParts(value: number): NumberParts {
  return (
    scaleToUnit(value, [
      [1e12, 1, 'T'],
      [1e9, 1, 'B'],
      [1e6, 0, 'M'],
      [1e3, 0, 'K'],
    ]) ?? { value: value.toLocaleString('en'), unit: '' }
  );
}

export function formatNumber(value: number): string {
  const { value: v, unit } = formatNumberParts(value);

  return `${v}${unit}`;
}

export function formatBytesParts(bytes: number): NumberParts {
  return (
    scaleToUnit(bytes, [
      [1e12, 1, 'TB'],
      [1e9, 0, 'GB'],
      [1e6, 0, 'MB'],
    ]) ?? { value: String(bytes), unit: '' }
  );
}

export function formatBytes(bytes: number): string {
  const { value, unit } = formatBytesParts(bytes);

  return `${value}${unit}`;
}

export function formatPercent(value: number): string {
  if (value === 0) {
    return '0%';
  }

  if (value < 0.1) {
    return '<0.1%';
  }

  return `${value.toFixed(1)}%`;
}

export function formatLicenseName(name: string | undefined): string {
  return name?.replace(/\.$/, '') ?? '';
}

// Mirrors GitHub's own display: round to the nearest 0.1k and drop a
// trailing .0, so 9151 renders as "9.2k" just like on the repo page.
export function formatStars(count: number): string {
  if (count >= 1000) {
    const k = Math.round((count / 1000) * 10) / 10;

    return `${k}k`;
  }

  return `${count}`;
}

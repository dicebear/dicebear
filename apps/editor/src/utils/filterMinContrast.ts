import getContrastRatio from '@/utils/getContrastRatio';

/**
 * Keeps the candidates that reach the minimum contrast ratio to every
 * reference color. When none does, the ones that come closest to it remain,
 * rated by the reference they miss by the most, as the core does for a
 * `minContrast` group.
 */
export default function filterMinContrast(
  candidates: readonly string[],
  references: readonly { color: string; ratio: number }[],
): string[] {
  const scores = candidates.map((candidate) =>
    Math.min(
      ...references.map(
        ({ color, ratio }) => getContrastRatio(candidate, color) / ratio,
      ),
    ),
  );
  const passing = candidates.filter((_, i) => scores[i] >= 1);

  if (passing.length > 0) {
    return passing;
  }

  const best = Math.max(...scores);

  return candidates.filter((_, i) => scores[i] === best);
}

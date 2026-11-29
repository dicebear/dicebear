import getContrastRatio from '@/utils/getContrastRatio';

/**
 * Orders the candidates by their WCAG 2.1 contrast ratio against the
 * reference color, highest first, as the core does for a `contrastTo` group.
 * The sort is stable, so a tie keeps the declared order.
 */
export default function sortByContrast(
  candidates: readonly string[],
  refColor: string,
): string[] {
  return candidates
    .map((color) => ({ color, ratio: getContrastRatio(color, refColor) }))
    .sort((a, b) => b.ratio - a.ratio)
    .map((entry) => entry.color);
}

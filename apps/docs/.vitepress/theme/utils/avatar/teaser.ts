/**
 * Options for an avatar that advertises a style, such as a card, a belt or a
 * social image. They filter for friendly faces, since nobody clicks on one that
 * looks sad or angry. Styles without mood tags draw what they always draw.
 *
 * Not for avatars that stand for a piece of code or for one option: those have
 * to show exactly what the reader gets.
 */
const TEASER_TAG = 'mood:positive';

// Feature opt-in variants on the first gallery portrait. Seed-only examples
// and user avatars keep the style's defaults.
export function styleCardOptions(styleName: string, seed: string, index = 0) {
  if (index === 0 && (styleName === 'jonna' || styleName === 'jonna-kids')) {
    return { seed, hairVariant: ['skullcap'] };
  }
  return { seed };
}

export function teaserOptions<T extends Record<string, unknown>>(
  options: T,
): T & { tags: string[] } {
  const tags = Array.isArray(options.tags) ? (options.tags as string[]) : [];
  const hasMood = tags.some((tag) => /^!?mood(:|$)/.test(tag));

  return { ...options, tags: hasMood ? tags : [...tags, TEASER_TAG] };
}

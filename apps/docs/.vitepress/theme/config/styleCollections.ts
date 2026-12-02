/**
 * The collections of the styles overview. A collection answers one question
 * about a style, so one style can sit in several: Bears are animals, and they
 * are good for kids too. The groups say which question a collection answers.
 *
 * Every style needs at least one collection of the `subject` group. A missing
 * one fails the build (see config/avatarStyles.ts), so a new style cannot reach
 * the overview without a place.
 *
 * `animated` lists no styles: it takes every style that ships an animation.
 */
export type StyleCollectionGroup = 'subject' | 'purpose' | 'look';

export interface StyleCollection {
  id: string;
  group: StyleCollectionGroup;
  name: string;
  blurb: string;
  styles: string[];
}

export const collectionGroups: Record<StyleCollectionGroup, string> = {
  subject: 'What is on it',
  purpose: 'What it is for',
  look: 'How it looks',
};

export const ANIMATED_COLLECTION = 'animated';

/** Not a collection of the list: the styles of the latest release. */
export const NEW_COLLECTION = 'new';

export const styleCollections: StyleCollection[] = [
  {
    id: 'people',
    group: 'subject',
    name: 'People',
    blurb: 'Faces with hair, skin and clothes, from cartoon to pixel.',
    styles: [
      'adventurer',
      'avataaars',
      'big-ears',
      'big-smile',
      'croodles',
      'cutouts',
      'dylan',
      'jonna',
      'jonna-kids',
      'lorelei',
      'micah',
      'miniavs',
      'notionists',
      'open-peeps',
      'personas',
      'pixel-art',
      'toon-head',
      'voxel-art',
      'shadows',
    ],
  },
  {
    id: 'faces',
    group: 'subject',
    name: 'Just faces',
    blurb:
      'Eyes and a mouth that fill the whole tile, still readable at 24 pixels.',
    styles: [
      'adventurer-neutral',
      'avataaars-neutral',
      'big-ears-neutral',
      'bottts-neutral',
      'croodles-neutral',
      'fun-emoji',
      'initial-face',
      'line-face',
      'lorelei-neutral',
      'moods',
      'notionists-neutral',
      'pixel-art-neutral',
    ],
  },
  {
    id: 'animals',
    group: 'subject',
    name: 'Animals',
    blurb:
      'Cats, dogs and bears, each with outfits, moods and a scene of their own.',
    styles: ['bears', 'cats', 'dogs'],
  },
  {
    id: 'creatures',
    group: 'subject',
    name: 'Creatures',
    blurb:
      'Friendly beings that are no one in particular: blobs, pots, pebbles and shapes with eyes.',
    styles: [
      'cameo',
      'clay',
      'critters',
      'gaze',
      'gaze-3d',
      'marbles',
      'moods',
      'shape-face',
      'sprouts',
      'thumbs',
    ],
  },
  {
    id: 'robots',
    group: 'subject',
    name: 'Robots',
    blurb: 'Bots in flat, pixel and voxel looks.',
    styles: ['bottts', 'bottts-neutral', 'pixelbot', 'voxel-bot'],
  },
  {
    id: 'abstract',
    group: 'subject',
    name: 'Abstract',
    blurb:
      'Patterns and shapes without a face. Nobody can read anything into them.',
    styles: [
      'blobs',
      'disco',
      'glass',
      'glyphs',
      'identicon',
      'loops',
      'patchwork',
      'rings',
      'shape-grid',
      'shapes',
      'slice',
      'squircles',
      'stack',
      'stripes',
      'triangles',
      'waves',
      'weave',
    ],
  },
  {
    id: 'letters',
    group: 'subject',
    name: 'Initials and icons',
    blurb:
      'Letters, symbols and silhouettes, for when a picture should not say more than a name.',
    styles: ['icons', 'identicon', 'initial-face', 'initials', 'shadows'],
  },
  {
    id: 'scenes',
    group: 'subject',
    name: 'Scenes',
    blurb:
      'Small worlds instead of faces: hills, planets, constellations and city blocks.',
    styles: ['constellation', 'landscape', 'planets', 'skyline'],
  },
  {
    id: 'business',
    group: 'purpose',
    name: 'For business',
    blurb:
      'Calm looks for workplaces, SaaS dashboards and B2B tools. They sit well next to real photos.',
    styles: [
      'initials',
      'jonna',
      'notionists',
      'personas',
      'micah',
      'lorelei',
      'skyline',
      'shapes',
      'glass',
      'rings',
      'shadows',
      'identicon',
      'icons',
      'gaze',
    ],
  },
  {
    id: 'games',
    group: 'purpose',
    name: 'Games and communities',
    blurb:
      'Characters with personality for forums, Discord bots and game lobbies.',
    styles: [
      'pixel-art',
      'voxel-art',
      'bottts',
      'pixelbot',
      'voxel-bot',
      'adventurer',
      'big-ears',
      'croodles',
      'toon-head',
      'dylan',
      'fun-emoji',
      'open-peeps',
    ],
  },
  {
    id: 'kids',
    group: 'purpose',
    name: 'For kids',
    blurb:
      "Friendly and gentle, without anything scary. Made for learning apps and children's platforms.",
    styles: [
      'jonna-kids',
      'bears',
      'cats',
      'dogs',
      'critters',
      'sprouts',
      'big-smile',
      'fun-emoji',
      'thumbs',
      'clay',
      'moods',
      'shape-face',
      'gaze-3d',
    ],
  },
  {
    id: ANIMATED_COLLECTION,
    group: 'look',
    name: 'Animated',
    blurb:
      'A looping CSS animation inside the SVG. One option switches it on, and a plain img tag plays it.',
    styles: [],
  },
  {
    id: 'drawn',
    group: 'look',
    name: 'Hand-drawn',
    blurb: 'Ink lines and sketchy strokes, close to a drawing on paper.',
    styles: [
      'croodles',
      'croodles-neutral',
      'line-face',
      'lorelei',
      'lorelei-neutral',
      'notionists',
      'notionists-neutral',
      'open-peeps',
      'skyline',
    ],
  },
  {
    id: 'pixel',
    group: 'look',
    name: 'Pixel and voxel',
    blurb: 'Square pixels and blocks, from 8-bit to 3D.',
    styles: [
      'pixel-art',
      'pixel-art-neutral',
      'pixelbot',
      'voxel-art',
      'voxel-bot',
      'identicon',
    ],
  },
];

/**
 * The styles of the latest release, in the order the overview shows them. The
 * first one is the cover story. Update both when a release brings new styles.
 */
export const newStyles = {
  version: '11.1',
  date: 'December 1',
  styles: ['jonna', 'bears', 'gaze-3d', 'jonna-kids', 'shape-face', 'skyline'],
  cover: {
    title: 'Meet Jonna',
    text: 'People in three-quarter view, drawn with flat colors and an ink line that follows only part of the edge. 47 hairstyles and head coverings, 29 outfits, hearing aids and eight skin tones.',
    /** A page that tells more about the cover style, next to its own. */
    more: { text: 'Avatars for everyone', href: '/avatars-for-everyone/' },
  },
};

/**
 * The four styles a purpose band shows, out of its collection. Picked by
 * hand, so each band shows four different looks.
 */
export const bandPicks: Record<string, string[]> = {
  business: ['jonna', 'notionists', 'initials', 'skyline'],
  games: ['pixel-art', 'bottts', 'voxel-art', 'adventurer'],
  kids: ['jonna-kids', 'bears', 'sprouts', 'big-smile'],
};

/** What the most used band shows until the stats have loaded. */
export const popularFallback = [
  'avataaars',
  'initials',
  'adventurer',
  'notionists',
];

/** Trending counts only styles on at least this many websites a month. */
export const TRENDING_MIN_WEBSITES = 1000;

/**
 * The old categories of the overview, which links of earlier versions still
 * carry as `/styles/#characters`, each with the collection that took its place.
 */
export const legacyCategoryCollections: Record<string, string> = {
  characters: 'people',
  minimalist: 'abstract',
  scenes: 'scenes',
};

export function getCollection(id: string): StyleCollection | undefined {
  return styleCollections.find((collection) => collection.id === id);
}

/**
 * The styles of a collection. `animated` needs to know which styles move,
 * so it takes that from the caller.
 */
export function collectionStyles(
  collection: StyleCollection,
  isAnimated: (name: string) => boolean,
  allNames: string[],
): string[] {
  return collection.id === ANIMATED_COLLECTION
    ? allNames.filter(isAnimated)
    : collection.styles;
}

/** The collections a style sits in, in the order of the list above. */
export function collectionsOf(
  name: string,
  isAnimated: (name: string) => boolean,
): StyleCollection[] {
  return styleCollections.filter((collection) =>
    collection.id === ANIMATED_COLLECTION
      ? isAnimated(name)
      : collection.styles.includes(name),
  );
}

/** The first collection of the subject group a style sits in. */
export function primaryCollection(name: string): StyleCollection | undefined {
  return styleCollections.find(
    (collection) =>
      collection.group === 'subject' && collection.styles.includes(name),
  );
}

/**
 * The names that no subject collection lists, and the names a collection,
 * a band or the release lists that @dicebear/styles does not ship. The build
 * calls this once it knows the definitions.
 */
export function checkStyleCollections(styleNames: string[]): string[] {
  const known = new Set(styleNames);
  const problems: string[] = [];

  for (const name of styleNames) {
    if (!primaryCollection(name)) {
      problems.push(`"${name}" is in no collection of the subject group`);
    }
  }

  const listed = [
    ...styleCollections.flatMap((collection) =>
      collection.styles.map((name) => [collection.id, name]),
    ),
    ...Object.entries(bandPicks).flatMap(([id, names]) =>
      names.map((name) => [`band ${id}`, name]),
    ),
    ...newStyles.styles.map((name) => ['new styles', name]),
    ...popularFallback.map((name) => ['popular fallback', name]),
  ];

  for (const [where, name] of listed) {
    if (!known.has(name)) {
      problems.push(`${where} lists "${name}", which is not a style`);
    }
  }

  return problems;
}

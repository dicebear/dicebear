/**
 * The people on the avatars for everyone page. Each one is a seed of Jonna or
 * Jonna Kids with the options that make them who they are, so the page
 * renders the same faces on every visit.
 */

export type InclusiveStyle = 'jonna' | 'jonna-kids';

export interface InclusivePerson {
  style: InclusiveStyle;
  seed: string;
  options?: Record<string, unknown>;
}

const noGlasses = { glassesProbability: 0 };
const skullcap = { hairVariant: ['skullcap'] };

/** The group photo of the head, back row first. */
export const crowdRows: InclusivePerson[][] = [
  [
    { style: 'jonna', seed: 'Ruth' },
    { style: 'jonna-kids', seed: 'Felix' },
    { style: 'jonna', seed: 'Yuki' },
    { style: 'jonna-kids', seed: 'Jonas' },
    { style: 'jonna', seed: 'Lukas', options: skullcap },
    { style: 'jonna-kids', seed: 'Ella' },
    { style: 'jonna', seed: 'Oskar' },
    { style: 'jonna', seed: 'Samuel' },
    { style: 'jonna-kids', seed: 'Nia' },
  ],
  [
    { style: 'jonna', seed: 'Leila', options: noGlasses },
    { style: 'jonna', seed: 'Mateo' },
    { style: 'jonna-kids', seed: 'Omar' },
    { style: 'jonna', seed: 'Zainab' },
    { style: 'jonna-kids', seed: 'Aisha' },
    { style: 'jonna', seed: 'Sofia' },
    { style: 'jonna-kids', seed: 'Mila' },
    { style: 'jonna', seed: 'Diego' },
  ],
  [
    { style: 'jonna-kids', seed: 'Ben' },
    { style: 'jonna', seed: 'Ibrahim' },
    { style: 'jonna-kids', seed: 'Lina' },
    { style: 'jonna', seed: 'Elena' },
    { style: 'jonna-kids', seed: 'Kai', options: skullcap },
    { style: 'jonna', seed: 'Hiro' },
    { style: 'jonna', seed: 'Amara', options: noGlasses },
  ],
];

/** One face at a time for "Show someone else". */
export const faces: InclusivePerson[] = [
  {
    style: 'jonna',
    seed: 'Grace',
    options: {
      hairVariant: ['buzz'],
      hearingAidProbability: 100,
      hearingAidVariant: ['implant'],
      detailsProbability: 100,
      detailsVariant: ['vitiligo'],
      glassesProbability: 100,
      glassesVariant: ['panto'],
      earringsProbability: 0,
      facialHairProbability: 0,
    },
  },
  {
    style: 'jonna',
    seed: 'Mara',
    options: {
      hearingAidProbability: 100,
      hearingAidVariant: ['behindEar'],
      hairVariant: ['ponytail'],
      ...noGlasses,
    },
  },
  { style: 'jonna', seed: 'Samuel', options: skullcap },
  {
    style: 'jonna',
    seed: 'Edith',
    options: {
      detailsProbability: 100,
      detailsVariant: ['wrinkles'],
      hairVariant: ['lowBun'],
      hairColor: ['#aab3c7'],
      glassesProbability: 100,
      glassesVariant: ['catEye'],
    },
  },
  {
    style: 'jonna-kids',
    seed: 'Noah',
    options: {
      hearingAidProbability: 100,
      hearingAidVariant: ['behindEar'],
      ...skullcap,
      ...noGlasses,
    },
  },
  { style: 'jonna-kids', seed: 'Aisha' },
  {
    style: 'jonna',
    seed: 'Kwame',
    options: {
      facialHairProbability: 100,
      facialHairVariant: ['full'],
      hairVariant: ['fade'],
      ...noGlasses,
    },
  },
  {
    style: 'jonna',
    seed: 'Winnie',
    options: {
      detailsProbability: 100,
      detailsVariant: ['vitiligo'],
      hairVariant: ['curls'],
      ...noGlasses,
    },
  },
  { style: 'jonna', seed: 'Mateo' },
  {
    style: 'jonna-kids',
    seed: 'Theo',
    options: {
      hearingAidProbability: 100,
      hearingAidVariant: ['implant'],
      hairVariant: ['crop'],
      ...noGlasses,
    },
  },
];

/** The same slot holds the beret for adults and the helmet for kids. */
export function hairChoices(style: InclusiveStyle) {
  return [
    { variant: 'afro', label: 'Afro' },
    { variant: 'locs', label: 'Locs' },
    { variant: 'boxBraids', label: 'Box braids' },
    { variant: 'bald', label: 'Bald' },
    { variant: 'beanie', label: 'Beanie' },
    { variant: 'cap', label: 'Cap' },
    { variant: 'bucketHat', label: 'Bucket hat' },
    style === 'jonna'
      ? { variant: 'beret', label: 'Beret' }
      : { variant: 'helmet', label: 'Helmet' },
    { variant: 'sunHat', label: 'Sun hat' },
    { variant: 'skullcap', label: 'Skullcap' },
    { variant: 'headwrap', label: 'Headwrap' },
    { variant: 'turban', label: 'Turban' },
    { variant: 'headscarf', label: 'Headscarf' },
  ];
}

export function hairPerson(
  style: InclusiveStyle,
  variant?: string,
): InclusivePerson {
  return {
    style,
    seed: 'Samira',
    options: {
      glassesProbability: 0,
      earringsProbability: 0,
      ...(style === 'jonna' && { facialHairProbability: 0 }),
      ...(variant && { hairVariant: [variant] }),
    },
  };
}

/** The skin tone picker: one person, only the skin changes. */
export const skinPerson: InclusivePerson = {
  style: 'jonna',
  seed: 'Robin',
  options: { hairVariant: ['curly'], facialHairProbability: 0, ...noGlasses },
};

/** The stack above the closing line. */
export const closingFaces: InclusivePerson[] = [
  { style: 'jonna-kids', seed: 'Hana' },
  { style: 'jonna', seed: 'Zainab' },
  hairPerson('jonna', 'turban'),
  { style: 'jonna-kids', seed: 'Malik', options: skullcap },
  hairPerson('jonna', 'headscarf'),
  { style: 'jonna-kids', seed: 'Omar' },
  hairPerson('jonna', 'beanie'),
];

const SKIN = [
  '#7d4a38',
  '#8f5740',
  '#a0643e',
  '#b5774a',
  '#cd884b',
  '#dea569',
  '#f2ba8f',
  '#fccca6',
];

/**
 * Someone in a chat, a class or a team. The names read as women or men, and
 * the faces match them: earrings now and then for the women, a beard only
 * where one is asked for, no hearing aids or skin details, so the cards look
 * like an ordinary day.
 */
function member(
  style: InclusiveStyle,
  seed: string,
  look: 'f' | 'm',
  hair: string,
  skin: number,
  extra: Record<string, unknown> = {},
): InclusivePerson {
  return {
    style,
    seed,
    options: {
      hairVariant: [hair],
      skinColor: [SKIN[skin]],
      earringsProbability: look === 'f' ? 50 : 0,
      hearingAidProbability: 0,
      detailsProbability: 0,
      glassesProbability: 0,
      ...(style === 'jonna' ? { facialHairProbability: 0 } : {}),
      ...extra,
    },
  };
}

const withGlasses = {
  glassesProbability: 100,
  tags: ['mood:positive', 'eyewear:glasses'],
};

export const chat: (InclusivePerson & {
  name: string;
  text: string;
  time: string;
})[] = [
  {
    ...member('jonna', 'Noor', 'f', 'long', 3),
    name: 'Noor',
    text: 'Pushed the new header, have a look?',
    time: '10:42',
  },
  {
    ...member('jonna', 'Jakob', 'm', 'skullcap', 7, {
      facialHairProbability: 100,
      facialHairVariant: ['full'],
    }),
    name: 'Jakob',
    text: 'Looks great on mobile too.',
    time: '10:44',
  },
  {
    ...member('jonna', 'Chiara', 'f', 'wavy', 6),
    name: 'Chiara',
    text: 'Merging after lunch.',
    time: '10:51',
  },
];

export const classmates: (InclusivePerson & { name: string })[] = [
  {
    ...member('jonna-kids', 'Emil', 'm', 'skullcap', 7, withGlasses),
    name: 'Emil',
  },
  { ...member('jonna-kids', 'Hana', 'f', 'pigtails', 5), name: 'Hana' },
  { ...member('jonna-kids', 'Tariq', 'm', 'fade', 2), name: 'Tariq' },
  { ...member('jonna-kids', 'Lotte', 'f', 'twinBraids', 6), name: 'Lotte' },
  { ...member('jonna-kids', 'Ayaan', 'm', 'crop', 4), name: 'Ayaan' },
  { ...member('jonna-kids', 'Zoe', 'f', 'ponytail', 7), name: 'Zoe' },
  { ...member('jonna-kids', 'Malik', 'm', 'curls', 1), name: 'Malik' },
  { ...member('jonna-kids', 'Ida', 'f', 'bob', 6), name: 'Ida' },
];

export const team: (InclusivePerson & { name: string; role: string })[] = [
  {
    ...member('jonna', 'Priya', 'f', 'halfUp', 4, withGlasses),
    name: 'Priya Nair',
    role: 'Product',
  },
  {
    ...member('jonna', 'Tomás', 'm', 'skullcap', 5, {
      facialHairProbability: 100,
      facialHairVariant: ['mustache'],
    }),
    name: 'Tomás Ruiz',
    role: 'Engineering',
  },
  {
    ...member('jonna', 'Hannah', 'f', 'ponytail', 7),
    name: 'Hannah Weber',
    role: 'Support',
  },
  {
    ...member('jonna', 'Kofi', 'm', 'fade', 0),
    name: 'Kofi Mensah',
    role: 'Design',
  },
];

/**
 * The Figma Community links and a sample of the library's hair components.
 */
export const figmaFiles: {
  title: string;
  text: string;
  href: string;
  person: InclusivePerson;
  hair: string[];
}[] = [
  {
    title: 'Jonna',
    text: 'Grown-ups, every part as a component',
    href: 'https://www.figma.com/community/file/1710073469196255601',
    person: hairPerson('jonna'),
    hair: ['afro', 'locs', 'boxBraids', 'skullcap', 'turban', 'headscarf'],
  },
  {
    title: 'Jonna Kids',
    text: 'Children, every part as a component',
    href: 'https://www.figma.com/community/file/1710073816851328371',
    person: {
      style: 'jonna-kids',
      seed: 'Leyla',
      options: { glassesProbability: 0, earringsProbability: 0 },
    },
    hair: [
      'pigtails',
      'spaceBuns',
      'puffs',
      'catBeanie',
      'skullcap',
      'headscarf',
    ],
  },
];

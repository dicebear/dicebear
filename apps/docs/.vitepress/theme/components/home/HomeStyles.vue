<script setup lang="ts">
/**
 * The styles, as a lilac band across the whole page with two belts of
 * stickers, the most used styles with the new ones of 11.1 spread among them.
 * The belts are centered and run off both edges at any width. Every sticker
 * leads to its style page.
 */
import { computed } from 'vue';
import { useData, withBase } from 'vitepress';
import { ArrowRight } from '@lucide/vue';
import type { ThemeOptions } from '@theme/types';
import { getStyleCardSeeds } from '@theme/config/previewRowSeeds';
import { styleCardOptions } from '@theme/utils/avatar/teaser';
import { styleDisplayName } from '@theme/utils/styleName';
import { LINKS } from '@theme/config/home';
import SiteAvatar from '../site/SiteAvatar.vue';

const { theme } = useData<ThemeOptions>();

// The new and the most used styles, split into two belts. Each holds enough
// stickers to run off both edges of a wide screen, and is centered, so what
// stands in the middle of a list is seen on every screen. Neighbors differ:
// people next to animals, faces next to patterns.
const BELTS = [
  [
    'shapes',
    'shape-face',
    'croodles',
    'big-smile',
    'identicon',
    'notionists',
    'thumbs',
    'jonna',
    'pixel-art',
    'lorelei',
    'bears',
    'avataaars',
    'adventurer',
    'bottts',
    'personas',
    'initials',
  ],
  [
    'waves',
    'rings',
    'critters',
    'skyline',
    'blobs',
    'open-peeps',
    'dylan',
    'cats',
    'micah',
    'glass',
    'jonna-kids',
    'fun-emoji',
    'big-ears',
    'gaze-3d',
    'miniavs',
    'icons',
  ],
];

// The tag keeps sad and angry faces out, neutral ones stay in. Here only one
// avatar stands for a style, so these take the friendliest of its card seeds.
const FRIENDLY_SEED: Record<string, number> = {
  adventurer: 3,
  bears: 3,
  'big-ears': 3,
  'big-smile': 2,
  bottts: 3,
  croodles: 2,
  dylan: 1,
  'gaze-3d': 1,
  lorelei: 1,
  micah: 2,
  notionists: 1,
  'open-peeps': 3,
  personas: 2,
  'pixel-art': 1,
  'shape-face': 2,
  thumbs: 3,
};

// The styles that draw no background of their own get one, so that no sticker
// is see-through on the band. Neighbors differ, and none of them is lilac.
const BACKGROUND: Record<string, string> = {
  adventurer: 'ffe08a',
  avataaars: 'c2ecd4',
  'big-ears': 'c2ecd4',
  'big-smile': 'ffd9c2',
  bottts: 'd9f2ea',
  croodles: 'ffe9b8',
  'gaze-3d': 'fff0c9',
  identicon: 'fdf1d4',
  lorelei: 'ffc9d6',
  micah: 'b5e3f5',
  miniavs: 'ffd9c2',
  notionists: 'ffd35c',
  'open-peeps': 'ffe08a',
  personas: 'b5e3f5',
  'pixel-art': 'b5e3f5',
  rings: 'fdf1d4',
};

const belts = computed(() =>
  BELTS.map((belt) =>
    belt
      .filter((name) => theme.value.avatarStyles[name] !== undefined)
      .map((name) => ({
        name,
        title: styleDisplayName(name),
        options: {
          ...styleCardOptions(
            name,
            getStyleCardSeeds(name)[FRIENDLY_SEED[name] ?? 0] ?? 'Felix',
          ),
          ...(BACKGROUND[name] ? { backgroundColor: [BACKGROUND[name]] } : {}),
        },
      })),
  ),
);
</script>

<template>
  <section class="site-box is-lilac home-styles">
    <div class="site-container home-styles-head">
      <h2 class="site-headline">{{ theme.styleCount }} styles in the box</h2>
      <p class="site-lead home-styles-lead">
        People, animals, robots, scenes and abstract marks, by
        <a :href="withBase('/artists/')" class="site-link"
          >independent artists</a
        >
        and by us. Switching is one word in your code, and
        {{ theme.animatedStyleCount }} of them can move.
      </p>
    </div>

    <ul v-for="(belt, row) in belts" :key="row" class="home-belt">
      <li v-for="item in belt" :key="item.name">
        <a
          :href="withBase(`/styles/${item.name}/`)"
          :aria-label="`${item.title} style`"
          class="home-belt-link"
        >
          <SiteAvatar sticker :style-name="item.name" :options="item.options" />
        </a>
      </li>
    </ul>

    <div class="site-container site-actions home-styles-actions">
      <a
        :href="withBase(LINKS.styles)"
        class="site-btn site-btn-primary site-btn-lg"
      >
        All {{ theme.styleCount }} styles
        <ArrowRight :size="18" aria-hidden="true" />
      </a>
      <a
        :href="withBase(LINKS.animated)"
        class="site-btn site-btn-secondary site-btn-lg"
      >
        Animated avatars
        <ArrowRight :size="18" aria-hidden="true" />
      </a>
      <a
        :href="withBase(LINKS.everyone)"
        class="site-btn site-btn-secondary site-btn-lg"
      >
        Avatars for everyone
        <ArrowRight :size="18" aria-hidden="true" />
      </a>
    </div>
  </section>
</template>

<style scoped lang="scss">
.home-styles {
  padding: clamp(64px, 7.2vw, 104px) 0;
  overflow: hidden;

  &-head {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 24px;
    text-align: center;
  }

  &-lead {
    max-width: 640px;
    margin-top: 4px;
  }

  &-actions {
    justify-content: center;
    margin-top: clamp(24px, 3vw, 40px);
  }
}

/* A belt of stickers, centered so it runs off both edges, turned left and
   right in turn. The second one sits half a sticker over. */
.home-belt {
  --belt: clamp(104px, 12vw, 176px);
  --belt-gap: clamp(16px, 2vw, 32px);

  display: flex;
  justify-content: center;
  gap: var(--belt-gap);
  padding: 20px 0 16px;

  &:first-of-type {
    margin-top: clamp(24px, 2.8vw, 40px);
  }

  & + & {
    transform: translateX(calc((var(--belt) + var(--belt-gap)) / 2));
  }

  > li {
    flex: 0 0 var(--belt);
  }

  > li:nth-child(odd) {
    transform: rotate(-3deg);
  }

  > li:nth-child(even) {
    transform: rotate(2deg) translateY(6px);
  }

  &-link {
    display: block;
    border-radius: 28%;
    transition: transform 0.25s var(--ease-spring);

    &:hover {
      transform: translateY(-6px) rotate(-2deg);
    }
  }
}
</style>

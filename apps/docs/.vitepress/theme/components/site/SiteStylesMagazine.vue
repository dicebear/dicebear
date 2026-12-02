<script setup lang="ts">
/**
 * The styles overview before anyone searches or filters, read like an issue:
 * the newest style as the cover story with the others of its release, what
 * people use most and what is rising, one band for each kind of project, the
 * other collections as tiles, and every style from A to Z.
 *
 * The most used and trending bands follow the stats, which load in the
 * browser. Until then the most used band shows a fixed pick, and the trending
 * band waits.
 */
import { computed } from 'vue';
import { useData, withBase } from 'vitepress';
import { ArrowRight } from '@lucide/vue';
import type { ThemeOptions } from '@theme/types';
import { getStyleCardSeeds } from '@theme/config/previewRowSeeds';
import { normalizeLicense } from '@theme/config/styleCategories';
import {
  ANIMATED_COLLECTION,
  TRENDING_MIN_WEBSITES,
  bandPicks,
  collectionStyles,
  getCollection,
  newStyles,
  popularFallback,
  styleCollections,
} from '@theme/config/styleCollections';
import { useStyleRankings } from '@theme/composables/useStyleRankings';
import { styleDisplayName } from '@theme/utils/styleName';
import SiteAvatar from './SiteAvatar.vue';
import SiteStylesBand from './SiteStylesBand.vue';

const { theme } = useData<ThemeOptions>();
const { rankings, currentMonthLabel, previousMonthLabel } = useStyleRankings();

const names = computed(() => Object.keys(theme.value.avatarStyles));
const isAnimated = (name: string) =>
  theme.value.avatarStyles[name]?.animated ?? false;
const has = (name: string) => theme.value.avatarStyles[name] !== undefined;

const coverStyle = newStyles.styles[0];
const coverSeeds = getStyleCardSeeds(coverStyle).slice(0, 4);
const otherNew = computed(() =>
  newStyles.styles
    .slice(1)
    .filter(has)
    .map((name) => ({
      name,
      title: styleDisplayName(name),
      seed: getStyleCardSeeds(name)[0],
      note: isAnimated(name)
        ? 'Animated'
        : normalizeLicense(
            theme.value.avatarStyles[name].meta.license?.name ?? '',
          ),
    })),
);

const month = computed(() => currentMonthLabel.value?.split(' ')[0] ?? null);

const popular = computed(() => {
  const rows = rankings.value?.filter((row) => has(row.name));

  return rows && rows.length >= 4
    ? rows.slice(0, 4).map((row) => row.name)
    : popularFallback;
});

const trending = computed(() =>
  (rankings.value ?? [])
    .filter(
      (row) =>
        has(row.name) &&
        !row.isNew &&
        row.growth !== null &&
        row.growth > 0 &&
        row.websites >= TRENDING_MIN_WEBSITES,
    )
    .sort((a, b) => (b.growth ?? 0) - (a.growth ?? 0))
    .slice(0, 4)
    .map((row) => row.name),
);

interface Band {
  key: string;
  tone: 'soft' | 'sky' | 'mint' | 'lilac';
  title: string;
  text: string;
  link: { label: string; href: string };
  styles: string[];
}

function purposeBand(id: string, tone: Band['tone']): Band {
  const collection = getCollection(id)!;

  return {
    key: id,
    tone,
    title: collection.name,
    text: collection.blurb,
    link: {
      label: `All ${collection.styles.length} styles`,
      href: `/styles/?collection=${id}`,
    },
    styles: bandPicks[id].filter(has),
  };
}

const bands = computed<Band[]>(() => {
  const list: Band[] = [
    {
      key: 'popular',
      tone: 'soft',
      title: 'Most used',
      text: month.value
        ? `The styles on the most websites in ${month.value}.`
        : 'The styles on the most websites last month.',
      link: { label: 'Full ranking', href: '/styles/?sort=popular' },
      styles: popular.value,
    },
  ];

  if (trending.value.length === 4 && month.value && previousMonthLabel.value) {
    list.push({
      key: 'trending',
      tone: 'soft',
      title: 'Trending',
      text: `The styles that grew most from ${previousMonthLabel.value} to ${month.value}. Only styles on at least ${TRENDING_MIN_WEBSITES.toLocaleString('en-US')} sites count.`,
      link: { label: 'All by trend', href: '/styles/?sort=trending' },
      styles: trending.value,
    });
  }

  list.push(
    purposeBand('business', 'sky'),
    purposeBand('games', 'mint'),
    purposeBand('kids', 'lilac'),
  );

  return list;
});

// The animated tile shows three that move in different ways.
const TILE_PICKS: Record<string, string[]> = {
  [ANIMATED_COLLECTION]: ['gaze-3d', 'cats', 'thumbs'],
};

const tiles = computed(() =>
  styleCollections
    .filter((collection) => collection.group !== 'purpose')
    .map((collection) => {
      const members = collectionStyles(collection, isAnimated, names.value);

      return {
        id: collection.id,
        name: collection.name,
        count: members.length,
        stickers: (TILE_PICKS[collection.id] ?? members)
          .filter(has)
          .slice(0, 3)
          .map((name) => ({ name, seed: getStyleCardSeeds(name)[0] })),
      };
    }),
);

const letters = computed(() => {
  const groups: Record<
    string,
    { name: string; title: string; seed: string }[]
  > = {};

  for (const name of names.value) {
    const title = styleDisplayName(name);
    (groups[title[0].toUpperCase()] ??= []).push({
      name,
      title,
      seed: getStyleCardSeeds(name)[0],
    });
  }

  return Object.keys(groups)
    .sort()
    .map((letter) => ({
      letter,
      styles: groups[letter].sort((a, b) => a.title.localeCompare(b.title)),
    }));
});
</script>

<template>
  <div class="site-styles-magazine">
    <section
      class="site-box is-block is-sun site-styles-cover"
      aria-labelledby="styles-cover-title"
    >
      <div class="site-styles-cover-main">
        <div class="site-styles-cover-story">
          <span class="site-tag site-tag-solid"
            >New in {{ newStyles.version }}</span
          >
          <h2 id="styles-cover-title" class="site-headline">
            {{ newStyles.cover.title }}
          </h2>
          <p class="site-lead">{{ newStyles.cover.text }}</p>
          <div class="site-actions">
            <a
              :href="withBase(`/styles/${coverStyle}/`)"
              class="site-btn site-btn-primary site-btn-lg"
            >
              Open {{ styleDisplayName(coverStyle) }}
              <ArrowRight :size="18" aria-hidden="true" />
            </a>
            <a
              v-if="newStyles.cover.more"
              :href="withBase(newStyles.cover.more.href)"
              class="site-btn site-btn-secondary site-btn-lg"
            >
              {{ newStyles.cover.more.text }}
            </a>
          </div>
        </div>
        <div class="site-styles-cover-stickers" aria-hidden="true">
          <SiteAvatar
            v-for="seed in coverSeeds"
            :key="seed"
            sticker
            :style-name="coverStyle"
            :options="{ seed }"
          />
        </div>
      </div>

      <div v-if="otherNew.length" class="site-styles-cover-more">
        <h3 class="site-control">Also new in {{ newStyles.version }}</h3>
        <ul class="site-styles-cover-list">
          <li v-for="item in otherNew" :key="item.name">
            <a
              :href="withBase(`/styles/${item.name}/`)"
              class="site-box site-styles-cover-item"
            >
              <SiteAvatar
                :style-name="item.name"
                :options="{ seed: item.seed }"
                :size="56"
              />
              <span class="site-styles-cover-item-text">
                <span class="site-title">{{ item.title }}</span>
                <span class="site-small">{{ item.note }}</span>
              </span>
            </a>
          </li>
        </ul>
      </div>
    </section>

    <SiteStylesBand
      v-for="band in bands"
      :key="band.key"
      :tone="band.tone"
      :title="band.title"
      :text="band.text"
      :link="band.link"
      :styles="band.styles"
    />

    <section
      class="site-container site-styles-more"
      aria-labelledby="styles-more-title"
    >
      <h2 id="styles-more-title" class="site-h2">More collections</h2>
      <ul class="site-styles-tiles">
        <li v-for="tile in tiles" :key="tile.id">
          <a
            :href="withBase(`/styles/?collection=${tile.id}`)"
            class="site-box is-soft site-styles-tile"
          >
            <span class="site-styles-tile-stickers" aria-hidden="true">
              <SiteAvatar
                v-for="sticker in tile.stickers"
                :key="sticker.name"
                sticker
                :style-name="sticker.name"
                :options="{ seed: sticker.seed }"
              />
            </span>
            <span class="site-styles-tile-text">
              <span class="site-styles-tile-name">{{ tile.name }}</span>
              <span class="site-title site-styles-tile-count">
                {{ tile.count }} styles
                <ArrowRight :size="16" aria-hidden="true" />
              </span>
            </span>
          </a>
        </li>
      </ul>
    </section>

    <section
      class="site-box is-block is-soft site-styles-az"
      aria-labelledby="styles-az-title"
    >
      <h2 id="styles-az-title" class="site-heading">
        All {{ theme.styleCount }} styles from A to Z
      </h2>
      <p class="site-body">For when you already know the name.</p>
      <div class="site-styles-az-columns">
        <div
          v-for="group in letters"
          :key="group.letter"
          class="site-styles-az-group"
        >
          <p class="site-styles-az-letter" aria-hidden="true">
            {{ group.letter }}
          </p>
          <ul class="site-styles-az-list">
            <li v-for="item in group.styles" :key="item.name">
              <a
                :href="withBase(`/styles/${item.name}/`)"
                class="site-styles-az-link"
              >
                <SiteAvatar
                  :style-name="item.name"
                  :options="{ seed: item.seed }"
                  :size="36"
                />
                {{ item.title }}
              </a>
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
.site-styles-magazine {
  margin-top: var(--db-block-gap);
  padding-bottom: var(--db-block-gap);

  /* The same gap as between the blocks of the home page. */
  > * + * {
    margin-top: var(--db-block-gap);
  }
}

.site-styles-cover {
  &-main {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 40px clamp(40px, 5vw, 80px);
  }

  &-story {
    flex: 1 1 420px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 22px;

    .site-lead {
      max-width: 540px;
    }
  }

  &-stickers {
    flex: 1 1 360px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: clamp(14px, 1.6vw, 22px);
    max-width: 460px;

    > :nth-child(1) {
      transform: rotate(-5deg);
    }

    > :nth-child(2) {
      transform: rotate(4deg) translateY(8%);
    }

    > :nth-child(3) {
      transform: rotate(3deg) translateY(-4%);
    }

    > :nth-child(4) {
      transform: rotate(-6deg) translateY(4%);
    }
  }

  &-more {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin-top: clamp(32px, 3.4vw, 48px);

    h3 {
      margin: 0;
    }
  }

  &-list {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr));
    gap: 14px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px 10px 10px;
    border-radius: var(--db-radius-5);
    color: var(--db-ink);
    text-decoration: none;

    &-text {
      display: flex;
      flex-direction: column;
    }
  }
}

.site-styles-more {
  display: flex;
  flex-direction: column;
  gap: clamp(24px, 2.6vw, 36px);

  h2 {
    margin: 0;
  }
}

/* Four in a row on a wide screen, two on a phone. */
.site-styles-tiles {
  display: grid;
  grid-template-columns: repeat(
    auto-fill,
    minmax(max(140px, calc((100% - 3 * 22px) / 4)), 1fr)
  );
  gap: clamp(12px, 1.6vw, 22px);
  margin: 0;
  padding: 0;
  list-style: none;
}

.site-styles-tile {
  --tile-sticker: clamp(40px, 5vw, 76px);

  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 24px;
  height: 100%;
  padding: clamp(16px, 2.4vw, 32px);
  border-radius: var(--db-radius-tile);
  color: var(--db-ink);
  text-decoration: none;
  transition: background-color 0.15s;

  /* The same hover as the artist cards: a lighter ground and the name
     underlined. */
  &:hover {
    background: var(--db-soft-hover, var(--db-panel));
  }

  &:hover &-name {
    text-decoration: underline;
    text-decoration-thickness: 3px;
    text-underline-offset: 6px;
  }

  &:focus-visible {
    outline: 2px solid var(--db-focus);
    outline-offset: 2px;
  }

  &-stickers {
    display: flex;
    padding: 6px 0 0 4px;

    > * {
      width: var(--tile-sticker);
    }

    > * + * {
      margin-left: calc(var(--tile-sticker) * -0.18);
    }

    > :nth-child(1) {
      transform: rotate(-6deg);
    }

    > :nth-child(2) {
      transform: rotate(5deg) translateY(-6%);
    }

    > :nth-child(3) {
      transform: rotate(-3deg) translateY(4%);
    }
  }

  &-text {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &-name {
    font-family: var(--db-font-display);
    font-size: clamp(20px, 2.2vw, 32px);
    line-height: 1.1;
    font-weight: 800;
    letter-spacing: -0.015em;
  }

  &-count {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
}

.site-styles-az {
  h2 {
    margin: 0 0 10px;
  }

  &-columns {
    columns: 4 220px;
    column-gap: clamp(24px, 3vw, 48px);
    margin-top: clamp(24px, 2.6vw, 36px);
  }

  &-group {
    break-inside: avoid;
    padding-bottom: 20px;
  }

  &-letter {
    margin: 0 0 4px;
    font-family: var(--db-font-display);
    font-size: 26px;
    line-height: 1.1;
    font-weight: 800;
    color: var(--db-muted);
  }

  &-list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &-link {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 48px;
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
    color: var(--db-ink);
    text-decoration: none;

    &:hover {
      text-decoration: underline;
      text-decoration-thickness: 2px;
      text-underline-offset: 4px;
    }
  }
}
</style>

<script setup lang="ts">
/**
 * One style as a card in a band of the styles overview: four avatars in a
 * square, the name with its tags, and the credit. The card takes the card
 * color of the ground it sits on, white on a colored band.
 */
import { computed } from 'vue';
import { useData, withBase } from 'vitepress';
import type { ThemeOptions } from '@theme/types';
import { getStyleCardSeeds } from '@theme/config/previewRowSeeds';
import { normalizeLicense } from '@theme/config/styleCategories';
import { newStyles } from '@theme/config/styleCollections';
import { styleDisplayName } from '@theme/utils/styleName';
import { styleCardOptions } from '@theme/utils/avatar/teaser';
import SiteAvatar from './SiteAvatar.vue';

const props = defineProps<{
  slug: string;
}>();

const { theme } = useData<ThemeOptions>();

const style = computed(() => theme.value.avatarStyles[props.slug]);
const title = computed(() => styleDisplayName(props.slug));
const seeds = computed(() => getStyleCardSeeds(props.slug).slice(0, 4));
const isNew = computed(() => newStyles.styles.includes(props.slug));

const license = computed(() => {
  const bucket = normalizeLicense(style.value?.meta.license?.name ?? '');

  return bucket === 'Other' ? "Artist's own terms" : bucket;
});
</script>

<template>
  <a :href="withBase(`/styles/${slug}/`)" class="site-box site-styles-card">
    <span class="site-styles-card-avatars">
      <SiteAvatar
        v-for="(seed, index) in seeds"
        :key="seed"
        :style-name="slug"
        :options="styleCardOptions(slug, seed, index)"
        :alt="`${title} avatar`"
      />
    </span>
    <span class="site-styles-card-text">
      <span class="site-styles-card-name">
        <span class="site-h3">{{ title }}</span>
        <span v-if="isNew" class="site-tag site-tag-sun">New</span>
        <span v-if="style?.animated" class="site-tag site-tag-sky"
          >Animated</span
        >
      </span>
      <span class="site-text site-styles-card-credit"
        >{{ style?.meta.creator }} · {{ license }}</span
      >
    </span>
  </a>
</template>

<style scoped lang="scss">
.site-styles-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 12px 12px 18px;
  border-radius: var(--db-radius-card);
  color: var(--db-ink);
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid var(--db-focus);
    outline-offset: 2px;
  }

  &-avatars {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  &-text {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 0 6px;
  }

  &-name {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;

    // Narrow cards on phones keep the name on one or two short lines.
    .site-h3 {
      font-size: clamp(19px, 0.8vw + 13px, 24px);
      line-height: 1.25;
    }
  }

  &-credit {
    color: var(--db-muted);
  }

  @media (hover: hover) {
    &:hover .site-h3 {
      text-decoration: underline;
      text-decoration-thickness: 2px;
      text-underline-offset: 4px;
    }
  }
}
</style>

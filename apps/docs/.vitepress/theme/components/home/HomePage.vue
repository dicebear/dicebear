<script setup lang="ts">
/**
 * The home page, top to bottom: the hero with the seed field, then five
 * sections: the styles, the HTTP API, how to drop it in, a style
 * of your own and the open source project. Only the hero reacts to the
 * seed field.
 */
import { provideHomeDemo } from '@theme/composables/useHomeDemo';
import { track } from '@theme/utils/track';
import HomeHero from './HomeHero.vue';
import HomeStyles from './HomeStyles.vue';
import HomeApi from './HomeApi.vue';
import HomeIntegrate from './HomeIntegrate.vue';
import HomeOwnStyle from './HomeOwnStyle.vue';
import HomeOpenSource from './HomeOpenSource.vue';

// A person in the middle, a character on each side, a scene and an abstract
// style at the ends. All five are CC0. The hero draws them with the library, so that every
// letter typed shows at once. The page loads these definitions for it.
provideHomeDemo({
  style: 'jonna',
  styles: ['planets', 'thumbs', 'jonna', 'critters', 'glass'],
});

// One listener counts every link on the page: which section it sits in and
// where it leads. Links to other sites send their host only, like the
// outbound counter in the theme does.
function onClick(event: MouseEvent) {
  const link = (event.target as HTMLElement | null)?.closest('a');
  const section = link?.closest<HTMLElement>('[data-home-section]');

  if (!link || !section || !link.hostname) {
    return;
  }

  track('Home: Link', {
    section: section.dataset.homeSection ?? '',
    link:
      link.hostname === window.location.hostname
        ? link.pathname
        : link.hostname,
  });
}
</script>

<template>
  <div class="home" @click="onClick">
    <HomeHero data-home-section="hero" />
    <HomeStyles data-home-section="styles" />
    <HomeApi data-home-section="api" />
    <HomeIntegrate data-home-section="integrate" />
    <HomeOwnStyle data-home-section="own-style" />
    <HomeOpenSource data-home-section="open-source" />
  </div>
</template>

<style scoped lang="scss">
.home {
  overflow-x: clip;

  > :deep(.site-box.is-block) {
    margin-top: var(--db-block-gap);
  }

  > :deep(.site-box.is-block:last-child) {
    margin-bottom: var(--db-block-gap);
  }
}
</style>

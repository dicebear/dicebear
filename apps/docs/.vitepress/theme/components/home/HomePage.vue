<script setup lang="ts">
/**
 * The home page, top to bottom: the hero with the seed field, then five
 * sections: the styles, the HTTP API, how to drop it in, a style
 * of your own and the open source project. Only the hero reacts to the
 * seed field.
 */
import { provideHomeDemo } from '@theme/composables/useHomeDemo';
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
</script>

<template>
  <div class="home">
    <HomeHero />
    <HomeStyles />
    <HomeApi />
    <HomeIntegrate />
    <HomeOwnStyle />
    <HomeOpenSource />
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

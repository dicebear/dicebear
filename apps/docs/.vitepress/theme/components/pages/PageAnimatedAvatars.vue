<script setup lang="ts">
import { styleDisplayName } from '@theme/utils/styleName';
import { getStyleCardSeeds } from '@theme/config/previewRowSeeds';
import {
  SiteAnimatedHead,
  SiteAnimatedMotion,
  SiteAnimatedMoves,
  SiteAnimatedStrip,
  SiteAnimatedWeight,
  SiteAvatar,
  SiteClosing,
} from '../site';

/** Nine animated styles above the closing line, each on another of its card seeds. */
const closing = [
  'shapes',
  'critters',
  'glass',
  'clay',
  'loops',
  'gaze',
  'squircles',
  'cats',
  'waves',
].map((styleName, index) => ({
  styleName,
  seed: getStyleCardSeeds(styleName)[index % 4] ?? 'Felix',
  alt: `Animated ${styleDisplayName(styleName)} avatar`,
}));
</script>

<template>
  <SiteAnimatedHead />
  <SiteAnimatedStrip />
  <div class="page-animated-blocks">
    <SiteAnimatedMoves />
    <SiteAnimatedMotion />
    <SiteAnimatedWeight />
  </div>
  <SiteClosing title="Try it on your own seed">
    <template #avatars>
      <SiteAvatar
        v-for="item in closing"
        :key="item.styleName"
        sticker
        :style-name="item.styleName"
        :options="{ seed: item.seed, animation: true }"
        :alt="item.alt"
      />
    </template>
    <a href="/playground/" class="site-btn site-btn-lg site-btn-primary">
      Open the Playground
    </a>
    <a
      href="/integrations/http-api/"
      class="site-btn site-btn-lg site-btn-secondary"
    >
      API documentation
    </a>
  </SiteClosing>
</template>

<style scoped>
.page-animated-blocks {
  margin-top: clamp(48px, 6vw, 88px);
}
</style>

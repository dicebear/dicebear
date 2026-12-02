<script setup lang="ts">
/**
 * A band of the styles overview: a section in a color block with the title,
 * a short text and a button in the left column, which stays in view while
 * the four style cards on the right scroll by. On narrow screens the text
 * comes first and the cards follow.
 */
import { withBase } from 'vitepress';
import { ArrowRight } from '@lucide/vue';
import SiteSection, { type SiteTone } from './SiteSection.vue';
import SiteStylesCard from './SiteStylesCard.vue';

defineProps<{
  tone: SiteTone;
  title: string;
  text: string;
  link: { label: string; href: string };
  styles: string[];
}>();
</script>

<template>
  <SiteSection :tone="tone" :title="title" :hint="text" head="half">
    <template #aside>
      <a
        :href="withBase(link.href)"
        class="site-btn site-btn-primary site-btn-lg"
      >
        {{ link.label }}
        <ArrowRight :size="18" aria-hidden="true" />
      </a>
    </template>
    <div class="site-styles-band-cards">
      <SiteStylesCard v-for="slug in styles" :key="slug" :slug="slug" />
    </div>
  </SiteSection>
</template>

<style scoped lang="scss">
.site-styles-band-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(14px, 1.6vw, 22px);
}
</style>

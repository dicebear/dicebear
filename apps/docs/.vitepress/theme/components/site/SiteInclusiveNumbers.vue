<script setup lang="ts">
/**
 * What Jonna draws, in numbers read from the definitions, and one line on
 * what Jonna Kids has.
 */
import { computed } from 'vue';
import { numberWord } from '@theme/utils/numberWord';
import { data } from '../pages/inclusiveAvatars.data';
import type { SiteTone } from './SiteSection.vue';

const tiles = computed<{ value: number; label: string; tone: SiteTone }[]>(
  () => [
    {
      value: data.jonna.hair,
      label: 'hairstyles and head coverings',
      tone: 'sun',
    },
    {
      value: data.jonna.clothes,
      label: 'outfits, from scrubs to a kurta',
      tone: 'coral',
    },
    { value: data.jonna.skin, label: 'skin tones', tone: 'sky' },
    {
      value: data.jonna.facialHair,
      label: 'beards and moustaches',
      tone: 'mint',
    },
    { value: data.jonna.glasses, label: 'kinds of glasses', tone: 'sun' },
    {
      value: data.jonna.hearingAid,
      label: 'hearing aids: behind the ear and implant',
      tone: 'lilac',
    },
  ],
);
</script>

<template>
  <section
    class="site-container site-inclusive-numbers"
    aria-labelledby="numbers-title"
  >
    <h2 id="numbers-title" class="site-h2">What is in Jonna</h2>
    <div class="site-inclusive-numbers-grid">
      <div
        v-for="tile in tiles"
        :key="tile.label"
        class="site-box is-tile site-inclusive-numbers-tile"
        :class="`is-${tile.tone}`"
      >
        <span class="site-inclusive-numbers-value">{{ tile.value }}</span>
        <span class="site-title">{{ tile.label }}</span>
      </div>
    </div>
    <p class="site-body">
      Jonna Kids has its own set: {{ data.kids.hair }} hairstyles and head
      coverings, {{ data.kids.clothes }} outfits,
      {{ data.kids.skin === data.jonna.skin ? 'the same ' : ''
      }}{{ numberWord(data.kids.skin) }} skin tones and both hearing aids.
    </p>
  </section>
</template>

<style scoped lang="scss">
.site-inclusive-numbers {
  display: flex;
  flex-direction: column;
  gap: clamp(24px, 2.6vw, 36px);
  padding-top: clamp(56px, 6.4vw, 96px);
  padding-bottom: clamp(56px, 6.4vw, 96px);

  &-grid {
    display: grid;
    /* Six tiles: three by two, then two by three, then stacked, so no row
       is left half empty. */
    grid-template-columns: repeat(3, minmax(0, 1fr));

    @media (max-width: 1099px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    @media (max-width: 639px) {
      grid-template-columns: minmax(0, 1fr);
    }
    gap: clamp(12px, 1.6vw, 22px);
  }

  &-tile {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 18px;
    min-height: 180px;
  }

  &-value {
    font-family: var(--db-font-display);
    font-size: clamp(64px, 7vw, 104px);
    line-height: 0.85;
    font-weight: 800;
    letter-spacing: -0.04em;
    color: var(--db-accent);
  }
}
</style>

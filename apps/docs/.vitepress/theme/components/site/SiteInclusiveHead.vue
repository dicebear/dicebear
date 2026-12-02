<script setup lang="ts">
/**
 * The head of the avatars for everyone page: a yellow block with the title, one
 * sentence and the two styles, and a group photo of Jonna and Jonna Kids
 * that rises out of its bottom edge. Nobody in the photo is pointed at.
 */
import { ChevronRight } from '@lucide/vue';
import { crowdRows } from '@theme/config/inclusiveAvatars';
import SiteAvatar from './SiteAvatar.vue';

/** Each row a little larger than the one behind it. */
const rows = crowdRows.map((people, row) => ({ people, row }));

/** Small turns, so the stickers look stuck on by hand. */
const turns = [-4, 3, -2, 4, -3, 2, -5, 3, -1];

function turn(index: number, row: number): string {
  return `rotate(${turns[(index + row * 2) % turns.length]}deg)`;
}
</script>

<template>
  <section
    class="site-box is-block is-sun site-inclusive-head"
    aria-labelledby="inclusive-title"
  >
    <nav class="site-inclusive-head-crumbs" aria-label="Breadcrumb">
      <a href="/">Home</a>
      <ChevronRight :size="14" aria-hidden="true" />
      <span aria-current="page">Avatars for everyone</span>
    </nav>
    <h1 id="inclusive-title" class="site-display site-rise">
      Everyone gets a face
    </h1>
    <p
      class="site-lead site-inclusive-head-lead site-rise"
      style="animation-delay: 80ms"
    >
      Jonna and Jonna Kids draw hearing aids, head coverings, vitiligo and grey
      hair with the same care as a smile. Both styles are CC0 and work like
      every other DiceBear style.
    </p>
    <div
      class="site-actions site-inclusive-head-actions site-rise"
      style="animation-delay: 160ms"
    >
      <a href="/styles/jonna/" class="site-btn site-btn-lg site-btn-primary">
        Open Jonna
      </a>
      <a
        href="/styles/jonna-kids/"
        class="site-btn site-btn-lg site-btn-secondary"
      >
        Open Jonna Kids
      </a>
    </div>
    <div class="site-inclusive-head-crowd" aria-hidden="true">
      <div
        v-for="{ people, row } in rows"
        :key="row"
        class="site-inclusive-head-row"
        :class="`is-row-${row}`"
      >
        <SiteAvatar
          v-for="(person, index) in people"
          :key="person.seed"
          sticker
          mode="library"
          :lazy="false"
          :style-name="person.style"
          :options="{ seed: person.seed, ...person.options }"
          :style="{ transform: turn(index, row) }"
        />
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.site-inclusive-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 24px;
  padding-bottom: 0;
  overflow: hidden;
  text-align: center;

  &-crumbs {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0 10px;
    margin-bottom: 12px;
    font-size: 16px;
    line-height: 26px;
    color: var(--db-ink-2);

    a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      transition: color 0.12s;

      &:hover {
        color: var(--db-ink);
      }
    }

    [aria-current='page'] {
      font-weight: 600;
      color: var(--db-ink);
    }
  }

  &-lead {
    max-width: 720px;
    margin-top: 28px;
  }

  &-actions {
    justify-content: center;
    margin-top: 32px;
  }

  /* The photo is wider than the block and sinks a little below its edge,
     so the front row is cut off at the chest. */
  &-crowd {
    width: calc(100% + 80px);
    margin-top: clamp(40px, 5vw, 72px);
    transform: translateY(14%);
  }

  &-row {
    --site-inclusive-tile: clamp(30px, 7.4vw, 108px);

    position: relative;
    display: flex;
    justify-content: center;
    gap: clamp(4px, 0.8vw, 12px);

    > * {
      flex: 0 0 var(--site-inclusive-tile);
      width: var(--site-inclusive-tile);
    }

    &.is-row-1 {
      --site-inclusive-tile: clamp(36px, 8.8vw, 128px);

      z-index: 1;
      margin-top: calc(var(--site-inclusive-tile) * -0.3);
    }

    &.is-row-2 {
      --site-inclusive-tile: clamp(42px, 10.4vw, 152px);

      z-index: 2;
      margin-top: calc(var(--site-inclusive-tile) * -0.28);
    }
  }
}
</style>

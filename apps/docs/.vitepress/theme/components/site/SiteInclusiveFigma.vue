<script setup lang="ts">
/**
 * Both styles as editable files on Figma Community: one card each, with a
 * few hair components named as in the file and a link that opens it.
 */
import { ArrowUpRight } from '@lucide/vue';
import { figmaFiles } from '@theme/config/inclusiveAvatars';
import SiteAvatar from './SiteAvatar.vue';
</script>

<template>
  <section
    class="site-box is-block is-soft site-inclusive-figma"
    aria-labelledby="figma-title"
  >
    <div class="site-inclusive-figma-head">
      <h2 id="figma-title" class="site-h2">Make them your own in Figma</h2>
      <p class="site-body">
        Both styles are free files on Figma Community. Swap a part, recolor it
        or draw a new one, and the DiceBear Studio plugin turns the file into a
        style of your own.
      </p>
    </div>
    <div class="site-inclusive-figma-cards">
      <div
        v-for="file in figmaFiles"
        :key="file.href"
        class="site-box is-card site-inclusive-figma-card"
      >
        <ul class="site-inclusive-figma-parts" aria-hidden="true">
          <li v-for="hair in file.hair" :key="hair">
            <SiteAvatar
              mode="library"
              :style-name="file.person.style"
              :options="{
                seed: file.person.seed,
                ...file.person.options,
                hairVariant: [hair],
              }"
            />
            <span
              ><span class="site-inclusive-figma-group">hair/</span
              >{{ hair }}</span
            >
          </li>
        </ul>
        <div class="site-inclusive-figma-foot">
          <div>
            <h3 class="site-h3">{{ file.title }}</h3>
            <p class="site-text">{{ file.text }}</p>
          </div>
          <a
            :href="file.href"
            class="site-btn site-btn-primary"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open in Figma
            <ArrowUpRight :size="16" aria-hidden="true" />
            <span class="sr-only">: {{ file.title }}, opens in a new tab</span>
          </a>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.site-inclusive-figma {
  display: flex;
  flex-direction: column;
  gap: clamp(24px, 2.6vw, 36px);

  /* The title on one line, the short text beside it at the right. */
  &-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px 48px;

    .site-body {
      max-width: 460px;
    }
  }

  /* Two cards side by side, or one below the other. */
  &-cards {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: clamp(14px, 1.6vw, 22px);

    @media (max-width: 899px) {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  &-card {
    display: flex;
    flex-direction: column;
    gap: 22px;
    color: var(--db-ink);
  }

  /* A few components of the file, as on its components page. */
  &-parts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px 12px;
    margin: 0;
    padding: 18px;
    border-radius: var(--db-radius-5);
    background: var(--db-c-soft);
    list-style: none;

    li {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }

    span {
      overflow: hidden;
      font-family: var(--db-font-mono);
      font-size: 12px;
      line-height: 16px;
      color: var(--db-muted);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  /* On a phone the tiles are too narrow for group and variant, so the
     label keeps only the variant. */
  &-group {
    @media (max-width: 559px) {
      display: none;
    }
  }

  &-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px 24px;

    .site-h3 {
      margin-bottom: 4px;
    }
  }
}
</style>

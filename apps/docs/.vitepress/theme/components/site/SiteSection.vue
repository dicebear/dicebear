<script setup lang="ts">
/**
 * A section of a page. With a tone it is a color block, without one it sits
 * on the page in the content column.
 *
 * - `split`: the title and a short text in a column on the left, the
 *   content on the right.
 * - `stack`: the title and the lead side by side across the top, the
 *   content below.
 *
 * The id is the anchor a sub-navigation points at.
 */
import { computed } from 'vue';

export type SiteTone =
  'soft' | 'panel' | 'sun' | 'coral' | 'sky' | 'lilac' | 'mint';

const props = withDefaults(
  defineProps<{
    id?: string;
    title: string;
    /** The text under or beside the title. */
    hint?: string;
    tone?: SiteTone;
    layout?: 'split' | 'stack';
    /** Title size; defaults to the large one when stacked. */
    size?: 'xl' | 'l';
    /**
     * The width of the title column in the split layout: `wide` for longer
     * titles, `half` where the content beside it should stay small.
     */
    head?: 'default' | 'wide' | 'half';
  }>(),
  {
    id: undefined,
    hint: undefined,
    tone: undefined,
    layout: 'split',
    size: undefined,
    head: 'default',
  },
);

defineSlots<{
  default?: () => unknown;
  /** Replaces the title, for one with a line break. */
  title?: () => unknown;
  /** Replaces the hint, for text with links. */
  hint?: () => unknown;
  /** Below the hint: links or actions that belong to the title. */
  aside?: () => unknown;
}>();

const titleClass = computed(() =>
  (props.size ?? (props.layout === 'stack' ? 'xl' : 'l')) === 'xl'
    ? 'site-headline'
    : 'site-h2',
);
</script>

<template>
  <section
    :id="id"
    class="site-section"
    :class="[
      `is-${layout}`,
      tone ? ['site-box', 'is-block', `is-${tone}`] : 'site-container',
    ]"
  >
    <div
      :class="
        layout === 'split'
          ? ['site-split', head !== 'default' && `is-${head}`]
          : 'site-section-stack'
      "
    >
      <div
        class="site-section-head"
        :class="{ 'site-pair': layout === 'stack' && ($slots.hint || hint) }"
      >
        <h2 :class="titleClass">
          <slot name="title">{{ title }}</slot>
        </h2>
        <div
          v-if="$slots.hint || hint || $slots.aside"
          class="site-section-hint"
        >
          <div
            v-if="$slots.hint || hint"
            :class="layout === 'stack' ? 'site-lead' : 'site-body'"
          >
            <slot name="hint">{{ hint }}</slot>
          </div>
          <slot name="aside" />
        </div>
      </div>
      <div v-if="$slots.default" class="site-section-body">
        <slot />
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
/* The space a sticky sub-navigation may take under the header. */
.site-section {
  --site-section-top: calc(var(--db-header-h) + 96px);

  scroll-margin-top: var(--site-section-top);

  &.site-container {
    padding-top: clamp(56px, 6.4vw, 96px);
    padding-bottom: clamp(56px, 6.4vw, 96px);
  }

  &-head:not(.site-pair) {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  &-hint {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }

  /* The head stays in view only while it stands beside the content. The
     split wraps by its own width, not the window's, so each head width asks
     the split itself: its flex basis, the widest gap and the 520px basis of
     the content, as set in `.site-split`. */
  .site-split {
    container: site-split / inline-size;
  }

  @container site-split (min-width: 900px) {
    .site-split:not(.is-wide, .is-half) > .site-section-head {
      position: sticky;
      top: var(--site-section-top);
    }
  }

  @container site-split (min-width: 980px) {
    .site-split.is-wide > .site-section-head {
      position: sticky;
      top: var(--site-section-top);
    }
  }

  @container site-split (min-width: 1080px) {
    .site-split.is-half > .site-section-head {
      position: sticky;
      top: var(--site-section-top);
    }
  }

  &-stack > &-body {
    margin-top: clamp(32px, 4vw, 56px);
  }

  &-body {
    display: flex;
    flex-direction: column;
    gap: 40px;
    min-width: 0;
  }
}
</style>

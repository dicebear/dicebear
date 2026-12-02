<script setup lang="ts">
/**
 * A color block of the avatars for everyone page: one large avatar on one side,
 * the title, a lead and a control on the other. `reverse` puts the avatar on
 * the right, so the blocks alternate down the page.
 */
import type { InclusivePerson } from '@theme/config/inclusiveAvatars';
import type { SiteTone } from './SiteSection.vue';
import SiteAvatar from './SiteAvatar.vue';

withDefaults(
  defineProps<{
    id: string;
    title: string;
    tone: SiteTone;
    person: InclusivePerson;
    alt: string;
    reverse?: boolean;
    /** The turn of the sticker in degrees. */
    turn?: number;
  }>(),
  { reverse: false, turn: -2 },
);
</script>

<template>
  <section
    class="site-box is-block site-inclusive-feature"
    :class="[`is-${tone}`, { 'is-reverse': reverse }]"
    :aria-labelledby="`${id}-title`"
  >
    <div class="site-inclusive-feature-stage">
      <SiteAvatar
        sticker
        mode="library"
        class="site-inclusive-feature-avatar"
        :style-name="person.style"
        :options="{ seed: person.seed, ...person.options }"
        :alt="alt"
        :style="{ transform: `rotate(${turn}deg)` }"
      />
    </div>
    <div class="site-inclusive-feature-text">
      <h2 :id="`${id}-title`" class="site-h2">{{ title }}</h2>
      <div class="site-lead"><slot name="lead" /></div>
      <slot />
    </div>
  </section>
</template>

<style scoped lang="scss">
.site-inclusive-feature {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 48px clamp(40px, 6vw, 96px);

  &.is-reverse {
    flex-direction: row-reverse;
  }

  &-stage {
    display: flex;
    flex: 1 1 360px;
    justify-content: center;
    min-width: 0;
  }

  &-avatar {
    width: min(400px, 100%);
  }

  &-text {
    display: flex;
    flex: 1 1 440px;
    flex-direction: column;
    align-items: flex-start;
    gap: 22px;
    min-width: 0;
  }
}
</style>

<script setup lang="ts">
import { computed, inject } from 'vue';
import { playgroundEntriesKey } from '@theme/composables/usePlaygroundEntries';
import useStore from '@theme/stores/playground';

const store = useStore();
const entries = inject(playgroundEntriesKey);

// Every scene in Cats and Dogs starts with an opaque, full-canvas fill.
const visible = computed(() => {
  if (!entries || !['cats', 'dogs'].includes(store.avatarStyleName))
    return false;

  const scene = entries.components.value.find((comp) => comp.name === 'scene');

  return scene && !entries.isHidden(scene) && entries.activeCount(scene) > 0;
});
</script>

<template>
  <p v-if="visible" class="pg-help">
    The scene can hide the background. In
    <strong>Advanced → Components → Scene</strong>, choose
    <strong>None</strong> under Variants.
  </p>
</template>

<script setup lang="ts">
/**
 * The column on the right: the options of the selected entry, and under
 * them, fixed, the three ways out. On a phone the options take the place of
 * the list under the picture, with a way back to it in their head, and the
 * ways out stay in the phone's own bar.
 */
import { computed, inject } from 'vue';
import { capitalCase } from 'change-case';
import { ChevronLeft } from '@lucide/vue';
import useStore from '@theme/stores/playground';
import {
  playgroundEntriesKey,
  type PlaygroundEntries,
} from '@theme/composables/usePlaygroundEntries';
import { usePlaygroundSelection } from '@theme/composables/usePlaygroundSelection';
import PlaygroundActions from './PlaygroundActions.vue';
import PlaygroundAnimationSection from './PlaygroundAnimationSection.vue';
import PlaygroundAnimationNameSection from './PlaygroundAnimationNameSection.vue';
import PlaygroundColorSection from './PlaygroundColorSection.vue';
import PlaygroundComponentSection from './PlaygroundComponentSection.vue';
import PlaygroundFieldReset from './PlaygroundFieldReset.vue';
import PlaygroundFontSection from './PlaygroundFontSection.vue';
import PlaygroundOutputSection from './PlaygroundOutputSection.vue';
import PlaygroundPresetSection from './PlaygroundPresetSection.vue';
import PlaygroundTagsSection from './PlaygroundTagsSection.vue';
import PlaygroundTransformSection from './PlaygroundTransformSection.vue';

withDefaults(
  defineProps<{
    seed: string;
    /** An arrow before the title that leads back to the list. */
    back?: boolean;
    actions?: boolean;
  }>(),
  { back: false, actions: true },
);

const emit = defineEmits<{
  'how-to-use': [];
  back: [];
}>();

const injected = inject(playgroundEntriesKey);

if (!injected) {
  throw new Error('PlaygroundInspector needs the entries of PlaygroundApp.');
}

const entries: PlaygroundEntries = injected;

const store = useStore();
const { selected } = usePlaygroundSelection();

const component = computed(() => {
  const entry = selected.value;

  return entry?.kind === 'component'
    ? entries.components.value.find((c) => c.name === entry.name)
    : undefined;
});

// A color of the same name as the component, which people look for in the
// component first.
const componentHasColor = computed(
  () =>
    !!component.value &&
    entries.colors.value.some((c) => c.name === component.value?.name),
);

const color = computed(() => {
  const entry = selected.value;

  return entry?.kind === 'color'
    ? entries.colors.value.find((c) => c.name === entry.name)
    : undefined;
});

// The colors that are chosen to contrast with the selected one.
const contrastedBy = computed(() =>
  color.value
    ? entries.colors.value
        .filter((c) => c.contrastTo === color.value?.name)
        .map((c) => c.name)
    : [],
);

// The minimums of the selected color, and the colors that keep one to it.
const minContrast = computed(() =>
  Object.entries(color.value?.minContrast ?? {})
    .filter(([name]) => entries.colors.value.some((c) => c.name === name))
    .map(([name, ratio]) => ({ name, ratio })),
);
const minContrastBy = computed(() =>
  color.value
    ? entries.colors.value
        .filter((c) => Object.hasOwn(c.minContrast, color.value!.name))
        .map((c) => c.name)
    : [],
);

// The colors that are calculated from the selected one, or toward it.
const derivedBy = computed(() =>
  color.value
    ? entries.colors.value
        .filter((c) => [c.derivedFrom, c.toward].includes(color.value!.name))
        .map((c) => c.name)
    : [],
);

const general = computed(() =>
  selected.value?.kind === 'general' ? selected.value.id : undefined,
);

const title = computed(() => {
  const entry = selected.value;

  if (!entry) return '';
  if (entry.kind === 'general') {
    return entries.generalEntries.value.find((g) => g.id === entry.id)?.label;
  }

  return capitalCase(entry.name);
});

const changed = computed(() =>
  selected.value ? entries.isChanged(selected.value) : false,
);

function reset() {
  if (selected.value) {
    entries.resetEntry(selected.value);
  }
}
</script>

<template>
  <div class="pg-inspector">
    <div class="pg-inspector-body">
      <template v-if="selected">
        <div class="pg-inspector-head">
          <button
            v-if="back"
            type="button"
            class="site-btn site-btn-ghost site-btn-icon site-btn-sm pg-inspector-back"
            aria-label="Back to all options"
            @click="emit('back')"
          >
            <ChevronLeft :size="20" aria-hidden="true" />
          </button>
          <h2 class="pg-inspector-title">{{ title }}</h2>
          <PlaygroundFieldReset v-if="changed" @click="reset" />
        </div>

        <PlaygroundComponentSection
          v-if="component"
          :key="`${store.avatarStyleName}-${component.name}`"
          :component-name="component.name"
          :variants="component.variants"
          :has-probability="component.hasProbability"
          :default-probability="component.defaultProbability"
          :has-non-default-weights="component.hasNonDefaultWeights"
          :default-weights="component.defaultWeights"
          :has-color="componentHasColor"
        />

        <PlaygroundColorSection
          v-else-if="color"
          :key="`${store.avatarStyleName}-${color.key}`"
          :color-name="color.name"
          :default-values="color.defaultValues"
          :has-fill="color.hasFill"
          :has-angle="color.hasAngle"
          :has-fill-stops="color.hasFillStops"
          :has-order="color.hasOrder"
          :contrast-to="color.contrastTo"
          :contrasted-by="contrastedBy"
          :min-contrast="minContrast"
          :min-contrast-by="minContrastBy"
          :derived-from="color.derivedFrom"
          :toward="color.toward"
          :derived-by="derivedBy"
        />

        <div v-else-if="general === 'canvas'" class="pg-inspector-stack">
          <PlaygroundTransformSection :key="store.avatarStyleName" />
          <div v-if="entries.hasFont.value" class="pg-group">
            <div class="pg-group-head">
              <h3 class="pg-group-title">Font</h3>
            </div>
            <PlaygroundFontSection
              :key="store.avatarStyleName"
              :has-font-family="entries.hasFontFamily.value"
              :has-font-weight="entries.hasFontWeight.value"
            />
          </div>
        </div>

        <PlaygroundOutputSection v-else-if="general === 'output'" />

        <PlaygroundPresetSection
          v-else-if="general === 'presets'"
          :key="store.avatarStyleName"
        />

        <div v-else-if="general === 'motion'" class="pg-inspector-stack">
          <PlaygroundAnimationSection
            :key="store.avatarStyleName"
            :names="entries.animationNames.value"
          />
          <div
            v-if="entries.animationNames.value.length > 0"
            class="pg-inspector-rows"
          >
            <PlaygroundAnimationNameSection
              v-for="name in entries.animationNames.value"
              :key="`${store.avatarStyleName}-${name}`"
              :name="name"
            />
          </div>
        </div>

        <div v-else-if="general === 'tags'" class="pg-inspector-stack">
          <p class="pg-help">
            Allow keeps only matching variants, disallow drops them. A component
            with a variant chosen by hand ignores the filter.
          </p>
          <div class="pg-inspector-rows">
            <PlaygroundTagsSection
              v-for="group in entries.tagCategories.value"
              :key="`${store.avatarStyleName}-${group.category}`"
              :category="group"
            />
          </div>
        </div>
      </template>
    </div>

    <div v-if="actions" class="pg-inspector-actions">
      <PlaygroundActions :seed="seed" @how-to-use="emit('how-to-use')" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.pg-inspector {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;

  /* The sections query this column by name: it is always narrower than
     the old options column, so they take their compact layout. */
  &-body {
    flex: 1;
    min-height: 0;
    padding: 24px 0 24px 24px;
    overflow-y: auto;
    container: pg-options / inline-size;
  }

  /* As high as the back button, so the reset can come and go. */
  &-head {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 36px;
    margin-bottom: 22px;
  }

  /* The title of the open entry, the card title of the site. */
  &-title {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-family: var(--db-font-display);
    font-size: 24px;
    line-height: 30px;
    font-weight: 700;
    color: var(--db-ink);
  }

  /* The arrow stands in the text's margin, so the title keeps its edge. */
  & &-back {
    margin-left: -8px;
    margin-right: -4px;
  }

  &-stack {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }

  /* Rows behind hairlines, closed by one at the end. */
  &-rows {
    border-bottom: 1px solid var(--db-line);
  }

  /* Fixed under the options, whatever is open above. */
  &-actions {
    flex-shrink: 0;
    padding: 16px 0 20px 24px;
    border-top: 1px solid var(--db-line);
    background: var(--db-paper);
  }

  @media (max-width: 959px) {
    &-body {
      padding: 16px 16px 20px;
    }

    &-actions {
      position: sticky;
      bottom: 0;
      padding: 12px 16px 16px;

      /* A phone held sideways: stuck, they would fill half the window. */
      @media (max-height: 560px) {
        position: static;
      }
    }
  }
}
</style>

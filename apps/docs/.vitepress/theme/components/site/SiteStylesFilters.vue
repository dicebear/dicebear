<script setup lang="ts" generic="S extends string">
/**
 * The filters of the styles overview: one collection, any number of licenses,
 * the animated switch and the sort. Every license and the animated switch show
 * how many styles they would list with the other filters as they are.
 */
import { computed } from 'vue';
import { ChevronDown } from '@lucide/vue';
import SiteCheckbox from './SiteCheckbox.vue';
import SiteMenu, { type SiteMenuItem } from './SiteMenu.vue';

export interface SiteStylesFacet {
  value: string;
  label: string;
  count: number;
}

const props = defineProps<{
  collectionOptions: SiteStylesFacet[];
  licenseOptions: SiteStylesFacet[];
  animatedCount: number;
  sortOptions: { label: string; value: S }[];
  /** A line under the sort on what the order is based on. */
  sortHint?: string;
}>();

const collection = defineModel<string>('collection', { required: true });
const selectedLicenses = defineModel<string[]>('licenses', { required: true });
const animated = defineModel<boolean>('animated', { required: true });
const sort = defineModel<S>('sort', { required: true });

const sortLabel = computed(
  () => props.sortOptions.find((option) => option.value === sort.value)?.label,
);

const sortItems = computed<SiteMenuItem[]>(() =>
  props.sortOptions.map((option) => ({
    label: option.label,
    checked: option.value === sort.value,
    command: () => {
      sort.value = option.value;
    },
  })),
);

const collectionLabel = computed(
  () =>
    props.collectionOptions.find((option) => option.value === collection.value)
      ?.label,
);

const collectionItems = computed<SiteMenuItem[]>(() =>
  props.collectionOptions.map((option) => ({
    label: `${option.label} (${option.count})`,
    checked: option.value === collection.value,
    command: () => {
      collection.value = option.value;
    },
  })),
);

function toggleLicense(value: string, on: boolean) {
  selectedLicenses.value = on
    ? [...selectedLicenses.value, value]
    : selectedLicenses.value.filter((v) => v !== value);
}
</script>

<template>
  <div class="site-styles-filters">
    <div class="site-styles-filters-sort">
      <span class="site-styles-filters-label" aria-hidden="true"
        >Collection</span
      >
      <SiteMenu :items="collectionItems" label="Collection" fluid>
        <template #trigger="{ open, toggle }">
          <button
            type="button"
            class="site-styles-filters-sort-button"
            :aria-label="`Collection: ${collectionLabel}`"
            :aria-expanded="open"
            aria-haspopup="menu"
            @click="toggle"
          >
            {{ collectionLabel }}
            <ChevronDown :size="16" aria-hidden="true" />
          </button>
        </template>
      </SiteMenu>
    </div>

    <fieldset class="site-styles-filters-group">
      <legend class="site-styles-filters-label">License</legend>
      <label
        v-for="option in licenseOptions"
        :key="option.value"
        class="site-styles-filters-option"
        :class="{
          'is-empty':
            option.count === 0 && !selectedLicenses.includes(option.value),
        }"
      >
        <SiteCheckbox
          :model-value="selectedLicenses.includes(option.value)"
          @update:model-value="toggleLicense(option.value, $event)"
        />
        {{ option.label }}
        <span class="site-styles-filters-count">{{ option.count }}</span>
      </label>
    </fieldset>

    <fieldset class="site-styles-filters-group">
      <legend class="site-styles-filters-label">Motion</legend>
      <label
        class="site-styles-filters-option"
        :class="{ 'is-empty': animatedCount === 0 && !animated }"
      >
        <SiteCheckbox v-model="animated" />
        Animated only
        <span class="site-styles-filters-count">{{ animatedCount }}</span>
      </label>
    </fieldset>

    <div class="site-styles-filters-sort">
      <span class="site-styles-filters-label" aria-hidden="true">Sort by</span>
      <SiteMenu :items="sortItems" label="Sort by" fluid>
        <template #trigger="{ open, toggle }">
          <button
            type="button"
            class="site-styles-filters-sort-button"
            :aria-label="`Sort by ${sortLabel}`"
            :aria-expanded="open"
            aria-haspopup="menu"
            @click="toggle"
          >
            {{ sortLabel }}
            <ChevronDown :size="16" aria-hidden="true" />
          </button>
        </template>
      </SiteMenu>
      <p v-if="sortHint" class="site-styles-filters-hint">{{ sortHint }}</p>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '../../styles/control' as c;

.site-styles-filters {
  display: flex;
  flex-direction: column;
  gap: 24px;

  &-group {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  /* Group titles: the control label of the set. */
  &-label {
    display: block;
    padding: 0 0 8px;
    font-family: var(--db-font-display);
    font-size: 18px;
    line-height: 26px;
    font-weight: 700;
    color: var(--db-ink);
  }

  /* A license or the motion filter: a checkbox row. */
  &-option {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 44px;
    padding: 0 16px;
    border-radius: 22px;
    font-size: 15px;
    line-height: 24px;
    color: var(--db-ink-2);
    cursor: pointer;
    transition: background-color 0.12s;

    &:hover {
      background: color-mix(in srgb, var(--db-ink) 6%, transparent);
    }
  }

  .is-empty {
    color: var(--db-muted);
  }

  /* The second text color rather than the muted one: it keeps 4.5:1 on the
     ground a row takes on hover too. */
  &-count {
    margin-left: auto;
    font-variant-numeric: tabular-nums;
    color: var(--db-ink-2);
  }

  &-sort {
    display: flex;
    flex-direction: column;
  }

  &-sort-button {
    @include c.control-picker(md);

    justify-content: space-between;
    width: 100%;
    padding: 0 16px;

    svg {
      flex-shrink: 0;
      color: var(--db-muted);
    }
  }

  &-hint {
    margin: 8px 0 0;
    padding: 0 4px;
    font-size: 13px;
    line-height: 20px;
    color: var(--db-muted);
  }
}
</style>

<script setup lang="ts">
/**
 * The styles overview. A search, a filter button and the quick collections
 * sit on top. As long as none of them is used, the page reads like an issue
 * (see SiteStylesMagazine). A search, a filter, a collection or a sort turns
 * it into one flat list of the styles that match, and clearing them all
 * brings the issue back.
 *
 * The URL carries the state, so a link, a reload and the way back from a style
 * find the page as it was, and the collection tiles and band buttons are plain
 * links.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useData, useRoute } from 'vitepress';
import { useTimeoutFn } from '@vueuse/core';
import { SlidersHorizontal, X } from '@lucide/vue';
import type { ThemeOptions } from '@theme/types';
import { useStyleFiltering } from '@theme/composables/useStyleFiltering';
import { useStyleRankings } from '@theme/composables/useStyleRankings';
import {
  NEW_COLLECTION,
  getCollection,
  legacyCategoryCollections,
  newStyles,
  styleCollections,
} from '@theme/config/styleCollections';
import {
  formatGrowth,
  growthDirection,
  trendSortValue,
} from '@theme/utils/statsTrends';
import SiteStylesRow, { type SiteStylesBadge } from './SiteStylesRow.vue';
import SiteStylesFilters, {
  type SiteStylesFacet,
} from './SiteStylesFilters.vue';
import SiteStylesMagazine from './SiteStylesMagazine.vue';
import SitePopover from './SitePopover.vue';
import SiteDialog from './SiteDialog.vue';
import SiteSearch from './SiteSearch.vue';

const { theme } = useData<ThemeOptions>();

const {
  searchQuery,
  selectedLicenses,
  selectedCollection,
  inCollection,
  animatedOnly,
  availableLicenses,
  styleList,
  allStyles,
  matches,
} = useStyleFiltering(theme.value.avatarStyles);

const { rankingByName } = useStyleRankings();
const route = useRoute();

type SortMode = 'name' | 'popular' | 'trending';
const sortBy = ref<SortMode>('name');
const sortOptions: { label: string; value: SortMode }[] = [
  { label: 'Name', value: 'name' },
  { label: 'Most used', value: 'popular' },
  { label: 'Trending', value: 'trending' },
];
const sortHints: Record<SortMode, string | undefined> = {
  name: undefined,
  popular:
    'Ranked by the number of websites that requested the style in the last complete month.',
  trending:
    'The last complete month against the one before. New styles come first.',
};

const ALL = '';

/** The collections a reader can pick, with `new` for the latest release. */
const collectionIds = [
  NEW_COLLECTION,
  ...styleCollections.map((collection) => collection.id),
];

function collectionName(id: string): string {
  if (id === NEW_COLLECTION) return `New in ${newStyles.version}`;

  return getCollection(id)?.name ?? id;
}

/** The filters and the sort as a query string, the way the URL carries them. */
function filtersToSearch(): string {
  const params = new URLSearchParams();
  const query = searchQuery.value.trim();

  if (query) params.set('q', query);
  if (selectedCollection.value) {
    params.set('collection', selectedCollection.value);
  }
  selectedLicenses.value.forEach((value) => params.append('license', value));
  if (animatedOnly.value) params.set('animated', 'true');
  if (sortBy.value !== 'name') params.set('sort', sortBy.value);

  const search = params.toString();

  return search ? `?${search}` : '';
}

let pagePath = '';
let lastSearch = '';

/**
 * Reads the filters from the URL. The old category links of a style page,
 * `/styles/#characters` and `?category=characters`, open the collection that
 * took the category's place.
 */
function applyUrl() {
  if (window.location.pathname !== pagePath) return;
  if (window.location.search === filtersToSearch() && !window.location.hash) {
    return;
  }

  writeUrl.stop();

  const params = new URLSearchParams(window.location.search);
  const legacy = (params.get('category') ?? route.hash.slice(1)).toLowerCase();
  const wanted = params.get('collection') ?? legacyCategoryCollections[legacy];
  const sort = params.get('sort');

  searchQuery.value = params.get('q') ?? '';
  selectedCollection.value =
    wanted && collectionIds.includes(wanted) ? wanted : ALL;
  selectedLicenses.value = params
    .getAll('license')
    .filter((value) => availableLicenses.value.includes(value));
  animatedOnly.value = params.get('animated') === 'true';
  sortBy.value = sortOptions.some((option) => option.value === sort)
    ? (sort as SortMode)
    : 'name';
  lastSearch = filtersToSearch();

  if (legacy || window.location.hash) replaceUrl();

  // A link on this page, such as a band button or a collection tile, swaps
  // the issue for the list under the reader's position. The list starts at
  // the controls instead.
  if (mounted) nextTick(revealResults);
}

/**
 * Replaces the URL without a history entry, and tells the router, which keeps
 * its own copy of the query. Waits for a pause in typing, as Safari limits how
 * often a page may do this.
 */
function replaceUrl() {
  if (window.location.pathname !== pagePath) return;

  history.replaceState(history.state, '', pagePath + filtersToSearch());
  route.query = window.location.search;
  route.hash = '';
}

const writeUrl = useTimeoutFn(replaceUrl, 200, { immediate: false });

/** Writes a pending change at once, before a click can leave the page. */
function flushUrl() {
  if (!writeUrl.isPending.value) return;

  writeUrl.stop();
  replaceUrl();
}

let mounted = false;

onMounted(() => {
  pagePath = window.location.pathname;
  applyUrl();
  lastSearch = filtersToSearch();
  mounted = true;
});

watch(() => route.query + route.hash, applyUrl);

const tools = ref<HTMLElement | null>(null);

/**
 * Switching between the issue and the list changes the page under the
 * controls. Where the controls have scrolled away, the list starts under the
 * header instead of somewhere in the middle of the old page.
 */
function revealResults() {
  const el = tools.value;

  if (!el) return;

  const header = parseFloat(
    getComputedStyle(el).getPropertyValue('--db-header-h'),
  );

  if (el.getBoundingClientRect().top >= header) return;

  el.scrollIntoView({ block: 'start', behavior: 'instant' });
}

watch(
  [searchQuery, selectedCollection, selectedLicenses, animatedOnly, sortBy],
  () => {
    const search = filtersToSearch();

    if (search === lastSearch) return;

    lastSearch = search;
    writeUrl.start();

    if (!filtersOpen.value && !sheetOpen.value) revealResults();
  },
  { flush: 'post' },
);

function count(test: (style: (typeof allStyles.value)[number]) => boolean) {
  return allStyles.value.filter(test).length;
}

const collectionFacets = computed<SiteStylesFacet[]>(() => [
  {
    value: ALL,
    label: 'All styles',
    count: count((s) => matches(s, 'collection')),
  },
  ...collectionIds.map((id) => ({
    value: id,
    label: collectionName(id),
    count: count((s) => inCollection(s, id) && matches(s, 'collection')),
  })),
]);

const licenseOrder = ['CC0 1.0', 'CC BY 4.0', 'MIT', 'Other'];
const licenseLabels: Record<string, string> = {
  Other: "Artist's own terms",
};

const licenseFacets = computed<SiteStylesFacet[]>(() =>
  [...availableLicenses.value]
    .sort((a, b) => licenseOrder.indexOf(a) - licenseOrder.indexOf(b))
    .map((value) => ({
      value,
      label: licenseLabels[value] ?? value,
      count: count(
        (s) => s.licenseNormalized === value && matches(s, 'license'),
      ),
    })),
);

const animatedCount = computed(() =>
  count((s) => s.animated && matches(s, 'animated')),
);

/** How many filters are on, for the badge of the filter button. */
const activeFilters = computed(
  () =>
    (selectedCollection.value ? 1 : 0) +
    selectedLicenses.value.length +
    (animatedOnly.value ? 1 : 0),
);

function clearFilters() {
  searchQuery.value = '';
  selectedCollection.value = ALL;
  selectedLicenses.value = [];
  animatedOnly.value = false;
  sortBy.value = 'name';
}

/** Whether anything turns the issue into the list, the sort included. */
const isListing = computed(
  () =>
    activeFilters.value > 0 ||
    searchQuery.value.trim() !== '' ||
    sortBy.value !== 'name',
);

const activeCollection = computed(() =>
  selectedCollection.value
    ? {
        name: collectionName(selectedCollection.value),
        blurb:
          selectedCollection.value === NEW_COLLECTION
            ? `The styles that came with DiceBear ${newStyles.version} on ${newStyles.date}.`
            : getCollection(selectedCollection.value)?.blurb,
      }
    : null,
);

const resultLabel = computed(() => {
  const total = allStyles.value.length;
  const shown = styleList.value.length;

  return shown === total ? `${total} styles` : `${shown} of ${total} styles`;
});

const filters = ref<InstanceType<typeof SitePopover> | null>(null);
const filtersOpen = ref(false);
const sheetOpen = ref(false);

/**
 * The filters float under their button. A phone has no room under it, so
 * they come up as a sheet from the bottom there instead.
 */
function openFilters(event: MouseEvent) {
  if (window.matchMedia('(max-width: 767px)').matches) {
    sheetOpen.value = true;
  } else {
    filters.value?.toggle(event);
  }
}

watch(sheetOpen, (open) => {
  if (!open) revealResults();
});

// The quick picks next to the search. Most used and trending are sorts, the
// others collections. A pick that is on turns off with a second click.
interface QuickPick {
  label: string;
  count?: number;
  active: boolean;
  toggle: () => void;
}

function collectionPick(id: string): QuickPick {
  return {
    label: collectionName(id).replace(` in ${newStyles.version}`, ''),
    count: count((s) => inCollection(s, id)),
    active: selectedCollection.value === id,
    toggle: () => {
      selectedCollection.value = selectedCollection.value === id ? ALL : id;
    },
  };
}

function sortPick(label: string, value: SortMode): QuickPick {
  return {
    label,
    active: sortBy.value === value,
    toggle: () => {
      sortBy.value = sortBy.value === value ? 'name' : value;
    },
  };
}

const quickPicks = computed<QuickPick[]>(() => [
  collectionPick(NEW_COLLECTION),
  sortPick('Trending', 'trending'),
  sortPick('Most used', 'popular'),
  collectionPick('animated'),
  collectionPick('people'),
  collectionPick('animals'),
  collectionPick('business'),
  collectionPick('kids'),
]);

function usageRank(slug: string): number {
  return rankingByName.value?.[slug]?.rank ?? Number.MAX_SAFE_INTEGER;
}

function trendScore(slug: string): number {
  const row = rankingByName.value?.[slug];
  return row ? trendSortValue(row) : Number.NEGATIVE_INFINITY;
}

/** The trend of a style as text and tone, for the badge in the trending sort. */
function trendBadge(slug: string): SiteStylesBadge | undefined {
  const row = rankingByName.value?.[slug];
  if (!row) {
    return undefined;
  }
  if (row.isNew) {
    return { text: 'New', tone: 'new' };
  }
  return { text: formatGrowth(row.growth), tone: growthDirection(row.growth) };
}

const styles = computed(() => {
  if (sortBy.value === 'name') {
    return styleList.value;
  }
  const list = [...styleList.value];
  if (sortBy.value === 'popular') {
    return list.sort(
      (a, b) =>
        usageRank(a.slug) - usageRank(b.slug) ||
        a.displayName.localeCompare(b.displayName),
    );
  }
  return list.sort(
    (a, b) =>
      trendScore(b.slug) - trendScore(a.slug) ||
      a.displayName.localeCompare(b.displayName),
  );
});

const ranked = computed(() => sortBy.value !== 'name');

/** The four card seeds of a style, for the avatars in its row. */
function rowSeeds(avatars: { seed: string }[]): string[] {
  return avatars.slice(0, 4).map((avatar) => avatar.seed);
}
</script>

<template>
  <div class="site-styles-catalog" @focusout="flushUrl">
    <div ref="tools" class="site-container site-styles-tools">
      <div class="site-styles-search">
        <SiteSearch
          v-model="searchQuery"
          placeholder="Search styles"
          label="Search styles"
          size="lg"
          fluid
        />
        <button
          type="button"
          class="site-btn site-btn-secondary site-btn-lg site-styles-filter-button"
          :class="{ 'is-open': filtersOpen }"
          aria-haspopup="dialog"
          :aria-expanded="filtersOpen || sheetOpen"
          @click="openFilters"
        >
          <SlidersHorizontal :size="18" aria-hidden="true" />
          Filters
          <span v-if="activeFilters" class="site-styles-filter-count">{{
            activeFilters
          }}</span>
        </button>
        <SitePopover
          ref="filters"
          align="right"
          label="Filters"
          @show="filtersOpen = true"
          @hide="filtersOpen = false"
        >
          <template #default="{ hide }">
            <div class="site-styles-filter-panel">
              <SiteStylesFilters
                v-model:collection="selectedCollection"
                v-model:licenses="selectedLicenses"
                v-model:animated="animatedOnly"
                v-model:sort="sortBy"
                :collection-options="collectionFacets"
                :license-options="licenseFacets"
                :animated-count="animatedCount"
                :sort-options="sortOptions"
                :sort-hint="sortHints[sortBy]"
              />
              <div class="site-styles-filter-foot">
                <button
                  type="button"
                  class="site-btn site-btn-ghost"
                  :disabled="!isListing"
                  @click="clearFilters"
                >
                  Reset
                </button>
                <button
                  type="button"
                  class="site-btn site-btn-primary"
                  @click="hide"
                >
                  Show {{ styleList.length }}
                  {{ styleList.length === 1 ? 'style' : 'styles' }}
                </button>
              </div>
            </div>
          </template>
        </SitePopover>
        <SiteDialog v-model:open="sheetOpen" sheet header="Filters">
          <div class="site-styles-sheet">
            <SiteStylesFilters
              v-model:collection="selectedCollection"
              v-model:licenses="selectedLicenses"
              v-model:animated="animatedOnly"
              v-model:sort="sortBy"
              :collection-options="collectionFacets"
              :license-options="licenseFacets"
              :animated-count="animatedCount"
              :sort-options="sortOptions"
              :sort-hint="sortHints[sortBy]"
            />
            <div class="site-styles-sheet-foot">
              <button
                type="button"
                class="site-btn site-btn-secondary"
                :disabled="!isListing"
                @click="clearFilters"
              >
                Reset
              </button>
              <button
                type="button"
                class="site-btn site-btn-primary site-btn-fluid"
                @click="sheetOpen = false"
              >
                Show {{ styleList.length }}
                {{ styleList.length === 1 ? 'style' : 'styles' }}
              </button>
            </div>
          </div>
        </SiteDialog>
      </div>

      <div class="site-styles-picks" role="group" aria-label="Quick picks">
        <button
          v-for="pick in quickPicks"
          :key="pick.label"
          type="button"
          class="site-pill site-pill-outline"
          :class="{ 'is-active': pick.active }"
          :aria-pressed="pick.active"
          @click="pick.toggle"
        >
          {{ pick.label }}
          <span
            v-if="pick.count !== undefined"
            class="site-styles-pick-count"
            >{{ pick.count }}</span
          >
        </button>
      </div>
    </div>

    <SiteStylesMagazine v-if="!isListing" />

    <div v-else class="site-container site-styles-results">
      <div v-if="activeCollection" class="site-styles-results-head">
        <h2 class="site-h2">{{ activeCollection.name }}</h2>
        <p v-if="activeCollection.blurb" class="site-lead">
          {{ activeCollection.blurb }}
        </p>
      </div>

      <div class="site-styles-status">
        <p class="site-styles-status-text" role="status">
          {{ resultLabel }}
          <template v-if="sortBy !== 'name'">
            · by {{ sortBy === 'popular' ? 'use' : 'trend' }}</template
          >
        </p>
        <button
          type="button"
          class="site-btn site-btn-ghost site-btn-sm"
          @click="clearFilters"
        >
          <X :size="16" aria-hidden="true" />
          Back to the overview
        </button>
      </div>
      <p v-if="sortHints[sortBy]" class="site-small site-styles-hint">
        {{ sortHints[sortBy] }}
      </p>

      <div v-if="styles.length" class="site-styles-list">
        <SiteStylesRow
          v-for="(style, index) in styles"
          :key="style.slug"
          :slug="style.slug"
          :display-name="style.displayName"
          :creator="style.creator"
          :license="
            licenseLabels[style.licenseNormalized] ?? style.licenseNormalized
          "
          :animated="style.animated"
          :seeds="rowSeeds(style.avatars)"
          :rank="ranked ? index + 1 : undefined"
          :badge="sortBy === 'trending' ? trendBadge(style.slug) : undefined"
        />
      </div>
      <div v-else class="site-styles-empty">
        <p class="site-text">
          No styles match. Try another word or fewer filters.
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.site-styles-tools {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: clamp(32px, 3.4vw, 48px);
  scroll-margin-top: calc(var(--db-header-h) + 16px);
}

.site-styles-search {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 920px;

  > :first-child {
    flex: 1;
    min-width: 0;
  }
}

.site-styles-filter-button {
  flex-shrink: 0;

  &.is-open {
    background: var(--db-btn-bg);
    color: var(--db-btn-fg);
  }
}

.site-styles-filter-count {
  min-width: 24px;
  padding: 0 6px;
  box-sizing: border-box;
  border-radius: 12px;
  background: var(--db-sun);
  color: #15213b;
  font-size: 14px;
  line-height: 24px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.site-styles-filter-panel {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: min(400px, calc(100vw - 48px));
}

/* Stays at the bottom of the panel while the filters scroll behind it, so the
   way back to the page is always in reach. The negative offset covers the
   padding of the panel. */
.site-styles-filter-foot {
  position: sticky;
  bottom: -16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: -16px;
  padding: 16px 0;
  border-top: 1px solid var(--db-line);
  background: var(--db-panel);
}

.site-styles-sheet {
  display: flex;
  flex-direction: column;
  gap: 28px;
  padding: 4px 16px 0;

  // Stays at the bottom of the sheet while the filters scroll behind it.
  &-foot {
    position: sticky;
    bottom: 0;
    display: flex;
    gap: 8px;
    margin-top: -12px;
    padding: 12px 0 max(16px, env(safe-area-inset-bottom));
    background: var(--db-paper);
  }
}

.site-styles-picks {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.site-styles-pick-count {
  font-family: var(--db-font);
  font-size: 14px;
  font-weight: 500;
  opacity: 0.8;
}

.site-styles-results {
  margin-top: clamp(40px, 5vw, 72px);
  padding-bottom: 96px;

  @media (max-width: 767px) {
    padding-bottom: 64px;
  }

  &-head {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-bottom: clamp(24px, 3vw, 40px);

    h2 {
      margin: 0;
    }

    .site-lead {
      max-width: 680px;
    }
  }
}

.site-styles-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 36px;
  margin-bottom: 4px;

  &-text {
    margin: 0;
    font-size: 15px;
    line-height: 24px;
    font-weight: 600;
    color: var(--db-ink-2);
    font-variant-numeric: tabular-nums;
  }
}

.site-styles-hint {
  margin-bottom: 12px;
}

// The rows stack their text by the width of the list, not of the window, and
// paint their hover surface inside the list's own stacking context.
.site-styles-list {
  display: flex;
  flex-direction: column;
  margin-top: 12px;
  border-bottom: 1px solid var(--db-line);
  container-type: inline-size;
  isolation: isolate;
}

.site-styles-empty {
  padding: 24px 0;
  border-top: 1px solid var(--db-line);
}
</style>

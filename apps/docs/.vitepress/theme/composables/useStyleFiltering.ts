import { ref, computed, type Ref } from 'vue';
import { kebabCase } from 'change-case';
import { styleDisplayName } from '@theme/utils/styleName';
import type { CustomStyleEntry } from '@theme/types';
import {
  CUSTOM_CATEGORY,
  categoryOrder,
  exampleSeeds,
  getStyleCategory,
  normalizeLicense,
} from '@theme/config/styleCategories';
import { getStyleCardSeeds } from '@theme/config/previewRowSeeds';
import {
  ANIMATED_COLLECTION,
  NEW_COLLECTION,
  getCollection,
  newStyles,
  styleCollections,
} from '@theme/config/styleCollections';

type StyleFilter = 'license' | 'category' | 'collection' | 'animated';

interface StyleMeta {
  animated?: boolean;
  meta: {
    license?: { name?: string };
    creator?: string;
  };
}

export function useStyleFiltering(
  styles: Record<string, StyleMeta>,
  customStyles?: Ref<Record<string, CustomStyleEntry>>,
) {
  const searchQuery = ref('');
  const selectedLicenses = ref<string[]>([]);
  const selectedCategories = ref<string[]>([]);
  /** One collection of config/styleCollections.ts, or `new`, or none. */
  const selectedCollection = ref('');
  const animatedOnly = ref(false);

  const allStyles = computed(() => {
    const builtIn = Object.entries(styles)
      .map(([styleName, style]) => {
        const rawLicense = style.meta.license?.name || 'Unknown';

        return {
          name: styleName,
          displayName: styleDisplayName(styleName),
          slug: kebabCase(styleName),
          creator: style.meta.creator || 'Unknown',
          license: rawLicense,
          licenseNormalized: normalizeLicense(rawLicense),
          category: getStyleCategory(kebabCase(styleName)),
          animated: style.animated ?? false,
          isCustom: false,
          // Four seeds picked for this style, so no two avatars on a card look
          // alike and none of them repeats what the style page opens with.
          avatars: getStyleCardSeeds(kebabCase(styleName)).map((seed) => ({
            seed,
          })),
        };
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName));

    if (!customStyles) {
      return builtIn;
    }

    const custom = Object.entries(customStyles.value).map(([key, entry]) => ({
      name: key,
      displayName: entry.name,
      slug: key,
      creator: CUSTOM_CATEGORY,
      license: 'Unknown',
      licenseNormalized: 'Unknown',
      category: CUSTOM_CATEGORY,
      animated: false,
      isCustom: true,
      // A style someone uploaded has no generated row, so these cards fall back
      // to the shared example seeds.
      avatars: exampleSeeds.map((seed) => ({
        seed,
      })),
    }));

    return [...custom, ...builtIn];
  });

  const availableLicenses = computed(() => {
    const licenses = new Set(allStyles.value.map((s) => s.licenseNormalized));

    return Array.from(licenses).sort();
  });

  const availableCategories = computed(() => {
    const categories = new Set(allStyles.value.map((s) => s.category));

    return Array.from(categories).sort(
      (a, b) => categoryOrder.indexOf(a) - categoryOrder.indexOf(b),
    );
  });

  function inCollection(
    style: (typeof allStyles.value)[number],
    id: string,
  ): boolean {
    if (style.isCustom) return false;
    if (id === NEW_COLLECTION) return newStyles.styles.includes(style.slug);
    if (id === ANIMATED_COLLECTION) return style.animated;

    return getCollection(id)?.styles.includes(style.slug) ?? false;
  }

  /** A search for "kids" or "robots" finds the styles of that collection. */
  function matchesCollectionName(
    style: (typeof allStyles.value)[number],
    query: string,
  ): boolean {
    return (
      query.length >= 3 &&
      styleCollections.some(
        (collection) =>
          collection.name.toLowerCase().includes(query) &&
          inCollection(style, collection.id),
      )
    );
  }

  /**
   * Whether a style passes the current filters. `ignore` leaves one filter
   * out, which gives the count a filter option would show if it were chosen.
   */
  function matches(
    style: (typeof allStyles.value)[number],
    ignore?: StyleFilter,
  ): boolean {
    const query = searchQuery.value.toLowerCase().trim();

    if (
      query &&
      !style.displayName.toLowerCase().includes(query) &&
      !style.creator.toLowerCase().includes(query) &&
      !matchesCollectionName(style, query)
    ) {
      return false;
    }

    if (
      ignore !== 'collection' &&
      selectedCollection.value &&
      !inCollection(style, selectedCollection.value)
    ) {
      return false;
    }

    if (
      ignore !== 'license' &&
      selectedLicenses.value.length > 0 &&
      !selectedLicenses.value.includes(style.licenseNormalized)
    ) {
      return false;
    }

    if (
      ignore !== 'category' &&
      selectedCategories.value.length > 0 &&
      !selectedCategories.value.includes(style.category)
    ) {
      return false;
    }

    if (ignore !== 'animated' && animatedOnly.value && !style.animated) {
      return false;
    }

    return true;
  }

  const styleList = computed(() =>
    allStyles.value.filter((style) => matches(style)),
  );

  const groupedStyles = computed(() => {
    const groups: Record<string, typeof styleList.value> = {};
    for (const style of styleList.value) {
      if (!groups[style.category]) {
        groups[style.category] = [];
      }

      groups[style.category].push(style);
    }

    const sortedGroups: typeof groups = {};
    for (const cat of categoryOrder) {
      if (groups[cat]) {
        sortedGroups[cat] = groups[cat];
      }
    }

    return sortedGroups;
  });

  const totalStyles = computed(() => Object.keys(styles).length);

  return {
    searchQuery,
    selectedLicenses,
    selectedCategories,
    selectedCollection,
    inCollection,
    animatedOnly,
    allStyles,
    matches,
    availableLicenses,
    availableCategories,
    styleList,
    groupedStyles,
    totalStyles,
  };
}

import { ref, onMounted } from 'vue';

const STATS_API_URL = 'https://api.dicebear.com/stats.json';

/** The registries the ports are published on. */
export type Registry = 'npm' | 'packagist' | 'pypi' | 'crates';

/**
 * Everything the stats API reports, per complete month and keyed YYYY-MM.
 * normalizeStats fills in what a response lacks, so every record is there.
 */
export interface StatsMonthly {
  /** Requests to the hosted API. */
  requests: Record<string, number>;
  /** Bytes the CDN served. */
  traffic: Record<string, number>;
  /**
   * Package downloads per registry. A registry's latest month appears once
   * its last day has been counted, so it may end a month before the others.
   */
  downloads: Partial<Record<Registry, Record<string, number>>>;
  /** Stars dicebear/dicebear gained. */
  stars: Record<string, number>;
  /** Unique referer hosts. */
  referers: Record<string, number>;
  /** Unique referer hosts per style, ranked per month. */
  styles: Record<string, [string, number][]>;
  versions: Record<string, [string, number][]>;
  formats: Record<string, [string, number][]>;
  /**
   * Unique referer hosts per style creator. A website using several styles
   * of a creator counts once.
   */
  creators: Record<string, [string, number][]>;
  /**
   * Months whose logs were only partially collected. Their referer counts
   * are removed from the records above, so charts and trends skip them.
   */
  gaps: string[];
}

export interface StatsData {
  monthly: StatsMonthly;
}

const rawData = ref<StatsData | null>(null);
/** The last attempt to load the figures failed, so a page can say so. */
export const apiStatsFailed = ref(false);
let fetching: Promise<void> | null = null;

export interface MonthlyEntry {
  key: string;
  total: number;
}

/** The months of a monthly record, oldest first. */
export function monthEntries(
  record: Record<string, number> | undefined,
): MonthlyEntry[] {
  return Object.keys(record ?? {})
    .sort()
    .map((key) => ({ key, total: record![key] }));
}

export function formatMonthKey(
  key: string,
  options: Intl.DateTimeFormatOptions,
): string {
  const [y, m] = key.split('-');

  return new Date(Number(y), Number(m) - 1).toLocaleDateString('en', options);
}

/** The number of days in a month, keyed YYYY-MM. */
export function daysInMonth(key: string): number {
  const [year, month] = key.split('-').map(Number);

  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Fills in what a response may lack, so no page has to guard every record.
 * A browser may still hold a response from before a record existed.
 */
function normalizeStats(data: { monthly?: Partial<StatsMonthly> }): StatsData {
  const monthly = data.monthly ?? {};

  return {
    monthly: {
      requests: monthly.requests ?? {},
      traffic: monthly.traffic ?? {},
      downloads: monthly.downloads ?? {},
      stars: monthly.stars ?? {},
      referers: monthly.referers ?? {},
      styles: monthly.styles ?? {},
      versions: monthly.versions ?? {},
      formats: monthly.formats ?? {},
      creators: monthly.creators ?? {},
      gaps: monthly.gaps ?? [],
    },
  };
}

async function doFetch() {
  try {
    const res = await fetch(STATS_API_URL);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    rawData.value = normalizeStats(await res.json());
    apiStatsFailed.value = false;
  } catch (err) {
    apiStatsFailed.value = !rawData.value;
    console.warn('[useApiStats] Failed to fetch stats:', err);
  } finally {
    fetching = null;
  }
}

function ensureFetched() {
  if (!rawData.value && !fetching) {
    fetching = doFetch();
  }
}

export function useApiStatsRaw() {
  onMounted(ensureFetched);

  return rawData;
}

/**
 * The same payload without the fetch-on-mount hookup, for module-scope
 * derivations that cannot register lifecycle hooks (useStyleRankings).
 */
export const apiStatsData = rawData;

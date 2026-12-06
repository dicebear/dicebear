/**
 * The GitHub star counts of DiceBear and the compared libraries, formatted
 * as "10.2k". The page renders with the counts fetched at build time, then
 * swaps in the current ones from the stats service after mount, so a count
 * no longer waits for the next deploy. A failed request keeps the build
 * counts.
 */
import { computed, onMounted, ref } from 'vue';
import { useData } from 'vitepress';
import type { ThemeOptions } from '@theme/types';
import { formatStars } from '@theme/utils/format';

const GITHUB_STATS_URL = 'https://api.dicebear.com/github.json';

const live = ref<Record<string, string>>({});
let requested = false;

async function fetchStars() {
  try {
    const res = await fetch(GITHUB_STATS_URL);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data: { stars?: Record<string, number> } = await res.json();

    live.value = Object.fromEntries(
      Object.entries(data.stars ?? {})
        .filter(([, count]) => Number.isFinite(count))
        .map(([repo, count]) => [repo, formatStars(count)]),
    );
  } catch (err) {
    console.warn('[useGithubStars] Failed to fetch stars:', err);
  }
}

export function useGithubStars() {
  const { theme } = useData<ThemeOptions>();

  onMounted(() => {
    if (!requested) {
      requested = true;
      void fetchStars();
    }
  });

  return computed<Record<string, string>>(() => ({
    ...theme.value.githubStars,
    ...live.value,
  }));
}

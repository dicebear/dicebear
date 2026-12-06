<script setup lang="ts">
/**
 * The statistics page: the head, the figures as color tiles (the request
 * rate first, then the latest complete month), the months as bars with one
 * chip per source, the style rankings with a podium, and the shares of API
 * versions and output formats. Everything arrives after mount; the tiles
 * keep their room until then.
 */
import { computed, ref, watch } from 'vue';
import { formatNumber } from '@theme/utils/format';
import { apiStatsFailed } from '@theme/composables/useApiStats';
import { spellNumber, useStatsCharts } from '@theme/composables/useStatsCharts';
import { useStyleRankings } from '@theme/composables/useStyleRankings';
import SiteAvatar from './SiteAvatar.vue';
import SiteNotice from './SiteNotice.vue';
import SitePageHead from './SitePageHead.vue';
import SiteSection from './SiteSection.vue';
import SiteStat from './SiteStat.vue';
import SiteStatsRankings from './SiteStatsRankings.vue';
import SiteStatsShares from './SiteStatsShares.vue';

const {
  rankings,
  currentMonthLabel,
  requests,
  downloads,
  stars,
  requestsPerSecond,
  month,
  versions,
  formats,
} = useStatsCharts();

const { monthly } = useStyleRankings();

/** The websites of the month the rankings stand for. */
const rankedWebsites = computed(() => {
  const referers = monthly.value?.referers;
  const key = referers ? Object.keys(referers).sort().at(-1) : undefined;

  return key && referers ? referers[key] : null;
});

const perSecond = computed(() =>
  requestsPerSecond.value ? Math.round(requestsPerSecond.value) : null,
);

const perDay = computed(() => {
  if (!requestsPerSecond.value) return null;

  const day = spellNumber(requestsPerSecond.value * 86400);

  return `${day.value} ${day.unit}`.trim();
});

/** The stickers around the rate, placed by hand, each on its own beat. */
const CLOUD = [
  { style: 'avataaars', x: 5, y: 6, w: 22, turn: -8, time: 7.2, delay: -1.4 },
  {
    style: 'notionists',
    x: 42,
    y: 3,
    w: 16.5,
    turn: 6,
    time: 5.8,
    delay: -4.1,
  },
  { style: 'thumbs', x: 70, y: 26, w: 20, turn: -5, time: 6.6, delay: -2.7 },
  { style: 'lorelei', x: 21, y: 44, w: 18.5, turn: 7, time: 8.1, delay: -5.6 },
  { style: 'bottts', x: 54, y: 58, w: 15.5, turn: -6, time: 6.1, delay: -0.8 },
  { style: 'pixel-art', x: 2, y: 70, w: 14, turn: 5, time: 7.7, delay: -3.5 },
  { style: 'shapes', x: 83, y: 70, w: 13, turn: 8, time: 5.5, delay: -2.2 },
];

/* Month by month */

const MONTHS = 12;
const LABELS = 6;

const source = ref('api');

const sources = computed(() => [
  { key: 'api', label: 'HTTP API' },
  ...downloads.value.map((chart) => ({ key: chart.key, label: chart.label })),
  ...(stars.value ? [{ key: 'stars', label: 'New GitHub stars' }] : []),
]);

const series = computed(() => {
  if (source.value === 'api') return requests.value ?? null;
  if (source.value === 'stars') return stars.value;

  return (
    downloads.value.find((item) => item.key === source.value)?.series ?? null
  );
});

const bars = computed(() => {
  const s = series.value;

  if (!s) return [];

  const labels = s.labels.slice(-MONTHS);
  const values = s.values.slice(-MONTHS);
  const top = Math.max(...values, 1);

  return values.map((value, index) => ({
    label: labels[index],
    value,
    height: `${Math.max(2, (value / top) * 100).toFixed(1)}%`,
    // Older months fade, the latest stands in full color.
    opacity: (0.35 + (0.65 * index) / Math.max(1, values.length - 1)).toFixed(
      2,
    ),
  }));
});

/**
 * The month the readout above the bars shows, the latest by default. A
 * tap, a drag along the bars or the mouse picks another, so the exact
 * values are within reach on a phone too, where no tooltip appears.
 */
const picked = ref<number | null>(null);

watch(source, () => {
  picked.value = null;
});

const active = computed(() => {
  const list = bars.value;

  if (list.length === 0) return null;

  const index = Math.min(picked.value ?? list.length - 1, list.length - 1);

  return { index, ...list[index] };
});

/** 1.84 billion, 434,512: the picked value as a person would say it. */
const activeFigure = computed(() =>
  active.value ? spellNumber(active.value.value) : null,
);

function pick(event: PointerEvent) {
  const target = event.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const count = bars.value.length;

  if (count === 0 || rect.width === 0) return;

  const index = Math.floor(((event.clientX - rect.left) / rect.width) * count);

  picked.value = Math.max(0, Math.min(count - 1, index));
}

/** A mouse that leaves hands back to the latest month, a finger does not. */
function unpick(event: PointerEvent) {
  if (event.pointerType === 'mouse') picked.value = null;
}

/** While a month is picked the others step back, the latest included. */
function barOpacity(bar: { opacity: string }, index: number): string {
  if (index === active.value?.index) return '1';
  if (picked.value === null) return bar.opacity;

  return (Number(bar.opacity) * 0.45).toFixed(2);
}

const axis = computed(() => {
  const list = bars.value;

  if (list.length <= LABELS) return list.map((bar) => bar.label);

  const step = (list.length - 1) / (LABELS - 1);

  return Array.from(
    { length: LABELS },
    (_, i) => list[Math.round(i * step)].label,
  );
});

const chartLabel = computed(() => {
  const list = bars.value;
  const name = sources.value.find((s) => s.key === source.value)?.label;

  if (list.length === 0) return `Monthly totals for ${name}`;

  const first = list[0];
  const last = list[list.length - 1];

  return `Monthly totals for ${name} over the last ${list.length} complete months, from ${formatNumber(first.value)} in ${first.label} to ${formatNumber(last.value)} in ${last.label}`;
});
</script>

<template>
  <div class="site-stats-page">
    <SitePageHead
      :crumbs="[{ text: 'Home', link: '/' }, { text: 'Statistics' }]"
      title="In numbers"
    >
      Every avatar the hosted API serves is counted, the package registries
      report their downloads and GitHub reports the stars. All figures cover
      complete calendar months.
    </SitePageHead>

    <div v-if="apiStatsFailed" class="site-container">
      <SiteNotice tone="warn" role="alert">
        The figures could not be loaded right now. Please try again later.
      </SiteNotice>
    </div>

    <section class="site-stats-page-figures" aria-label="The figures">
      <div class="site-box is-sky site-stats-page-rate">
        <SiteStat
          size="xl"
          :value="perSecond?.toLocaleString('en-US') ?? '\xa0'"
          label="avatars a second"
          :note="
            month && perDay
              ? `On average in ${month.label}. That is ${perDay} a day.`
              : undefined
          "
        />
        <div class="site-stats-page-cloud" aria-hidden="true">
          <SiteAvatar
            v-for="item in CLOUD"
            :key="item.style"
            sticker
            :style-name="item.style"
            :options="{ seed: 'Felix' }"
            :style="{
              left: `${item.x}%`,
              top: `${item.y}%`,
              width: `${item.w}%`,
              transform: `rotate(${item.turn}deg)`,
              animationDuration: `${item.time}s`,
              animationDelay: `${item.delay}s`,
            }"
          />
        </div>
      </div>

      <div class="site-grid">
        <div class="site-box is-tile is-sun">
          <SiteStat
            :value="month?.requests.value ?? '\xa0'"
            :unit="month?.requests.unit"
            label="API requests"
            :note="month?.label"
          />
        </div>
        <div
          v-if="!month || month.websites !== null"
          class="site-box is-tile is-lilac"
        >
          <SiteStat
            :value="month?.websites?.toLocaleString('en-US') ?? '\xa0'"
            label="websites"
            :note="month?.label"
          />
        </div>
        <div class="site-box is-tile is-mint">
          <SiteStat
            :value="month?.traffic?.value ?? '\xa0'"
            :unit="month?.traffic?.unit"
            label="served through the CDN"
            :note="month?.label"
          />
        </div>
      </div>

      <div class="site-box is-tile is-soft site-stats-page-downloads">
        <SiteStat
          :value="month?.downloads?.value ?? '\xa0'"
          :unit="month?.downloads?.unit"
          label="downloads"
          :note="month ? `${month.label}, all registries` : undefined"
        />
        <div class="site-stats-page-registries">
          <div
            v-for="registry in month?.registries ?? []"
            :key="registry.label"
            class="site-box is-inset"
          >
            <SiteStat
              size="sm"
              :value="registry.value"
              :label="registry.label"
            />
          </div>
        </div>
      </div>
    </section>

    <SiteSection
      tone="lilac"
      layout="stack"
      title="Month by month"
      hint="Monthly totals for the hosted HTTP API and the package registries, and the stars the GitHub repository gained each month. A month shows up once it is complete."
      class="site-stats-page-months"
    >
      <div class="site-stats-page-sources" role="group" aria-label="Source">
        <button
          v-for="item in sources"
          :key="item.key"
          type="button"
          class="site-pill site-pill-outline"
          :aria-pressed="source === item.key"
          @click="source = item.key"
        >
          {{ item.label }}
        </button>
      </div>
      <div class="site-stats-page-chart">
        <SiteStat
          size="sm"
          class="site-stats-page-readout"
          aria-hidden="true"
          :value="activeFigure?.value ?? '\xa0'"
          :unit="activeFigure?.unit"
          :label="active?.label ?? '\xa0'"
        />
        <div
          class="site-stats-page-bars"
          role="img"
          :aria-label="chartLabel"
          @pointerdown="pick"
          @pointermove="pick"
          @pointerleave="unpick"
        >
          <span
            v-for="(bar, index) in bars"
            :key="bar.label"
            :style="{ height: bar.height, opacity: barOpacity(bar, index) }"
          ></span>
        </div>
        <div class="site-stats-page-axis" aria-hidden="true">
          <span v-for="label in axis" :key="label">{{ label }}</span>
        </div>
      </div>
    </SiteSection>

    <SiteStatsRankings
      v-if="rankings && currentMonthLabel"
      :rows="rankings"
      :month-label="currentMonthLabel"
      :websites="rankedWebsites"
    />

    <SiteSection
      v-if="versions.length || formats.length"
      tone="soft"
      layout="stack"
      title="Versions and formats"
      class="site-stats-page-shares"
    >
      <div class="site-pair is-top">
        <SiteStatsShares
          title="API versions"
          :lead="`Share of the websites active in ${currentMonthLabel ?? ''}.`"
          :items="versions"
        />
        <SiteStatsShares
          title="Output formats"
          lead="Share of the websites active in the same month."
          :items="formats"
        />
      </div>
    </SiteSection>
    <div class="site-end"></div>
  </div>
</template>

<style scoped lang="scss">
.site-stats-page {
  /* The figures: a column of tiles, as wide as a block. */
  &-figures {
    display: flex;
    flex-direction: column;
    gap: var(--db-edge);
    width: min(var(--db-content), 100% - 2 * var(--db-wrap));
    margin: clamp(40px, 5vw, 72px) auto 0;
  }

  &-rate {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 24px clamp(32px, 4vw, 64px);
    padding: clamp(32px, 4.5vw, 64px);
    border-radius: var(--db-radius-block);

    > .site-stat {
      flex: 1 1 360px;
    }
  }

  /* Stickers scattered around the rate, placed in percent of the cloud.
     They float on `translate` and `rotate` alone, which the compositor runs
     without layout or paint, and keep the tilt set in `transform`. */
  &-cloud {
    --float: clamp(5px, 0.8vw, 12px);

    position: relative;
    flex: 1 1 320px;
    max-width: 520px;
    aspect-ratio: 1.25;

    > :deep(.site-sticker) {
      position: absolute;
    }

    @media (prefers-reduced-motion: no-preference) {
      > :deep(.site-sticker) {
        animation: site-stats-float 6s ease-in-out infinite alternate;
      }
    }
  }

  &-downloads {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 24px clamp(32px, 4vw, 64px);

    > .site-stat {
      flex: 0 1 360px;
    }
  }

  &-registries {
    display: grid;
    flex: 999 1 420px;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 12px;
  }

  &-months {
    margin-top: var(--db-edge);
  }

  &-sources {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  &-readout {
    margin-bottom: 20px;
  }

  /* Bars with round tops, the older months fainter. The picked month stands
     in full color. A sideways drag picks months, an up or down one still
     scrolls the page. */
  &-bars {
    display: flex;
    align-items: flex-end;
    gap: 0.8%;
    height: clamp(240px, 28vw, 380px);
    touch-action: pan-y;
    cursor: pointer;

    > span {
      flex: 1;
      border-radius: 999px 999px 4px 4px;
      background: var(--db-accent);
      transition:
        height 0.4s var(--ease-smooth),
        opacity 0.15s;
    }
  }

  &-axis {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    margin-top: 14px;
    overflow: hidden;
    font-family: var(--db-font-display);
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
    color: var(--db-ink-2);
    white-space: nowrap;

    /* A phone has room for the two ends of the time span. */
    @media (max-width: 599px) {
      > :not(:first-child, :last-child) {
        display: none;
      }
    }
  }
}

@keyframes site-stats-float {
  from {
    translate: 0 calc(-1 * var(--float));
    rotate: -1.5deg;
  }

  to {
    translate: 0 var(--float);
    rotate: 1.5deg;
  }
}
</style>

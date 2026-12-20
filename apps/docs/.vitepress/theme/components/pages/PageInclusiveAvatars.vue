<script setup lang="ts">
/**
 * Avatars for everyone: what Jonna and Jonna Kids draw. A group photo, one face
 * at a time, a hair and a skin tone picker to try, the numbers, the places
 * avatars show up, and the URL to start with. Nothing on the page points at
 * a hearing aid or a head covering, they are part of the people.
 */
import { computed, ref } from 'vue';
import { RefreshCw } from '@lucide/vue';
import {
  closingFaces,
  faces,
  hairChoices,
  hairPerson,
  skinPerson,
  type InclusiveStyle,
} from '@theme/config/inclusiveAvatars';
import { getAvatarApiUrl } from '@theme/utils/avatar/api';
import { numberWord, numberWordCapitalized } from '@theme/utils/numberWord';
import { data } from './inclusiveAvatars.data';
import SiteAvatar from '../site/SiteAvatar.vue';
import SiteClosing from '../site/SiteClosing.vue';
import SiteInclusiveFeature from '../site/SiteInclusiveFeature.vue';
import SiteInclusiveFigma from '../site/SiteInclusiveFigma.vue';
import SiteInclusiveHead from '../site/SiteInclusiveHead.vue';
import SiteInclusiveNumbers from '../site/SiteInclusiveNumbers.vue';
import SiteInclusivePlaces from '../site/SiteInclusivePlaces.vue';
import SiteSegmented from '../site/SiteSegmented.vue';
import UiCode from '../ui/UiCode.vue';

const faceIndex = ref(0);
const face = computed(() => faces[faceIndex.value % faces.length]);

function nextFace() {
  faceIndex.value = (faceIndex.value + 1) % faces.length;
}

const hairStyles = [
  { value: 'jonna', label: 'Jonna' },
  { value: 'jonna-kids', label: 'Jonna Kids' },
] as const;
const hairStyle = ref<InclusiveStyle>('jonna');
const hairIndex = ref(0);
const choices = computed(() => hairChoices(hairStyle.value));
const hair = computed(() => choices.value[hairIndex.value]);
const hairCount = computed(() =>
  hairStyle.value === 'jonna' ? data.jonna.hair : data.kids.hair,
);
const hairLook = computed(() =>
  hairPerson(hairStyle.value, hair.value.variant),
);
const playgroundUrl = computed(
  () =>
    `/playground/?style=${hairStyle.value}` +
    (hair.value.variant === 'skullcap' ? '&preset=skullcap' : ''),
);

/** The tones in the order of the definition, from dark to light. */
const skinTones = [
  '#7d4a38',
  '#8f5740',
  '#a0643e',
  '#b5774a',
  '#cd884b',
  '#dea569',
  '#f2ba8f',
  '#fccca6',
];
const skin = ref(3);
const skinLook = computed(() => ({
  ...skinPerson,
  options: { ...skinPerson.options, skinColor: [skinTones[skin.value]] },
}));

const apiUrl = computed(() =>
  getAvatarApiUrl(hairStyle.value, { seed: 'Your-Name' }),
);
</script>

<template>
  <SiteInclusiveHead />

  <SiteInclusiveFeature
    id="someone-new"
    tone="soft"
    title="Every seed, someone new"
    :person="face"
    :alt="`A ${face.style === 'jonna' ? 'Jonna' : 'Jonna Kids'} avatar`"
    :turn="faceIndex % 2 ? 2 : -2"
  >
    <template #lead>
      Hearing aids, grey hair, freckles and beards turn up the way glasses do:
      now and then, as part of the person.
    </template>
    <button
      type="button"
      class="site-btn site-btn-lg site-btn-primary"
      @click="nextFace"
    >
      <RefreshCw :size="20" aria-hidden="true" />
      Show someone else
    </button>
  </SiteInclusiveFeature>

  <SiteInclusiveFeature
    id="hair"
    tone="mint"
    reverse
    :turn="2"
    :title="`${hairCount} hairstyles and head coverings`"
    :person="hairLook"
    :alt="`${hairStyle === 'jonna' ? 'Jonna' : 'Jonna Kids'} avatar with ${hair.label.toLowerCase()}`"
  >
    <template #lead>
      Try locs, a skullcap (kippah), a turban or a headscarf. Switch between
      Jonna and Jonna Kids to see how each one fits.
    </template>
    <SiteSegmented
      v-model="hairStyle"
      :options="hairStyles"
      aria-label="Avatar style"
    />
    <div
      class="page-inclusive-chips"
      role="group"
      aria-label="Hair and head covering"
    >
      <button
        v-for="(choice, index) in choices"
        :key="choice.variant"
        type="button"
        class="site-pill site-pill-outline"
        :aria-pressed="index === hairIndex"
        @click="hairIndex = index"
      >
        {{ choice.label }}
      </button>
    </div>
    <a
      v-if="hair.variant === 'skullcap'"
      :href="playgroundUrl"
      class="site-link"
    >
      Customize this skullcap in the Playground
    </a>
  </SiteInclusiveFeature>

  <SiteInclusiveFeature
    id="skin"
    tone="lilac"
    :title="`${numberWordCapitalized(skinTones.length)} skin tones`"
    :person="skinLook"
    :alt="`Jonna avatar, skin tone ${skin + 1} of ${skinTones.length}`"
  >
    <template #lead>
      The seed picks one of {{ numberWord(skinTones.length) }} tones. Set
      <code class="site-code">skinColor</code> to choose one yourself or to
      narrow the range.
    </template>
    <fieldset class="page-inclusive-skin">
      <legend class="sr-only">Skin tone</legend>
      <label
        v-for="(tone, index) in skinTones"
        :key="tone"
        class="page-inclusive-skin-dot"
        :style="{ background: tone }"
      >
        <input
          v-model="skin"
          class="sr-only"
          type="radio"
          name="skin-tone"
          :value="index"
        />
        <span class="sr-only">Skin tone {{ index + 1 }}</span>
      </label>
    </fieldset>
  </SiteInclusiveFeature>

  <SiteInclusiveNumbers />

  <SiteInclusivePlaces />

  <SiteInclusiveFigma />

  <SiteClosing title="Your users, drawn" tone="coral">
    <template #avatars>
      <SiteAvatar
        v-for="person in closingFaces"
        :key="`${person.seed}-${person.options?.hairVariant ?? ''}`"
        sticker
        mode="library"
        :style-name="person.style"
        :options="{ seed: person.seed, ...person.options }"
      />
    </template>
    <template #body>
      <UiCode class="page-inclusive-url" lang="url" :code="apiUrl">
        <template #label>HTTP API</template>
      </UiCode>
      <p class="site-body">
        Both styles are CC0 and available through the 11.x HTTP API. To try a
        skullcap, choose the Skullcap preset in the Playground.
      </p>
    </template>
    <a :href="playgroundUrl" class="site-btn site-btn-lg site-btn-primary">
      Open the Playground
    </a>
    <a href="/styles/jonna/" class="site-btn site-btn-lg site-btn-secondary">
      Jonna
    </a>
    <a
      href="/styles/jonna-kids/"
      class="site-btn site-btn-lg site-btn-secondary"
    >
      Jonna Kids
    </a>
  </SiteClosing>
</template>

<style scoped lang="scss">
.page-inclusive-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.page-inclusive-skin {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 0;
  padding: 4px;
  border: 0;

  &-dot {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    box-shadow: 0 0 0 3px rgb(255 255 255 / 70%);
    cursor: pointer;
    transition: box-shadow 0.12s;

    /* The chosen tone: a white gap and an ink ring, 3:1 on lilac by itself. */
    &:has(:checked) {
      box-shadow:
        0 0 0 3px #ffffff,
        0 0 0 6px var(--db-ink);
    }

    &:has(:focus-visible) {
      outline: 2px solid var(--db-focus);
      outline-offset: 8px;
    }
  }
}

.page-inclusive-url {
  width: 100%;
  text-align: left;
}
</style>

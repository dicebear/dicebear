<script setup lang="ts">
/**
 * Jonna and Jonna Kids where avatars usually show up: a comment thread, a
 * class list and a team page, as three white cards of equal height.
 */
import { chat, classmates, team } from '@theme/config/inclusiveAvatars';
import SiteAvatar from './SiteAvatar.vue';
</script>

<template>
  <section
    class="site-box is-block is-sky site-inclusive-places"
    aria-labelledby="places-title"
  >
    <div class="site-inclusive-places-head">
      <h2 id="places-title" class="site-h2">Where people meet</h2>
      <p class="site-body">
        Comment threads, class lists and team pages. Flat colors and a thin ink
        line sit well next to real photos.
      </p>
    </div>
    <div class="site-inclusive-places-cards">
      <div class="site-box is-card site-inclusive-places-card">
        <h3 class="site-control">#design-review</h3>
        <div
          v-for="message in chat"
          :key="message.seed"
          class="site-inclusive-places-message"
        >
          <SiteAvatar
            mode="library"
            :size="44"
            :style-name="message.style"
            :options="{ seed: message.seed, ...message.options }"
          />
          <div>
            <p class="site-text site-inclusive-places-from">
              <strong>{{ message.name }}</strong>
              <span class="site-small">{{ message.time }}</span>
            </p>
            <p class="site-text">{{ message.text }}</p>
          </div>
        </div>
      </div>
      <div class="site-box is-card site-inclusive-places-card">
        <h3 class="site-control">Class 4b</h3>
        <ul class="site-inclusive-places-class">
          <li v-for="child in classmates" :key="child.seed">
            <SiteAvatar
              mode="library"
              :style-name="child.style"
              :options="{ seed: child.seed, ...child.options }"
            />
            <span>{{ child.name }}</span>
          </li>
        </ul>
      </div>
      <div class="site-box is-card site-inclusive-places-card">
        <h3 class="site-control">Team</h3>
        <ul class="site-inclusive-places-team">
          <li v-for="member in team" :key="member.seed">
            <SiteAvatar
              mode="library"
              :size="44"
              :style-name="member.style"
              :options="{ seed: member.seed, ...member.options }"
            />
            <span>
              <strong>{{ member.name }}</strong>
              <span class="site-small">{{ member.role }}</span>
            </span>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.site-inclusive-places {
  display: flex;
  flex-direction: column;
  gap: clamp(24px, 2.6vw, 36px);

  /* The title on one line, the short text beside it at the right. */
  &-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px 48px;

    .site-body {
      max-width: 460px;
    }
  }

  &-cards {
    display: grid;
    /* Three cards in a row, or one below the other: never two and one. */
    grid-template-columns: repeat(3, minmax(0, 1fr));

    @media (max-width: 1099px) {
      grid-template-columns: minmax(0, 1fr);
    }
    gap: clamp(14px, 1.6vw, 22px);
  }

  /* The cards of a row are as high as the highest. */
  &-card {
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;
    color: var(--db-ink);

    h3 {
      margin: 0;
    }
  }

  &-message {
    display: flex;
    gap: 12px;

    .site-text {
      color: var(--db-ink);
    }

    strong {
      font-family: var(--db-font-display);
    }
  }

  /* The name and the time of a message, side by side. */
  &-from {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &-class {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));

    /* A card across the whole block seats the class in one row. */
    @media (min-width: 560px) and (max-width: 1099px) {
      grid-template-columns: repeat(8, minmax(0, 1fr));
    }

    gap: 12px 10px;

    li {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      min-width: 0;
      font-family: var(--db-font-display);
      font-size: 13px;
      line-height: 16px;
      font-weight: 600;
    }
  }

  &-team {
    display: flex;
    flex-direction: column;
    gap: 12px;

    li {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    li > span {
      display: flex;
      flex-direction: column;
    }

    strong {
      font-family: var(--db-font-display);
      font-size: 16px;
      line-height: 22px;
    }
  }
}
</style>

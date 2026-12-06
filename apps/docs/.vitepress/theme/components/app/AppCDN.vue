<script setup lang="ts">
import { ref } from 'vue';
import { UiContainer, UiSection, UiSectionHeader, UiCard } from '../ui';
import { useVisibility } from '../../composables/useVisibility';

const sectionRef = ref();
const isVisible = useVisibility(sectionRef, { threshold: 0.15 });
</script>

<template>
  <UiSection ref="sectionRef" :class="{ visible: isVisible }" divider>
    <template #background>
      <div class="app-cdn-gradient"></div>
    </template>
    <UiContainer>
      <UiSectionHeader
        class="app-cdn-header"
        badge="Content Delivery Network"
        headline="Lightning fast, <strong>globally delivered</strong>"
        description="Our HTTP-API is powered by a global CDN — delivering avatars with low latency, high reliability, and completely free of charge."
      />

      <div class="app-cdn-content">
        <UiCard padding="xl" radius="lg" class="app-cdn-card">
          <div class="app-cdn-card-layout">
            <div class="app-cdn-card-info">
              <div class="app-cdn-sponsor">
                <a
                  href="https://bunny.net/"
                  class="app-cdn-logo-link"
                  target="_blank"
                  rel="noopener sponsored"
                >
                  <img
                    src="/sponsors/bunny-dark.svg"
                    alt="bunny.net"
                    class="app-cdn-logo app-cdn-logo-light"
                  />
                  <img
                    src="/sponsors/bunny-light.svg"
                    alt="bunny.net"
                    class="app-cdn-logo app-cdn-logo-dark"
                  />
                </a>
                <p class="app-cdn-description">
                  bunny.net sponsors the CDN infrastructure for our HTTP-API.
                  This allows us to serve avatars globally with low latency
                  &mdash; completely free of charge for you.
                </p>
                <a
                  href="https://bunny.net/"
                  class="app-cdn-link"
                  target="_blank"
                  rel="noopener sponsored"
                >
                  Visit bunny.net &rarr;
                </a>
                <span class="app-cdn-ad">Advertisement</span>
              </div>
            </div>
          </div>
        </UiCard>
      </div>
    </UiContainer>
  </UiSection>
</template>

<style lang="scss">
:root {
  --app-cdn-logo-light-display: inline;
  --app-cdn-logo-dark-display: none;
}
.dark {
  --app-cdn-logo-light-display: none;
  --app-cdn-logo-dark-display: inline;
}
</style>

<style lang="scss" scoped>
.app-cdn {
  &-gradient {
    background:
      radial-gradient(
        ellipse 60% 70% at 50% 0%,
        color-mix(in srgb, var(--vp-c-brand-1) 6%, transparent),
        transparent
      ),
      radial-gradient(
        ellipse 60% 70% at 50% 100%,
        color-mix(in srgb, var(--vp-c-brand-1) 4%, transparent),
        transparent
      );
  }

  &-header {
    --hl-from: var(--vp-c-brand-3);
    --hl-to: var(--vp-c-brand-1);
    opacity: 0;
    transform: translateY(30px);
    transition: all 0.8s cubic-bezier(0.4, 0, 0.2, 1);

    .visible & {
      opacity: 1;
      transform: translateY(0);
    }
  }

  &-content {
    opacity: 0;
    transform: translateY(30px);
    transition: all 0.8s cubic-bezier(0.4, 0, 0.2, 1) 0.15s;

    .visible & {
      opacity: 1;
      transform: translateY(0);
    }
  }

  &-card-layout {
    display: grid;
    grid-template-columns: 1fr;
    gap: 48px;
    align-items: center;
  }

  &-sponsor {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  &-logo-link {
    display: inline-block;
    line-height: 0;

    &::after {
      display: none !important;
    }
  }

  &-logo {
    height: 44px;
    width: auto;

    &-light {
      display: var(--app-cdn-logo-light-display);
    }

    &-dark {
      display: var(--app-cdn-logo-dark-display);
    }
  }

  &-description {
    font-size: 15px;
    color: var(--vp-c-text-2);
    line-height: 1.7;
    margin: 0;
  }

  &-link {
    font-size: 14px;
    font-weight: 600;
    color: var(--vp-c-brand-1);
    text-decoration: none;
    transition: color 0.2s ease;

    &::after {
      display: none !important;
    }

    &:hover {
      color: var(--vp-c-brand-2);
    }
  }

  &-ad {
    font-size: 12px;
    color: var(--vp-c-text-3);
  }
}

@media (max-width: 768px) {
  .app-cdn {
    &-card-layout {
      grid-template-columns: 1fr;
      gap: 32px;
    }
  }
}
</style>

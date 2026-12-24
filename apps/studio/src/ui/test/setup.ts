import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { flushSettingsPosts } from '@/store';

// Radix measures with ResizeObserver, which jsdom does not provide.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}

// The store sends a settings change after a delay. A timer that outlives the
// last test of a file would find no window anymore and fail the whole run.
afterEach(flushSettingsPosts);

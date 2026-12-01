/**
 * The state of the home page hero: one seed and the styles the fan shows it
 * in. The seed field changes it, or the die rolls a new one.
 */
import {
  computed,
  inject,
  provide,
  ref,
  type ComputedRef,
  type InjectionKey,
  type Ref,
} from 'vue';
import { useData } from 'vitepress';
import { useDebounceFn } from '@vueuse/core';
import type { ThemeOptions } from '@theme/types';
import { styleDisplayName } from '@theme/utils/styleName';

/**
 * The names the die lands on. Short, so they fit the seed field, and picked by
 * eye: the Jonna avatar in the middle smiles and fits the name.
 */
export const DEMO_NAMES = [
  'Yara',
  'Oliver',
  'Marlene',
  'Mia',
  'Dorian',
  'Baxter',
  'Ava',
  'Daniel',
  'Nina',
  'Dante',
  'Ilaria',
  'Finn',
  'Uma',
  'Mateo',
  'Leni',
  'Cyrus',
  'Marta',
  'Ciara',
];

export interface HomeDemoStyle {
  name: string;
  title: string;
  animated: boolean;
}

export interface HomeDemo {
  seed: Ref<string>;
  /** The seed the avatars show. Follows `seed` once the typing pauses. */
  drawnSeed: Ref<string>;
  styleName: Ref<string>;
  /** The styles of the hero fan, the chosen one among them. */
  styles: ComputedRef<HomeDemoStyle[]>;
  style: ComputedRef<HomeDemoStyle>;
  /** The options of the chosen style, the way they go into an avatar. */
  options: ComputedRef<Record<string, unknown>>;
  roll: () => void;
  setSeed: (value: string) => void;
}

const HOME_DEMO_KEY: InjectionKey<HomeDemo> = Symbol('home-demo');

export function provideHomeDemo(config: {
  styles: string[];
  style: string;
  seed?: string;
}): HomeDemo {
  const { theme } = useData<ThemeOptions>();

  const styles = computed<HomeDemoStyle[]>(() =>
    config.styles
      .filter((name) => theme.value.avatarStyles[name] !== undefined)
      .map((name) => ({
        name,
        title: styleDisplayName(name),
        animated: theme.value.avatarStyles[name]?.animated === true,
      })),
  );

  const seed = ref(config.seed ?? DEMO_NAMES[0]);
  const drawnSeed = ref(seed.value);

  // Every drawn seed is a request per style, so a name being typed counts as
  // one and not as one per letter. The die draws at once.
  const draw = useDebounceFn(() => {
    drawnSeed.value = seed.value;
  }, 300);

  const styleName = ref(config.style);

  const style = computed(
    () =>
      styles.value.find((entry) => entry.name === styleName.value) ??
      styles.value[0],
  );

  // Avatars move wherever their style can.
  const options = computed(() =>
    style.value?.animated
      ? { seed: drawnSeed.value, animation: true }
      : { seed: drawnSeed.value },
  );

  function roll() {
    const others = DEMO_NAMES.filter((name) => name !== seed.value);

    seed.value = others[Math.floor(Math.random() * others.length)];
    drawnSeed.value = seed.value;
  }

  function setSeed(value: string) {
    seed.value = value;
    void draw();
  }

  const demo: HomeDemo = {
    seed,
    drawnSeed,
    styleName,
    styles,
    style,
    options,
    roll,
    setSeed,
  };

  provide(HOME_DEMO_KEY, demo);

  return demo;
}

export function useHomeDemo(): HomeDemo {
  const demo = inject(HOME_DEMO_KEY);

  if (!demo) {
    throw new Error('useHomeDemo() needs provideHomeDemo() further up.');
  }

  return demo;
}

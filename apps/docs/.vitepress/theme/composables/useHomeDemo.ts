/**
 * The state of the home page hero: one seed and the styles the fan shows it
 * in. Every visit starts on another of the demo names, the seed field changes
 * it, or the die rolls a new one.
 */
import {
  computed,
  inject,
  onMounted,
  provide,
  ref,
  type ComputedRef,
  type InjectionKey,
  type Ref,
} from 'vue';
import { useData } from 'vitepress';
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

  // The prerendered page carries the first name. Once in the browser, a visit
  // without a given seed starts on a random one, so the hero looks different
  // each time. The avatars only draw in the browser, so none of them changes
  // on screen.
  onMounted(() => {
    if (config.seed === undefined) {
      seed.value = DEMO_NAMES[Math.floor(Math.random() * DEMO_NAMES.length)];
    }
  });
  const styleName = ref(config.style);

  const style = computed(
    () =>
      styles.value.find((entry) => entry.name === styleName.value) ??
      styles.value[0],
  );

  // Avatars move wherever their style can.
  const options = computed(() =>
    style.value?.animated
      ? { seed: seed.value, animation: true }
      : { seed: seed.value },
  );

  function roll() {
    const others = DEMO_NAMES.filter((name) => name !== seed.value);

    seed.value = others[Math.floor(Math.random() * others.length)];
  }

  function setSeed(value: string) {
    seed.value = value;
  }

  const demo: HomeDemo = {
    seed,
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

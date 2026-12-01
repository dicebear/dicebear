import { onMounted, shallowRef, watch, type ShallowRef } from 'vue';
import type { StyleDefinition } from '@dicebear/core';
import type { AvatarUniqueCount } from '@theme/types';
import { countCombinations } from '@theme/utils/avatar/countCombinations';

export type CombinationCountSource = {
  definition: StyleDefinition;
  options: Record<string, unknown>;
};

/**
 * Reports the number of distinct avatars a style produces under the given
 * options. The number comes from a worker and follows the options with a short
 * delay. It is `undefined` without a source, on the server and until the first
 * number of a style is there.
 */
export function useCombinationCount(
  source: () => CombinationCountSource | undefined,
): Readonly<ShallowRef<AvatarUniqueCount | undefined>> {
  const count = shallowRef<AvatarUniqueCount>();

  let shown: StyleDefinition | undefined;
  let wanted: CombinationCountSource | undefined;
  let counting = false;

  // One request at a time. Dragging a slider replaces the request that waits
  // instead of lining up one per step.
  async function run() {
    if (counting) {
      return;
    }

    counting = true;

    while (wanted) {
      const current: CombinationCountSource = wanted;
      const next = await countCombinations(current.definition, current.options);

      if (wanted === current) {
        wanted = undefined;
        shown = current.definition;
        count.value = next;
      }
    }

    counting = false;
  }

  onMounted(() => {
    watch(
      source,
      (next) => {
        wanted = next;

        // The number of another style would be wrong while the next one is
        // being counted. The number of other options is close enough.
        if (next?.definition !== shown) {
          count.value = undefined;
          shown = undefined;
        }

        void run();
      },
      { immediate: true },
    );
  });

  return count;
}

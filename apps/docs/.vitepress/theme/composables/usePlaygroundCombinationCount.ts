import { shallowRef, watch, type ShallowRef } from 'vue';
import { storeToRefs } from 'pinia';
import type { StyleDefinition } from '@dicebear/core';
import type { AvatarUniqueCount } from '@theme/types';
import {
  clonePlain,
  loadAvatarStyleDefinition,
} from '@theme/utils/avatar/style';
import useStore from '@theme/stores/playground';
import { useCombinationCount } from './useCombinationCount';

/**
 * The number of distinct avatars reachable with the playground's currently
 * selected style and option restrictions, as long as it is `needed`.
 */
export function usePlaygroundCombinationCount(
  needed: () => boolean,
): Readonly<ShallowRef<AvatarUniqueCount | undefined>> {
  const store = useStore();
  const { avatarStyleName, avatarStyleOptionsWithoutDefaults } =
    storeToRefs(store);

  const loaded = shallowRef<{ name: string; definition: StyleDefinition }>();

  watch(
    avatarStyleName,
    async (name) => {
      try {
        const definition = await loadAvatarStyleDefinition(name);

        if (avatarStyleName.value === name) {
          loaded.value = { name, definition };
        }
      } catch {
        loaded.value = undefined;
      }
    },
    { immediate: true },
  );

  return useCombinationCount(() => {
    const style = loaded.value;

    if (!needed() || style?.name !== avatarStyleName.value) {
      return undefined;
    }

    return {
      definition: style.definition,
      // Read to the end, so an edit inside a list of values counts as well.
      options: clonePlain(avatarStyleOptionsWithoutDefaults.value),
    };
  });
}

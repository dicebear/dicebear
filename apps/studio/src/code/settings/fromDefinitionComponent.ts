import { hasOwn } from '@shared/hasOwn';
import type { ComponentGroupSettings, DefinitionComponentBase } from '../types';

/**
 * The settings of a component group for a component of an imported
 * definition, with an entry for each of `variantNames`. A file from before
 * variants could hide groups has no `hides`.
 */
export function fromDefinitionComponent(
  entry: DefinitionComponentBase,
  variantNames: readonly string[],
): ComponentGroupSettings {
  const settings: ComponentGroupSettings = {
    defaults: {},
    weights: {},
    tags: {},
    hides: {},
    probability: entry.probability ?? null,
    rotation: entry.rotate ?? null,
    scale: entry.scale ?? null,
    translateX: entry.translate?.x ?? null,
    translateY: entry.translate?.y ?? null,
  };

  for (const variantName of variantNames) {
    // A variant can have the name of a member of Object.prototype.
    const variant = hasOwn(entry.variants, variantName) ? entry.variants[variantName] : undefined;

    settings.defaults[variantName] = true;
    settings.weights[variantName] = variant?.weight ?? 1;
    settings.tags[variantName] = variant?.tags ?? [];
    settings.hides[variantName] = variant?.hides ?? [];
  }

  return settings;
}

import { hasOwn } from './hasOwn';
import { MAX_VARIANT_HIDES } from './settings';
import type { ExportData } from './types';

type Components = ExportData['components'];

/** One entry of a variant's `hides` as the definition writes it. */
type HideUse = { group: string; target: string };

/**
 * The groups a name stands for when it is hidden or hides: a base group and
 * its aliases, an alias only itself.
 */
export function reachOf(components: Components, name: string): string[] {
  // A group can have the name of a member of Object.prototype.
  if (hasOwn(components, name) && components[name].extendsGroup !== undefined) {
    return [name];
  }

  return [
    name,
    ...Object.keys(components).filter((alias) => hasOwn(components, alias) && components[alias].extendsGroup === name),
  ];
}

const overlaps = (a: readonly string[], b: readonly string[]) => a.some((name) => b.includes(name));

/**
 * The groups a variant of `group` hides, as the definition writes them. Names
 * of groups the definition does not hold are dropped, and so are the group
 * itself and its aliases: DiceBear rejects a variant that hides its own
 * component.
 */
export function toDefinitionHides(components: Components, group: string, names: readonly string[]): string[] {
  const own = reachOf(components, group);

  return [...new Set(names)]
    .filter((name) => hasOwn(components, name) && !overlaps(reachOf(components, name), own))
    .slice(0, MAX_VARIANT_HIDES);
}

/** The component groups a variant of `group` can be set to hide, the group itself and its aliases left out. */
export function hideOptions(components: Components, group: string): string[] {
  const own = reachOf(components, group);

  return Object.keys(components)
    .filter((name) => !own.includes(name))
    .sort();
}

/**
 * Every entry of `hides` the definition will have. The helpers below take it
 * as an optional last argument, so a caller that asks several of them can
 * build it once.
 */
export function hideUses(components: Components): HideUse[] {
  return Object.entries(components)
    .filter(([, entry]) => entry.extendsGroup === undefined)
    .flatMap(([group, { settings, collection }]) =>
      Object.keys(collection).flatMap((variant) =>
        toDefinitionHides(components, group, hasOwn(settings.hides, variant) ? settings.hides[variant] : []).map(
          (target) => ({ group, target }),
        ),
      ),
    );
}

/**
 * Whether `name` hides other groups: a group with a variant that does, or an
 * alias of one, which shares its variants. Such a group cannot be hidden.
 */
export function hidesOthers(components: Components, name: string, uses = hideUses(components)): boolean {
  const reached = reachOf(components, name);

  return uses.some(({ group }) => overlaps(reachOf(components, group), reached));
}

/** The groups that hide `group` or one of its aliases. A hidden group cannot hide others. */
export function hidersOf(components: Components, group: string, uses = hideUses(components)): string[] {
  const own = reachOf(components, group);

  return [
    ...new Set(
      uses.filter(({ target }) => overlaps(reachOf(components, target), own)).map(({ group: hider }) => hider),
    ),
  ];
}

/**
 * The first chain of hidden groups, as `[a, b, c]` for a hides b and b hides
 * c, or null. DiceBear cannot render a style with one. With `group`, only a
 * chain one of whose rules belongs to that group.
 */
export function findHideChain(components: Components, group?: string, uses = hideUses(components)): string[] | null {
  for (const first of uses) {
    const reached = reachOf(components, first.target);
    const second = uses.find(
      (use) =>
        overlaps(reachOf(components, use.group), reached) &&
        (group === undefined || first.group === group || use.group === group),
    );

    if (second) {
      return [first.group, first.target, second.target];
    }
  }

  return null;
}

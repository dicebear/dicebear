import { hasOwn } from './hasOwn';
import type { ColorDerivation, ExportData } from './types';

/** The group every definition can refer to, even when no layer uses a palette of that name. */
export const BACKGROUND_GROUP = 'background';

type StyleColors = Pick<ExportData, 'frame' | 'colors'>;

/**
 * The color group behind a name in the exported definition, or null when the
 * definition holds none. The background is the group the frame names for it.
 */
export function groupBehind({ frame, colors }: StyleColors, name: string): string | null {
  if (name !== BACKGROUND_GROUP || (hasOwn(colors, name) && colors[name].isUsedByComponents)) {
    return hasOwn(colors, name) ? name : null;
  }

  const background = frame.settings.backgroundColorGroupName;

  return background && hasOwn(colors, background) ? background : null;
}

/**
 * Why a color group cannot be calculated from the group `name`, or toward its
 * lightness, or null when it can. DiceBear rejects a definition in which a
 * color refers to an unknown group or to another calculated one.
 */
export function findReferenceProblem(
  data: StyleColors,
  group: string,
  name: string,
  field: 'derivedFrom' | 'toward',
): string | null {
  const behind = groupBehind(data, name);

  if (behind === null) {
    // An avatar can get a background color without the style having one.
    return field === 'toward' && name === BACKGROUND_GROUP ? null : `${name} is not a color group of this style`;
  }

  if (behind === group) {
    return `${name} is this group itself`;
  }

  return data.colors[behind].settings.derivation ? `${name} is calculated from another group itself` : null;
}

/**
 * Why a color group cannot be calculated the way its settings say, or null
 * when it can or has a palette of its own.
 */
export function findDerivationProblem(data: StyleColors, group: string): string | null {
  const derivation = data.colors[group].settings.derivation;

  if (!derivation) {
    return null;
  }

  return (
    findReferenceProblem(data, group, derivation.derivedFrom, 'derivedFrom') ??
    (derivation.toward === null ? null : findReferenceProblem(data, group, derivation.toward, 'toward'))
  );
}

/** How the exported definition calculates a color group, or null when it holds a palette. */
export function getDerivation(data: StyleColors, group: string): ColorDerivation | null {
  return findDerivationProblem(data, group) === null ? data.colors[group].settings.derivation : null;
}

/**
 * The color groups the exported definition holds next to the background: the
 * ones a layer uses, and the ones their colors are calculated from.
 */
export function getExportedColorGroups(data: StyleColors): ReadonlySet<string> {
  const names = Object.keys(data.colors);
  const exported = new Set(names.filter((name) => data.colors[name].isUsedByComponents));
  const background = groupBehind(data, BACKGROUND_GROUP);

  for (const name of background === null ? [...exported] : [...exported, background]) {
    const derivation = getDerivation(data, name);

    for (const reference of [derivation?.derivedFrom, derivation?.toward]) {
      if (reference && reference !== BACKGROUND_GROUP) {
        exported.add(reference);
      }
    }
  }

  return exported;
}

/** The color groups that are calculated from a group or toward its lightness. */
export function findDerivedGroups(data: StyleColors, group: string): string[] {
  return Object.keys(data.colors).filter((name) => {
    const derivation = data.colors[name].settings.derivation;

    return (
      derivation !== null &&
      [derivation.derivedFrom, derivation.toward].some(
        (reference) => reference !== null && groupBehind(data, reference) === group,
      )
    );
  });
}

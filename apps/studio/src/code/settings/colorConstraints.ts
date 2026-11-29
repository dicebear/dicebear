import { BACKGROUND_GROUP } from '@shared/colorCycles';
import { isValidMinContrast } from '@shared/settings';
import type { ColorGroupSettings, DefinitionColors } from '../types';
import { byCodepoint } from '../utils/byCodepoint';

type ColorConstraints = Pick<DefinitionColors[string], 'notEqualTo' | 'contrastTo' | 'minContrast'>;

/**
 * The constraints of a color group as the definition writes them. References
 * to groups that are not part of the definition are dropped, and a rule that
 * is left without any is left out.
 */
export function toDefinitionConstraints(
  settings: ColorGroupSettings,
  isInDefinition: (group: string) => boolean,
): ColorConstraints {
  const isReference = (group: string) => group === BACKGROUND_GROUP || isInDefinition(group);

  const notEqualTo = Object.entries(settings.notEqualTo)
    .filter(([group, enabled]) => enabled && isReference(group))
    .map(([group]) => group)
    .sort(byCodepoint);

  const minContrast = Object.entries(settings.minContrast)
    .filter(([group, ratio]) => isReference(group) && isValidMinContrast(ratio))
    .sort(([a], [b]) => byCodepoint(a, b));

  return {
    notEqualTo: notEqualTo.length > 0 ? notEqualTo : undefined,
    contrastTo: settings.contrastTo && isReference(settings.contrastTo) ? settings.contrastTo : undefined,
    minContrast: minContrast.length > 0 ? Object.fromEntries(minContrast) : undefined,
  };
}

/** The settings of a color group for the constraints an imported definition holds. */
export function fromDefinitionConstraints(constraints: ColorConstraints): ColorGroupSettings {
  return {
    notEqualTo: Object.fromEntries((constraints.notEqualTo ?? []).map((group) => [group, true])),
    contrastTo: constraints.contrastTo ?? null,
    minContrast: { ...constraints.minContrast },
  };
}

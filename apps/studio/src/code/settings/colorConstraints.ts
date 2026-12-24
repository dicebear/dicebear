import { BACKGROUND_GROUP } from '@shared/derivedColors';
import { isValidMinContrast } from '@shared/settings';
import type { ColorDerivation } from '@shared/types';
import type { ColorGroupSettings, DefinitionColors, DefinitionDerivedColor, DefinitionPalette } from '../types';
import { byCodepoint } from '../utils/byCodepoint';

type ColorConstraints = Pick<DefinitionPalette, 'notEqualTo' | 'contrastTo' | 'minContrast'>;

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

/** A calculated color group as the definition writes it. */
export function toDefinitionDerivedColor({ toward, chroma, ...derivation }: ColorDerivation): DefinitionDerivedColor {
  return {
    derivedFrom: derivation.derivedFrom,
    toward: toward ?? undefined,
    lightness: derivation.lightness,
    chroma: chroma === 1 ? undefined : chroma,
  };
}

/** The settings of a color group an imported definition holds. */
export function fromDefinitionColor(color: DefinitionColors[string]): ColorGroupSettings {
  return 'derivedFrom' in color
    ? {
        ...fromDefinitionConstraints({}),
        derivation: {
          derivedFrom: color.derivedFrom,
          toward: color.toward ?? null,
          lightness: color.lightness,
          chroma: color.chroma ?? 1,
        },
      }
    : fromDefinitionConstraints(color);
}

/** The settings of a color group for the constraints an imported definition holds. */
export function fromDefinitionConstraints(constraints: ColorConstraints): ColorGroupSettings {
  return {
    notEqualTo: Object.fromEntries((constraints.notEqualTo ?? []).map((group) => [group, true])),
    contrastTo: constraints.contrastTo ?? null,
    minContrast: { ...constraints.minContrast },
    derivation: null,
  };
}

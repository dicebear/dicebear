/**
 * The spellings of a style name, derived from its kebab-case slug. The build
 * scripts and the Node side of the config import this module too, so it stays
 * free of Vue and of anything that only a bundler can resolve.
 */
import { camelCase, capitalCase, pascalCase } from 'change-case';

/**
 * "big-ears-neutral" -> "Big Ears Neutral". A word that starts with a digit is
 * an abbreviation and goes all caps: "gaze-3d" -> "Gaze 3D".
 */
export function styleDisplayName(name: string): string {
  return capitalCase(name).replace(/\b\d\w*/g, (word) => word.toUpperCase());
}

// The styles packages join the words of a name without a separator. Without
// this option change-case puts an underscore in front of a digit ("gaze_3d"),
// which names a constant that does not exist.
const joined = { mergeAmbiguousCharacters: true };

/** The constant of a style in the Dart package: "gaze-3d" -> "gaze3d". */
export function styleCamelName(name: string): string {
  return camelCase(name, joined);
}

/** The constant of a style in Go and C#: "gaze-3d" -> "Gaze3d". */
export function stylePascalName(name: string): string {
  return pascalCase(name, joined);
}

import type { ColorDerivation, ComponentGroupSettings, DefinitionRange, RangeValue } from './types';

// A single variant tag: `category` or `category:value`, each segment camelCase.
export const VARIANT_TAG_PATTERN = /^[a-z][a-zA-Z0-9]*(:[a-z][a-zA-Z0-9]*)?$/;

// Schema bounds for a variant's tags (definition.json): at most 32 tags, each
// up to 129 characters.
export const MAX_VARIANT_TAGS = 32;
const MAX_VARIANT_TAG_LENGTH = 129;

// One tag is valid when it matches the grammar and stays within the length
// bound. Shared with the authoring UI so the chip input and the sanitizer use
// the same rule.
export function isValidVariantTag(tag: string): boolean {
  return tag.length <= MAX_VARIANT_TAG_LENGTH && VARIANT_TAG_PATTERN.test(tag);
}

// A component name (definition.json `componentName`): camelCase, up to 64
// characters.
const COMPONENT_NAME_PATTERN = /^[a-z][a-zA-Z0-9]*$/;
const MAX_COMPONENT_NAME_LENGTH = 64;

// Schema bound for the components a variant hides (definition.json).
export const MAX_VARIANT_HIDES = 64;

export function isValidComponentName(name: string): boolean {
  return name.length <= MAX_COMPONENT_NAME_LENGTH && COMPONENT_NAME_PATTERN.test(name);
}

// Schema bounds for a minimum contrast ratio (definition.json). Every pair of
// colors has a ratio of at least 1, so a minimum has to be above it.
export const MIN_CONTRAST_ABOVE = 1;
export const MAX_MIN_CONTRAST = 21;

export function isValidMinContrast(value: unknown): value is number {
  return typeof value === 'number' && value > MIN_CONTRAST_ABOVE && value <= MAX_MIN_CONTRAST;
}

function toFiniteNumber(v: unknown): number | null {
  const n = typeof v === 'number' ? v : Number(v);

  return Number.isFinite(n) ? n : null;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// Schema bound for the chroma of a calculated color (definition.json).
export const MAX_CHROMA = 2;

/** The derivation a file stores, kept within the bounds of the schema, or null when there is none. */
export function toColorDerivation(value: unknown): ColorDerivation | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  const stored = value as Partial<Record<keyof ColorDerivation, unknown>>;
  const lightness = toFiniteNumber(stored.lightness);

  if (typeof stored.derivedFrom !== 'string' || !stored.derivedFrom || lightness === null) {
    return null;
  }

  const toward = typeof stored.toward === 'string' && stored.toward ? stored.toward : null;

  return {
    derivedFrom: stored.derivedFrom,
    toward,
    // Toward a group there is only one direction.
    lightness: clamp(lightness, toward === null ? -1 : 0, 1),
    chroma: clamp(toFiniteNumber(stored.chroma ?? 1) ?? 1, 0, MAX_CHROMA),
  };
}

function clampRange(value: unknown, min: number, max: number): RangeValue {
  if (value === null || value === undefined || value === '' || typeof value !== 'object') {
    return null;
  }

  const obj = value as { min?: unknown; max?: unknown; step?: unknown };
  const a = toFiniteNumber(obj.min);
  const b = toFiniteNumber(obj.max);

  if (a === null || b === null) {
    return null;
  }

  const sanitized: DefinitionRange = {
    min: clamp(a, min, max),
    max: clamp(b, min, max),
  };
  const step = toFiniteNumber(obj.step);

  if (step !== null && step > 0) {
    sanitized.step = Math.min(Math.abs(max - min), step);
  }

  return sanitized;
}

export function sanitizeComponentSettings(settings: ComponentGroupSettings): void {
  const rawProbability = settings.probability;
  const parsedProbability = typeof rawProbability === 'number' ? rawProbability : parseInt(String(rawProbability), 10);

  settings.probability = Number.isNaN(parsedProbability) ? null : clamp(parsedProbability, 0, 100);
  settings.rotation = clampRange(settings.rotation, -360, 360);
  settings.translateX = clampRange(settings.translateX, -1000, 1000);
  settings.translateY = clampRange(settings.translateY, -1000, 1000);

  const weights = settings.weights;

  for (const key of Object.keys(weights)) {
    const raw = weights[key];
    const parsed = typeof raw === 'number' ? raw : parseFloat(String(raw));

    weights[key] = Number.isNaN(parsed) ? 1 : clamp(parsed, 0, 1_000_000);
  }

  // Keep authored variant tags schema-valid: a valid token, unique, capped per
  // variant. No `!` prefix. The exclusion form exists only in the render-option
  // filter, not the data.
  sanitizeVariantLists(settings.tags, isValidVariantTag, MAX_VARIANT_TAGS);

  // The same for the groups a variant hides. A file from before the setting
  // has none. Whether a name is a group of the style is up to the export,
  // which knows the groups.
  if (typeof settings.hides !== 'object' || settings.hides === null || Array.isArray(settings.hides)) {
    settings.hides = {};
  }

  sanitizeVariantLists(settings.hides, isValidComponentName, MAX_VARIANT_HIDES);
}

/** Drops invalid and repeated entries from every list and caps it at `max`. */
function sanitizeVariantLists(lists: Record<string, unknown>, isValid: (entry: string) => boolean, max: number): void {
  for (const key of Object.keys(lists)) {
    const raw = lists[key];

    // The common case is an already-valid (often empty) list. Skip it without
    // allocating a scratch Set and array, matching the weights loop above.
    if (Array.isArray(raw) && raw.length === 0) {
      continue;
    }

    const seen = new Set<string>();
    const next: string[] = [];

    if (Array.isArray(raw)) {
      for (const entry of raw) {
        if (typeof entry === 'string' && isValid(entry) && !seen.has(entry)) {
          seen.add(entry);
          next.push(entry);

          if (next.length === max) {
            break;
          }
        }
      }
    }

    // `next` is `raw` with invalid or duplicate entries dropped, so equal
    // lengths mean nothing changed.
    if (!Array.isArray(raw) || raw.length !== next.length) {
      lists[key] = next;
    }
  }
}

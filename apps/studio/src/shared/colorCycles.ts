import { BACKGROUND_GROUP, getDerivation, getExportedColorGroups } from './derivedColors';
import { hasOwn } from './hasOwn';
import { isValidMinContrast } from './settings';
import type { ColorGroupSettings, ExportData } from './types';

/** For every color group the groups its pick depends on. */
export type ColorGraph = ReadonlyMap<string, readonly string[]>;

type StyleColors = Pick<ExportData, 'frame' | 'colors'>;

/** The groups the rules of a color group refer to. */
function ruleReferences(settings: ColorGroupSettings): string[] {
  return [
    ...(settings.contrastTo ? [settings.contrastTo] : []),
    ...Object.entries(settings.notEqualTo)
      .filter(([, enabled]) => enabled)
      .map(([group]) => group),
    ...Object.entries(settings.minContrast)
      .filter(([, ratio]) => isValidMinContrast(ratio))
      .map(([group]) => group),
  ];
}

/** The groups the color of a group depends on, through its rules or because it is calculated. */
function references(data: StyleColors, group: string): string[] {
  const derivation = getDerivation(data, group);

  if (derivation) {
    return derivation.toward === null ? [derivation.derivedFrom] : [derivation.derivedFrom, derivation.toward];
  }

  return ruleReferences(data.colors[group].settings);
}

/** The dependencies the exported definition will have. */
export function createColorGraph(data: StyleColors): ColorGraph {
  const exported = getExportedColorGroups(data);
  const background = data.frame.settings.backgroundColorGroupName;
  const graph = new Map(
    Object.keys(data.colors)
      .filter((name) => exported.has(name) || (name === BACKGROUND_GROUP && background === BACKGROUND_GROUP))
      .map((name) => [name, references(data, name)]),
  );

  // Another palette that serves as the background leaves its rules behind, but
  // it is still calculated.
  if (
    background &&
    !graph.has(BACKGROUND_GROUP) &&
    hasOwn(data.colors, background) &&
    getDerivation(data, background)
  ) {
    graph.set(BACKGROUND_GROUP, references(data, background));
  }

  return graph;
}

/**
 * The shortest way along the dependencies from one group to another, both
 * included, or null when there is none. From a group to itself it is the
 * circle the group is part of.
 */
export function findPath(graph: ColorGraph, from: string, to: string): string[] | null {
  const queue: string[][] = [[from]];
  const seen = new Set<string>();
  let path: string[] | undefined;

  while ((path = queue.shift())) {
    for (const next of graph.get(path[path.length - 1]) ?? []) {
      if (next === to) {
        return [...path, next];
      }

      if (!seen.has(next)) {
        seen.add(next);
        queue.push([...path, next]);
      }
    }
  }

  return null;
}

/** Whether a rule of `group` that refers to `reference` would close a circle. */
export function closesCycle(graph: ColorGraph, group: string, reference: string): boolean {
  return group === reference || findPath(graph, reference, group) !== null;
}

/** The first circle in the graph, or null. No avatar that shows one of its groups can be rendered. */
export function findCycle(graph: ColorGraph): string[] | null {
  for (const group of graph.keys()) {
    const cycle = findPath(graph, group, group);

    if (cycle) {
      return cycle;
    }
  }

  return null;
}

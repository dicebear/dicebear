import { isValidMinContrast } from './settings';
import type { ColorGroupSettings, ExportData } from './types';

/** For every color group the groups its pick depends on. */
export type ColorGraph = ReadonlyMap<string, readonly string[]>;

/** The group every definition can refer to, even when no layer uses a palette of that name. */
export const BACKGROUND_GROUP = 'background';

/** The groups the rules of a color group refer to. */
function references(settings: ColorGroupSettings): string[] {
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

/** Whether the rules of a group end up in the exported definition. */
export function exportsConstraints(data: Pick<ExportData, 'frame' | 'colors'>, group: string): boolean {
  const entry = Object.entries(data.colors).find(([name]) => name === group)?.[1];

  return (
    entry !== undefined &&
    (entry.isUsedByComponents ||
      (group === BACKGROUND_GROUP && data.frame.settings.backgroundColorGroupName === BACKGROUND_GROUP))
  );
}

/** The dependencies the exported definition will have. */
export function createColorGraph(data: Pick<ExportData, 'frame' | 'colors'>): ColorGraph {
  return new Map(
    Object.entries(data.colors)
      .filter(([name]) => exportsConstraints(data, name))
      .map(([name, { settings }]) => [name, references(settings)]),
  );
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

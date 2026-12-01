import type { StyleDefinition } from '@dicebear/core';
import type { AvatarUniqueCount } from '@theme/types';
import { clonePlain } from './style';
import type { CountRequest, CountResponse } from './combinationCount.worker';

type Resolve = (count: AvatarUniqueCount | undefined) => void;

// One worker for the whole site, started by the first count.
let worker: Worker | undefined;
let failed = false;
let requestId = 0;

const pending = new Map<number, Resolve>();
const styleIds = new WeakMap<StyleDefinition, number>();
let styleId = 0;

function startWorker(): Worker {
  const started = new Worker(
    new URL('./combinationCount.worker.ts', import.meta.url),
    { type: 'module' },
  );

  started.addEventListener(
    'message',
    ({ data }: MessageEvent<CountResponse>) => {
      pending.get(data.id)?.(data.count);
      pending.delete(data.id);
    },
  );

  // The script did not load. The site works without the numbers, and nobody
  // waits for one that never comes.
  started.addEventListener('error', () => {
    failed = true;

    for (const resolve of pending.values()) {
      resolve(undefined);
    }

    pending.clear();
  });

  return started;
}

/**
 * Counts the distinct avatars a style produces under the given options, in a
 * worker. A style with many color rules takes long enough to hold up the page
 * otherwise. Resolves to `undefined` when there is no number to show.
 */
export function countCombinations(
  definition: StyleDefinition,
  options: Record<string, unknown>,
): Promise<AvatarUniqueCount | undefined> {
  if (failed) {
    return Promise.resolve(undefined);
  }

  try {
    worker ??= startWorker();
  } catch {
    failed = true;

    return Promise.resolve(undefined);
  }

  const target = worker;
  const id = ++requestId;
  const knownStyle = styleIds.get(definition);
  const style = knownStyle ?? ++styleId;

  styleIds.set(definition, style);

  return new Promise((resolve) => {
    pending.set(id, resolve);

    try {
      target.postMessage({
        id,
        style,
        definition: knownStyle === undefined ? definition : undefined,
        options: clonePlain(options),
      } satisfies CountRequest);
    } catch {
      // Something in the definition cannot be posted.
      pending.delete(id);
      resolve(undefined);
    }
  });
}

import type { StyleDefinition } from '@dicebear/core';
import type { AvatarUniqueCount } from '@theme/types';
import { computeCount } from './combinationCount';
import { narrowDefinition } from './narrowDefinition';

export type CountRequest = {
  id: number;
  style: number;
  /** Only with the first request for a style. The worker keeps it. */
  definition?: StyleDefinition;
  options: Record<string, unknown>;
};

export type CountResponse = {
  id: number;
  /** Missing when the options cannot be counted. */
  count?: AvatarUniqueCount;
};

const definitions = new Map<number, StyleDefinition>();

function count(request: CountRequest): AvatarUniqueCount | undefined {
  if (request.definition) {
    definitions.set(request.style, request.definition);
  }

  const definition = definitions.get(request.style);

  return (
    definition && computeCount(narrowDefinition(definition, request.options))
  );
}

self.addEventListener('message', ({ data }: MessageEvent<CountRequest>) => {
  const response: CountResponse = { id: data.id };

  try {
    response.count = count(data);
  } catch (error) {
    console.error(error);
  }

  self.postMessage(response);
});

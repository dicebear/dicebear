/**
 * The text after an item of a list that ends a sentence: a comma, "and"
 * before the last item, a period after it.
 */
export function listSeparator(index: number, length: number): string {
  const left = length - 1 - index;

  if (left === 0) return '.';

  return left === 1 ? ' and ' : ', ';
}

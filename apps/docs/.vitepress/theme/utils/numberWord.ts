const WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
];

/** A count in running text: spelled out up to ten, digits above. */
export function numberWord(n: number): string {
  return WORDS[n] ?? String(n);
}

/** The same at the start of a sentence or a title. */
export function numberWordCapitalized(n: number): string {
  const word = numberWord(n);
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
}

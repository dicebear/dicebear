// Generates apps/docs/pages/public/readme-hero.svg, the graphic at the top of
// the repository README (served as https://www.dicebear.com/readme-hero.svg).
// Rerun after visual style updates: `node scripts/generate-readme-hero.mjs`.
//
// It shows what DiceBear does: a name in a field, and the avatars that name
// turns into. Every few seconds another name is rolled and all tiles change.
// The change is plain CSS and respects prefers-reduced-motion, so readers who
// ask for that see the first name and nothing moves.
//
// Text is converted to paths, because an SVG in an image tag has no access to
// the fonts of the site.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Avatar, Style } from '@dicebear/core';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = join(rootDir, 'apps', 'docs');
const outFile = join(docsDir, 'pages', 'public', 'readme-hero.svg');

// The styles, the font and the renderer are dependencies of the docs.
const require = createRequire(join(docsDir, 'package.json'));
const { Resvg } = require('@resvg/resvg-js');
const wawoff2 = require('wawoff2');

// Picked by eye: every tile smiles, and the person fits the name.
const NAMES = ['Yara', 'Baxter', 'Leni', 'Finn'];

// CC0-licensed styles only: the hero embeds the artwork itself, and CC0 keeps
// the README free of attribution requirements. The generator throws on
// anything else. A span of 2 takes two columns and two rows.
const TILES = [
  { style: 'jonna', column: 3, row: 0, span: 2 },
  { style: 'thumbs', column: 5, row: 0 },
  { style: 'bears', column: 6, row: 0 },
  { style: 'planets', column: 5, row: 1 },
  { style: 'notionists', column: 6, row: 1, background: 'ffe08a' },
  { style: 'cats', column: 3, row: 2 },
  { style: 'skyline', column: 4, row: 2 },
  { style: 'glass', column: 5, row: 2 },
  { style: 'moods', column: 6, row: 2 },
];

const SECONDS_PER_NAME = 4;
/** Each tile changes a little later than the one before it. */
const STAGGER = 0.05;

const WIDTH = 1200;
const PADDING = 28;
const GAP = 16;
const COLUMNS = 7;
const ROWS = 3;
const UNIT = (WIDTH - 2 * PADDING - (COLUMNS - 1) * GAP) / COLUMNS;
const HEIGHT = Math.round(2 * PADDING + ROWS * UNIT + (ROWS - 1) * GAP);

/** The ink, the grounds and the accent of the site. */
const INK = '#15213b';
const CREAM = '#fdf8ee';
const BEIGE = '#f7f1e6';
const LILAC = '#cdbfff';
const SUN = '#ffd23f';

const RADIUS = 32;
const RADIUS_LARGE = 44;

const at = (index) => PADDING + index * (UNIT + GAP);
const size = (span) => span * UNIT + (span - 1) * GAP;
const round = (value) => +value.toFixed(2);

const fontDir = mkdtempSync(join(tmpdir(), 'dicebear-hero-'));
const fontFiles = [];

for (const weight of [700, 800]) {
  const file = join(fontDir, `gabarito-${weight}.ttf`);
  const woff2 = readFileSync(
    require.resolve(
      `@fontsource/gabarito/files/gabarito-latin-${weight}-normal.woff2`,
    ),
  );

  writeFileSync(file, Buffer.from(await wawoff2.decompress(woff2)));
  fontFiles.push(file);
}

/** A line of text as paths. resvg lays it out and returns the outlines. */
function text(content, { x, y, fontSize, fill, weight = 700, anchor }) {
  const svg = new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}"><text x="${x}" y="${y}" font-family="Gabarito" font-weight="${weight}" font-size="${fontSize}" letter-spacing="${-0.02 * fontSize}" text-anchor="${anchor ?? 'start'}">${content}</text></svg>`,
    { font: { fontFiles, loadSystemFonts: false } },
  ).toString();
  const paths = [...svg.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]);

  if (paths.length === 0) {
    throw new Error(`No outlines for "${content}".`);
  }

  const d = paths.join('').replace(/(\.\d\d)\d+/g, '$1');

  return `<path d="${d}" fill="${fill}"/>`;
}

function loadStyle(name) {
  const definition = require(`@dicebear/styles/${name}.json`);

  if (definition.meta?.license?.name !== 'CC0 1.0') {
    throw new Error(
      `Style "${name}" is licensed ${definition.meta?.license?.name}; the hero only embeds CC0 1.0 styles.`,
    );
  }

  return new Style(definition);
}

let avatarCount = 0;

// Definitions may carry IDs of their own, such as clip paths, and several
// avatars of one style share this document. A prefix per avatar keeps them
// apart. The metadata is the same for all of them and left out.
function avatarMarkup(style, options) {
  const prefix = `a${avatarCount++}-`;

  return new Avatar(style, options)
    .toString()
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/g, '')
    .replace(/ id="([^"]+)"/g, ` id="${prefix}$1"`)
    .replace(/href="#([^"]+)"/g, `href="#${prefix}$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}$1)`);
}

/** One layer per name on the same spot. Only one of them shows at a time. */
function layers(render, delay = 0) {
  return NAMES.map(
    (name, index) =>
      `<g class="l${index === 0 ? ' f' : ''}" style="animation-delay:${round(index * SECONDS_PER_NAME + delay)}s">${render(name)}</g>`,
  ).join('');
}

function tileMarkup({ style: name, column, row, span = 1, background }, index) {
  const style = loadStyle(name);
  const side = round(size(span));
  const radius = span > 1 ? RADIUS_LARGE : RADIUS;

  return `<g transform="translate(${round(at(column))} ${round(at(row))})"><clipPath id="t${index}"><rect width="${side}" height="${side}" rx="${radius}"/></clipPath><g clip-path="url(#t${index})">${layers(
    (seed) =>
      avatarMarkup(style, {
        seed,
        size: Math.ceil(side),
        tags: ['mood:positive'],
        ...(background ? { backgroundColor: [background] } : {}),
      }),
    (index + 1) * STAGGER,
  )}</g></g>`;
}

const blockWidth = round(size(3));
const fieldMiddle = at(2) + UNIT / 2;
const rollX = PADDING + blockWidth - 24 - 10 - 114;

const headline = ['Roll a', 'face for', 'every user']
  .map((line, index) =>
    text(line, {
      x: PADDING + 36,
      y: PADDING + 104 + index * 82,
      fontSize: 86,
      fill: CREAM,
      weight: 800,
    }),
  )
  .join('');

const total = NAMES.length * SECONDS_PER_NAME;
const share = 100 / NAMES.length;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="hero-title">
<title id="hero-title">A name in a text field and the DiceBear avatars it turns into, in nine styles</title>
<style>.l{opacity:0}.f{opacity:1}@media (prefers-reduced-motion:no-preference){.l{animation:l ${total}s linear infinite backwards;transform-box:fill-box;transform-origin:50% 50%}.f{animation-name:f}@keyframes l{0%{opacity:0;transform:scale(1.1)}2%,${share}%{opacity:1;transform:none}${share + 2}%,to{opacity:0;transform:none}}@keyframes f{0%,${share}%{opacity:1;transform:none}${share + 2}%,98%{opacity:0;transform:none}98.01%{transform:scale(1.1)}to{opacity:1;transform:none}}}</style>
<rect width="${WIDTH}" height="${HEIGHT}" rx="48" fill="${BEIGE}"/>
<rect x="${PADDING}" y="${PADDING}" width="${blockWidth}" height="${round(size(2))}" rx="${RADIUS_LARGE}" fill="${INK}"/>${headline}
<rect x="${PADDING}" y="${round(at(2))}" width="${blockWidth}" height="${round(UNIT)}" rx="${RADIUS}" fill="${LILAC}"/>
<rect x="${PADDING + 24}" y="${round(fieldMiddle - 40)}" width="${round(blockWidth - 48)}" height="80" rx="40" fill="#ffffff"/>
${layers((name) => text(name, { x: PADDING + 58, y: fieldMiddle + 13, fontSize: 38, fill: INK }))}
<rect x="${round(rollX)}" y="${round(fieldMiddle - 30)}" width="114" height="60" rx="30" fill="${SUN}"/>${text('Roll', { x: rollX + 57, y: fieldMiddle + 9, fontSize: 27, fill: INK, anchor: 'middle' })}
${TILES.map(tileMarkup).join('\n')}
</svg>
`;

rmSync(fontDir, { recursive: true });

writeFileSync(outFile, svg);
console.log(`Wrote ${outFile} (${(svg.length / 1024).toFixed(0)} kB)`);

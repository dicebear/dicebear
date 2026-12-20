import * as path from 'node:path';
import { defineConfig, type DefaultTheme, type HeadConfig } from 'vitepress';
import type { ThemeOptions } from '@theme/types';

import {
  generateOgImages,
  ogImagePathFor,
  OG_IMAGE_SIZE,
} from './og-images.ts';
import { generateBadges } from './badges.ts';
import { prepareLlms } from './llms.ts';
import { versions } from './config/versions.ts';
import { SITE_ORIGIN, siteUrl } from './config/site.ts';
import sidebarDocs, { docsSections } from './config/sidebarDocs.ts';
import sidebarStyles from './config/sidebarStyles.ts';
import avatarStyles, {
  styleCount,
  animatedStyleCount,
  STYLE_COUNT_TOKEN,
  ANIMATED_STYLE_COUNT_TOKEN,
} from './config/avatarStyles.ts';
import avatarUniqueCounts from './config/avatarUniqueCounts.ts';
import avatarStyleSizes from './config/avatarStyleSizes.ts';
import { softwareLicense } from './config/softwareLicense.ts';
import { shikiDark, shikiLight } from './config/shikiThemes.ts';
import { formatStars } from './theme/utils/format.ts';
import { styleDisplayName } from './theme/utils/styleName.ts';

// Style creators that are studios or projects rather than people. Everyone
// else is typed as a Person, which holds for the artists who contribute styles.
const ORGANIZATION_CREATORS = new Set([
  'DiceBear',
  'Draftbit - draftbit.com',
  'The Bootstrap Authors',
  'The Visual Team',
  'Webpixels',
]);

/**
 * Breadcrumbs for a style page and its presets page, plus the style itself as
 * a CreativeWork with artist and license. Search engines and assistants get
 * the attribution and the license terms as data instead of reading them out of
 * a component that only renders in the browser.
 */
function styleStructuredData(
  name: string,
  isPresets: boolean,
  pageUrl: string,
  imageUrl: string,
): HeadConfig[] {
  const displayName = styleDisplayName(name);
  const styleUrl = siteUrl(`/styles/${name}/`);
  const crumbs = [
    { name: 'DiceBear', item: siteUrl('/') },
    { name: 'Avatar Styles', item: siteUrl('/styles/') },
    { name: displayName, item: styleUrl },
    ...(isPresets ? [{ name: 'Presets', item: pageUrl }] : []),
  ];

  const data: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        ...crumb,
      })),
    },
  ];

  if (!isPresets) {
    const { meta } = avatarStyles[name];

    data.push({
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: `${displayName} avatar style`,
      url: styleUrl,
      image: imageUrl,
      ...(meta.creator && {
        creator: {
          '@type': ORGANIZATION_CREATORS.has(meta.creator)
            ? 'Organization'
            : 'Person',
          name: meta.creator,
          ...(meta.homepage && { url: meta.homepage }),
        },
      }),
      ...(meta.license?.url && { license: meta.license.url }),
      // DiceBear's own styles name the site as their source.
      ...(meta.source &&
        meta.source.replace(/\/$/, '') !== SITE_ORIGIN.replace(/\/$/, '') && {
          isBasedOn: meta.source,
        }),
      isPartOf: { '@type': 'WebSite', name: 'DiceBear', url: siteUrl('/') },
    });
  }

  return data.map((entry): HeadConfig => [
    'script',
    { type: 'application/ld+json' },
    JSON.stringify(entry),
  ]);
}

// Unauthenticated api.github.com allows 60 requests per hour and per IP, which
// shared CI runners and repeated local builds exhaust quickly. A token raises
// that to 5000; without one the fetch simply fails and the callers fall back.
const githubHeaders: Record<string, string> = process.env.GITHUB_TOKEN
  ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
  : {};

async function fetchGitHubStars(
  repos: string[],
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const TIMEOUT_MS = 5000;

  await Promise.all(
    repos.map(async (repo) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const res = await fetch(`https://api.github.com/repos/${repo}`, {
          signal: controller.signal,
          headers: githubHeaders,
        });
        if (res.ok) {
          const data = await res.json();
          result[repo] = formatStars(data.stargazers_count);
        } else {
          console.warn(`[github-stars] ${repo} responded ${res.status}`);
        }
      } catch (err) {
        console.warn(
          `[github-stars] failed for ${repo}:`,
          err instanceof Error ? err.message : err,
        );
      } finally {
        clearTimeout(timer);
      }
    }),
  );

  return result;
}

const githubStars = await fetchGitHubStars([
  'dicebear/dicebear',
  'nusu/avvvatars',
  'dmester/jdenticon',
  'multiavatar/Multiavatar',
  'boringdesigners/boring-avatars',
]);

const pagesDir = path.join(import.meta.dirname, '..', 'pages');

// Read here rather than in buildEnd: themeConfig has to know which pages have
// a Markdown mirror before the first page renders, so the Markdown link only
// appears where the file it points at exists.
const llms = await prepareLlms(pagesDir);

const isProduction = process.env.NODE_ENV === 'production';

const thirdPartyScripts: HeadConfig[] = isProduction
  ? [
      [
        'script',
        {
          defer: '',
          src: 'https://u.dicebear.com/script.js',
          'data-website-id': '75d27df5-3441-4530-8f29-70d04ae9085e',
        },
      ],
    ]
  : [];

export default defineConfig<ThemeOptions>({
  title: 'DiceBear',
  description: `DiceBear is a free, open source avatar generator with ${styleCount} avatar styles, available as an avatar library and avatar API. Generate profile pictures and user placeholder images for any project.`,
  head: [
    // Most pages load avatars from the HTTP API (seed demo, style showcase,
    // playground). Warming up the connection hides the DNS/TLS latency on
    // mobile. The avatars are plain <img> requests (no CORS), so the hint
    // must not carry a crossorigin attribute to match the connection.
    ['link', { rel: 'preconnect', href: 'https://api.dicebear.com' }],
    [
      'link',
      {
        rel: 'icon',
        type: 'image/png',
        href: '/favicon-96x96.png',
        sizes: '96x96',
      },
    ],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['link', { rel: 'shortcut icon', href: '/favicon.ico' }],
    [
      'link',
      {
        rel: 'apple-touch-icon',
        sizes: '180x180',
        href: '/apple-touch-icon.png',
      },
    ],
    ['meta', { name: 'apple-mobile-web-app-title', content: 'DiceBear' }],
    ['link', { rel: 'manifest', href: '/site.webmanifest' }],
    ['meta', { property: 'og:site_name', content: 'DiceBear' }],
    ['meta', { property: 'og:type', content: 'website' }],
    // The cards generated in buildEnd are 1200x630, so the large variant is
    // the one that matches; `summary` would crop them into a small square.
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    [
      'script',
      { type: 'application/ld+json' },
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'DiceBear',
        url: siteUrl('/'),
        description: `DiceBear is a free, open source avatar generator, available as an avatar library and Avatar API. Generate unique, deterministic SVG avatars and profile pictures with ${styleCount} styles, privacy-focused and self-hostable.`,
      }),
    ],
    [
      'script',
      { type: 'application/ld+json' },
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'DiceBear',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Any',
        url: siteUrl('/'),
        description: `Privacy-focused, open source SVG avatar generator with ${styleCount} styles. Free Avatar API, JavaScript library, PHP library, Python library, Rust library, Go library, Dart library, C# library, and CLI for generating deterministic profile pictures and user placeholder images.`,
        license: 'https://opensource.org/license/mit',
        sameAs: [
          'https://github.com/dicebear/dicebear',
          'https://www.npmjs.com/package/@dicebear/core',
        ],
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      }),
    ],
    ...thirdPartyScripts,
  ],
  srcDir: pagesDir,
  // Frontmatter is static YAML and cannot import the style counts, so pages
  // write the tokens where the numbers belong and the build substitutes them.
  // Runs before transformHead, which reads these two fields for the canonical
  // title and the og:description.
  transformPageData: (pageData) => {
    const fill = (value: string) =>
      value
        .replaceAll(STYLE_COUNT_TOKEN, String(styleCount))
        .replaceAll(ANIMATED_STYLE_COUNT_TOKEN, String(animatedStyleCount));

    if (typeof pageData.frontmatter.title === 'string') {
      pageData.frontmatter.title = fill(pageData.frontmatter.title);
    }

    if (typeof pageData.frontmatter.description === 'string') {
      pageData.frontmatter.description = fill(pageData.frontmatter.description);
    }

    if (typeof pageData.title === 'string') {
      pageData.title = fill(pageData.title);
    }

    if (typeof pageData.description === 'string') {
      pageData.description = fill(pageData.description);
    }
  },
  // VitePress's inline theme script reads localStorage unguarded. Where a
  // browser blocks site data that throws, and a reader who prefers dark gets
  // the light theme until the app has loaded.
  transformHtml: (html) =>
    html.replace(
      /(<script id="check-dark-mode">)[\s\S]*?(<\/script>)/,
      (_, open: string, close: string) =>
        `${open}(()=>{let p;try{p=localStorage.getItem('vitepress-theme-appearance')}catch{}p=p||'auto';if(p==='auto'?matchMedia('(prefers-color-scheme: dark)').matches:p==='dark')document.documentElement.classList.add('dark')})();${close}`,
    ),
  transformHead: (ctx) => {
    const result: HeadConfig[] = [];

    // The theme renders text with the self-hosted variable Inter and its
    // headings with Gabarito (see theme/index.ts); VitePress's built-in Inter
    // is disabled via theme-without-fonts. Preload the latin subsets so the
    // first paint doesn't wait a full round trip after the CSS arrives. Font
    // preloads always need `crossorigin`, even for same-origin requests.
    const fonts = [
      /inter-latin-wght-normal\.[\w-]+\.woff2$/,
      /gabarito-latin-wght-normal\.[\w-]+\.woff2$/,
    ];

    for (const pattern of fonts) {
      const font = ctx.assets.find((asset) => pattern.test(asset));

      if (font) {
        result.push([
          'link',
          {
            rel: 'preload',
            href: font,
            as: 'font',
            type: 'font/woff2',
            crossorigin: '',
          },
        ]);
      }
    }

    if (ctx.pageData.relativePath) {
      const canonicalPath = ctx.pageData.relativePath
        .replace('index.md', '')
        .replace(/\.md$/, '');

      const canonicalUrl = siteUrl(`/${canonicalPath}`);

      result.push(['link', { rel: 'canonical', href: canonicalUrl }]);

      if (canonicalPath.startsWith('legal/legal-notice')) {
        result.push(['meta', { name: 'robots', content: 'noindex, nofollow' }]);
      }

      // The Markdown twin of the page, for agents that fetch the HTML first.
      // Typed as text/markdown because the link names the format; the file
      // itself is served as text/plain, see deploy-website.yml.
      const mirrorRoute = `/${canonicalPath}`.replace(/\/?$/, '/');

      if (llms.routes.includes(mirrorRoute)) {
        result.push([
          'link',
          {
            rel: 'alternate',
            type: 'text/markdown',
            href: siteUrl(`${mirrorRoute}index.md`),
          },
        ]);
      }

      const pageTitle =
        ctx.pageData.frontmatter.title || ctx.pageData.title || 'DiceBear';
      const pageDescription =
        ctx.pageData.frontmatter.description ||
        ctx.pageData.description ||
        `DiceBear is a free, open source avatar library and Avatar API with ${styleCount} avatar styles.`;

      // og-images.ts owns which page maps to which card, so the mapping and
      // the generator cannot drift into pointing at a card that was never
      // written.
      const ogImageUrl = siteUrl(ogImagePathFor(ctx.pageData.relativePath));

      result.push(
        ['meta', { property: 'og:title', content: pageTitle }],
        ['meta', { property: 'og:description', content: pageDescription }],
        ['meta', { property: 'og:url', content: canonicalUrl }],
        ['meta', { property: 'og:image', content: ogImageUrl }],
        [
          'meta',
          { property: 'og:image:width', content: String(OG_IMAGE_SIZE.width) },
        ],
        [
          'meta',
          {
            property: 'og:image:height',
            content: String(OG_IMAGE_SIZE.height),
          },
        ],
        ['meta', { property: 'og:image:alt', content: pageTitle }],
        ['meta', { name: 'twitter:title', content: pageTitle }],
        ['meta', { name: 'twitter:description', content: pageDescription }],
        ['meta', { name: 'twitter:image', content: ogImageUrl }],
      );

      const styleRoute = canonicalPath.match(/^styles\/([^/]+)\/(presets\/)?$/);

      if (styleRoute && avatarStyles[styleRoute[1]]) {
        result.push(
          ...styleStructuredData(
            styleRoute[1],
            styleRoute[2] !== undefined,
            canonicalUrl,
            ogImageUrl,
          ),
        );
      }
    }

    return result;
  },
  buildEnd: async (siteConfig) => {
    await generateOgImages(
      siteConfig.outDir,
      siteConfig.cacheDir,
      siteConfig.srcDir,
    );
    await generateBadges(
      siteConfig.outDir,
      githubStars['dicebear/dicebear'],
      versions.core,
    );
    await llms.write(siteConfig.outDir);
  },
  vite: {
    plugins: [
      {
        // The Markdown mirrors and the two llms files are written in
        // buildEnd, which never runs under `vitepress dev`. Without this the
        // Markdown link would 404 for anyone working on the docs locally.
        name: 'dicebear:llms-dev',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const [pathname, query] = req.url?.split('?') ?? [];

            if (pathname === '/llms.txt' || pathname === '/llms-full.txt') {
              res.setHeader('Content-Type', 'text/plain; charset=utf-8');
              res.end(pathname === '/llms.txt' ? llms.index : llms.full);
              return;
            }

            // Vite requests the page modules of the dev server under these
            // same .md paths, always with a query (?import, ?t=…). Serving
            // the mirror there replaces the compiled page with raw Markdown
            // and every mirrored route renders the 404 page. The mirror
            // itself is only ever fetched bare.
            if (!pathname?.endsWith('.md') || query) {
              return next();
            }

            const markdown = await llms.render(
              pathname.replace(/index\.md$/, '').replace(/\.md$/, '/'),
            );

            if (markdown === undefined) {
              return next();
            }

            // text/plain rather than text/markdown, matching the edge rule
            // documented in deploy-website.yml: Firefox downloads a
            // text/markdown response instead of displaying it.
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end(markdown);
          });
        },
      },
      {
        // VitePress puts everything the theme entry reaches into one `theme`
        // chunk, and rolldown then folds the modules that many pages share
        // into it as well. @dicebear/core rides along that way: its two
        // compiled JSON Schema validators alone are ~160 kB, and they were
        // downloaded on text-only pages that never render an avatar.
        //
        // The grouping has to be injected here rather than through
        // `build.rolldownOptions`, because VitePress writes its own
        // `output.codeSplitting` after the user config has been merged.
        name: 'dicebear:chunks',
        apply: 'build',
        outputOptions(options) {
          const { codeSplitting } = options as {
            codeSplitting?: { groups?: unknown[] };
          };

          // Only extend a grouping that is actually there. If VitePress ever
          // stops setting one, leaving the defaults alone beats replacing
          // them with just this group.
          if (!codeSplitting?.groups) return null;

          return {
            ...options,
            // Only the hash, without the name of the module. Ad blockers match
            // file names: RU AdList blocks every URL with `/teaser.` in it, and
            // VitePress shows the 404 page when a chunk of a page is missing.
            chunkFileNames: 'assets/chunks/[hash].js',
            codeSplitting: {
              ...codeSplitting,
              groups: [
                {
                  name: 'dicebear-core',
                  test: /[/\\](@dicebear[/\\]core|js[/\\]core)[/\\]lib[/\\]/,
                },
                ...codeSplitting.groups,
              ],
            },
          } as typeof options;
        },
      },
    ],
    resolve: {
      alias: {
        '@playground': path.resolve(
          import.meta.dirname,
          'theme/components/playground',
        ),
        '@theme': path.resolve(import.meta.dirname, 'theme'),
      },
    },
  },
  themeConfig: {
    avatarStyles,
    styleCount,
    animatedStyleCount,
    avatarUniqueCounts,
    avatarStyleSizes,
    githubStars,
    llmsRoutes: llms.routes,
    majorVersion: versions.major,
    softwareLicense,
    siteTitle: '',
    // Intrinsic SVG dimensions as explicit attributes so the browser can
    // reserve the aspect ratio before the file loads (the displayed size
    // comes from the theme's CSS height). VPImage spreads nested src
    // objects onto the <img> at runtime, but ThemeableImage only types the
    // light/dark form with plain strings, hence the double cast.
    logo: {
      dark: { src: '/logo-dark.svg', width: 183, height: 32 },
      light: { src: '/logo.svg', width: 183, height: 32 },
    } as unknown as DefaultTheme.ThemeableImage,
    externalLinkIcon: true,
    search: {
      provider: 'local',
    },
    // The nav serves the developer audience of this site. The Editor targets
    // end users looking for a single avatar, so it lives on the home page and
    // in the footer instead of taking a slot on every docs page. The version
    // switcher moved to the footer as well (see theme/config/footer-links.ts),
    // and so did the About page.
    nav: [
      { text: 'Playground', link: '/playground/', activeMatch: '^/playground' },
      {
        text: 'Styles',
        link: '/styles/',
        activeMatch: '^/styles',
      },
      {
        text: 'Animated',
        link: '/animated-avatars/',
        activeMatch: '^/animated-avatars',
      },
      { text: 'Studio', link: '/studio/', activeMatch: '^/studio' },
      {
        text: 'Docs',
        link: '/start/',
        activeMatch: `^/(${docsSections.join('|')})`,
      },
    ],
    outline: [2, 2],
    editLink: {
      pattern:
        'https://github.com/dicebear/dicebear/edit/11.x/apps/docs/pages/:path',
    },
    sidebar: {
      '/styles/': sidebarStyles,
      ...Object.fromEntries(
        docsSections.map((section) => [`/${section}/`, sidebarDocs]),
      ),
    },
  },
  sitemap: {
    hostname: SITE_ORIGIN,
  },
  markdown: {
    theme: { light: shikiLight, dark: shikiDark },
    // Sentence case labels on the callouts, the renderer's default shouts.
    container: {
      tipLabel: 'Tip',
      infoLabel: 'Info',
      warningLabel: 'Warning',
      dangerLabel: 'Danger',
      detailsLabel: 'Details',
    },
    config: (md) => {
      // The counterpart of transformPageData for page bodies: prose cannot
      // read themeConfig at build time, and a Vue interpolation would reach
      // the Markdown mirrors as literal source text. Substituted before
      // parsing, so the tokens work in any Markdown position.
      md.core.ruler.before('normalize', 'dicebear-count-tokens', (state) => {
        state.src = state.src
          .replaceAll(STYLE_COUNT_TOKEN, String(styleCount))
          .replaceAll(ANIMATED_STYLE_COUNT_TOKEN, String(animatedStyleCount));
      });

      // Code groups render as DocsCodeGroup, so they get the site's tabs. As
      // in VitePress's own rule, the first titled block starts out active.
      md.renderer.rules['container_code-group_open'] = (tokens, idx) => {
        const labels: string[] = [];

        for (
          let i = idx + 1;
          tokens[i].type !== 'container_code-group_close';
          i++
        ) {
          const label =
            tokens[i].type === 'fence'
              ? tokens[i].info.match(/\[(.+?)\]/)?.[1]
              : undefined;

          if (label === undefined) continue;
          if (labels.length === 0) tokens[i].info += ' active';

          labels.push(label);
        }

        const attribute = md.utils.escapeHtml(JSON.stringify(labels));

        return `<DocsCodeGroup :labels="${attribute}">\n`;
      };
      md.renderer.rules['container_code-group_close'] = () =>
        '</DocsCodeGroup>\n';
    },
  },
});

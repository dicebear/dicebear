# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Core:** A style can calculate a color from another one with `derivedFrom`.
  `lightness` moves it toward white, toward black or toward the lightness of the
  color in `toward`, and `chroma` scales how colorful it is. The hue stays the
  same, so a light tone does not turn gray the way a transparent one does. When
  a user sets the source color, the derived colors follow, including the stops
  and the angle of a gradient. Every option of a derived color can still be set
  on its own.
- **CLI:** `dicebear compare` reports changes to `derivedFrom`, `toward`,
  `lightness` and `chroma`.
- **Docs:** The playground and the style pages name the color a calculated color
  follows, and the playground shows what comes out for the current seed. The
  schema reference, the guides and the core specification describe
  `derivedFrom`.

### Changed

- Updated to `@dicebear/styles` 11.2.1 with the wrapped turban in Jonna and
  Jonna Kids.

### Fixed

- **Docs:** Stats and sizes that round up to the next unit show in that unit, so
  999,950 reads 1M or 1.0M and not 1000K, and 999.95 GB reads 1.00 TB.

## [11.2.1] - 2026-12-17

### Security

- **Core:** Every core requires schema 3.2.1. Its injection filter rejects
  `image()`, `image-set()`, `-webkit-image-set()` and `src()`. They take a URL
  as a plain string, without `url(`, so an external address in a style
  definition passed validation and ended up in the SVG. Thanks to Tran Do Duy
  Quang for the report.

### Changed

- **Core (Rust):** `jsonschema` is built without its default features. They
  fetch a remote `$ref` over HTTP or from a file, and the two schemas reference
  only themselves, so validation does not change. A build of the crate no longer
  compiles `reqwest`, `hyper`, `rustls` or `aws-lc-sys`.

## [11.2.0] - 2026-12-02

The first stable release of 11.2. The code of the cores is the same as in
11.2.0-rc.1, only the CLI now requires the released styles. Compared to 11.1.0:

- **Core:** A variant can hide other components with `hides`, so a headscarf can
  hide the beard. Every core requires schema 3.2.0.
- **CLI:** `dicebear compare` reports changes to `hides`, and the CLI requires
  `@dicebear/styles` `^11.2.0`.
- **Styles:** 11.2.0 fixes hearing aids, earrings, the headscarf and the shade
  under brims in Jonna and Jonna Kids. Jonna now needs DiceBear 11.2 in every
  language, and Jonna Kids still works with 11.1.

### Changed

- **CLI:** Requires `@dicebear/styles` `^11.2.0`, which fixes hearing aids,
  earrings and the headscarf in Jonna and Jonna Kids. Jonna now needs DiceBear
  11.2, because its headscarf hides the beard with `hides`.

## [11.2.0-rc.1] - 2026-12-02

### Added

- **Core:** `hides` on the variants of a style definition. It lists components
  that render nothing while the variant is picked, so a headscarf can hide the
  beard that would otherwise be drawn over it. The name of a base component also
  hides its aliases, hiding wins over the probability and variant options, and
  it changes no other pick. The validator rejects unknown names, a variant that
  hides its own component, and chains. Definitions without the field render the
  same avatars as before.
- **CLI:** `dicebear compare` reports changes to `hides`.

### Changed

- **Core:** Every core requires schema 3.2.0. A style that uses `hides` needs
  core 11.2 in every language: core 11.1 rejects the definition, or ignores the
  field and draws the hidden components, depending on the language and the
  installed schema version.
- **Docs:** The count of unique avatars leaves hidden components out.

## [11.1.0] - 2026-12-01

The first stable release of 11.1. The code is the same as in 11.1.0-rc.2, the
entries of both release candidates below describe the changes in detail.
Compared to 11.0.0:

- **Core:** Color groups of a style definition can ask for a minimum contrast to
  other color groups with `minContrast`. Every core requires schema 3.1.0.
- **Styles:** Bears, Gaze 3D, Jonna, Jonna Kids, Shape Face and Skyline are new,
  which makes 69 styles. Jonna and Jonna Kids use `minContrast` and need
  DiceBear 11.1 in every language. The other styles also work with 11.0, and the
  avatars of the 63 styles of 11.0 stay the same.
- **Core:** A component that renders itself is rejected when the style loads.
- **JavaScript:** `@dicebear/core/lite` runs no validator at all.
- **Editor:** The standalone editor is gone from this repository, the editor
  view of the [Playground](https://www.dicebear.com/playground/?mode=editor)
  replaces it.

## [11.1.0-rc.2] - 2026-12-01

The second release candidate of 11.1. The code of the cores is the same as in
11.1.0-rc.1, only the required schema changed.

### Changed

- **Core:** Every core requires the released schema 3.1.0 instead of 3.1.0-rc.1:
  npm `@dicebear/schema` `^3.1.0`, Packagist `dicebear/schema` `^3.1.0`, PyPI
  `dicebear-schema>=3.1.0,<4`, crates.io `dicebear-schema` `3.1.0`, pub.dev
  `dicebear_schema` `^3.1.0`, NuGet `DiceBear.Schema` `[3.1.0,4.0.0)` and Go
  `github.com/dicebear/schema/v3` v3.1.0.
- **CLI:** Requires `@dicebear/styles` `^11.1.0`, which adds six styles: Bears,
  Gaze 3D, Jonna, Jonna Kids, Shape Face and Skyline.

## [11.1.0-rc.1] - 2026-11-29

### Added

- **Core:** `minContrast` on the color groups of a style definition. It maps the
  names of other color groups to the minimum WCAG 2.1 contrast ratio to keep to
  them. The color is still picked at random, but only from the colors that reach
  every minimum, whether they come from the palette or from the user. If none
  does, the one that comes closest is used. Definitions without the field render
  the same avatars as before.
- **Core:** `OptionsDescriptor` reports `minContrast` on color options.
- **CLI:** `dicebear compare` reports changes to `minContrast`.

### Changed

- **Core:** Every core requires schema 3.1.0. A style that uses `minContrast`
  needs core 11.1 in every language: core 11.0 rejects the definition, or
  ignores the field and renders other colors if schema 3.1 is installed.
- **JavaScript:** `@dicebear/core/lite` now runs no validator at all. It used to
  skip only the schemas and still checked that every alias points at a base
  component, that no component renders itself and that keyframes are in order. A
  definition from your own code that breaks one of these rules is no longer
  rejected there and may fail while rendering. The package root checks
  everything as before.

### Removed

- **Editor:** The standalone editor is gone from this repository. The editor
  view of the [Playground](https://www.dicebear.com/playground/?mode=editor)
  replaces it, with more styles and download formats.

### Fixed

- **Core:** A component that renders itself, directly, through other components
  or through one of its aliases, made the renderer recurse until the stack ran
  out. JavaScript, Python and Dart threw a stack overflow error, while Go, Rust
  and PHP before 8.3 could end the whole process. `Style` now rejects such a
  definition when it loads and names the reference that closes the cycle. C#
  used to catch the cycle while rendering and threw
  `CircularComponentReferenceException`. It now rejects the definition at load
  with `StyleValidationException`, like the other languages.
- **JavaScript:** An alias whose `extends` named a member of `Object.prototype`,
  such as `constructor` or `toString`, passed validation and failed later while
  rendering with a `TypeError`. It is now rejected as an unknown component, as
  in the other languages.
- **Go, Dart:** Validation errors named the schemas by a URI with version
  `3.0.0-rc.1`, although both cores used the released schema 3.0.0. They now
  name the version they require.

## [11.0.0] - 2026-11-25

The first stable release of the 11.x line. Compared to 10.7.0:

- **Animations:** The 21 animated styles describe their animations as keyframes
  in the definition, and every core turns them into CSS. `animation: true`
  replaces `animationVariant` and the `animation` tag, and animation stays off
  without it. `${name}Animation` switches a single animation on or off,
  `animationSpeed` and `animationDelay` set pace and start, also per name, and
  `animationRespectReducedMotion: false` drops the `prefers-reduced-motion`
  query for renderers that ignore media queries.
- **Styles:** Cats and Dogs are new, which makes 63 styles. 35 character styles
  tag their variants, so the `tags` option can filter them by mood, hair length,
  headwear, facial hair, eyewear and accessories.
- **CLI:** `dicebear create` and `dicebear optimize` replace the old style
  commands and flags. `dicebear compare` is new and checks whether a new version
  of a style still renders like the released one.
- **JavaScript:** `@dicebear/core/lite` leaves out the validators and is about
  half the size. `@dicebear/styles` has `all()` and `get()`, and the error
  classes are exported.
- **Markup:** Every component `<use>` carries a `data-dicebear-component`
  attribute with the component's name.

Core 11 draws the 10.x styles unchanged, so most projects can update the core
first. The page
[Upgrading to DiceBear 11](https://www.dicebear.com/understand/upgrading/) lists
what to check, from the CLI commands to the changes in Styles 11. The release
candidate entries below have the details.

### Added

- **Core (JS):** `@dicebear/core` and `@dicebear/core/lite` export
  `ValidationError`, `StyleValidationError`, `OptionsValidationError` and
  `CircularColorReferenceError`, as the other languages already did. A caller
  can now tell a broken definition from wrong options with `instanceof` instead
  of comparing `error.name`.

### Changed

- **Styles:** Bumped `@dicebear/styles` to `11.0.0` for the CLI, the docs, and
  the editor.
- **Core (all languages):** The cores require the released `@dicebear/schema`
  3.0.0 instead of 3.0.0-rc.1: npm `@dicebear/schema` `^3.0.0`, Packagist
  `dicebear/schema` `^3.0.0`, PyPI `dicebear-schema>=3.0.0,<4`, crates.io
  `dicebear-schema` `3.0.0`, pub.dev `dicebear_schema` `^3.0.0`, NuGet
  `DiceBear.Schema` `[3.0.0,4.0.0)` and Go `github.com/dicebear/schema/v3`
  `v3.0.0`.
- **Core (Rust):** The crate declares `rust-version = "1.88"`. The ICU crates
  that `jsonschema` pulls in need it, so a fresh build already failed on older
  compilers, while the docs promised 1.80.
- **Release:** `scripts/version.mjs` refuses a stable version while a port still
  depends on a prerelease of `@dicebear/schema` or `@dicebear/styles`. NuGet
  refuses to pack such a package, and Go and NuGet would resolve the release
  candidate. The first release of a major also sets its date on the supported
  versions page.

### Fixed

- **CLI:** List values with a fixed set of choices, such as
  `--flip none,horizontal` and `--backgroundColorFill solid,linear`, were
  checked as one value and rejected. Number lists such as `--fontWeight 400,700`
  failed validation, a range with a negative minimum such as `--rotate -10,10`
  was read as flags, and a range given as two repeated flags was rejected. All
  of these work now, which also repairs the CLI commands the style pages of the
  docs print.
- **Core (JS):** TypeScript checks the options of `new Avatar(style, options)`
  against the style's definition. The definition type got lost when a `Style`
  was passed on, so an unknown variant name compiled without an error.
- **Docs:** The Go README imported `github.com/dicebear/styles/v10`, and the Go
  snippet of the placeholder recipe did not compile. The C# pages name .NET
  Framework 4.6.2, the oldest version `System.Text.Json` supports. A list in
  `fontFamily` picks one font per seed, which the examples now say instead of
  calling it a font stack. The upgrade notes for 10.x list every change to
  check, including the Pixel Art and Stripes drawings that 11.x changes.
- **CLI:** `compare` reported changes as identical in two cases. Styles with
  text were rendered without fonts, so resvg drew no text at all; such styles
  now load the system fonts. And the renders are still images, so a changed
  animation went unnoticed; `compare` now diffs the keyframes of every animation
  as well.
- **CLI:** `--tolerance abc` or `--threshold 5` turned every render into a pass.
  Both must be numbers in range now.
- **CLI:** A reader that closes the pipe early, as in
  `dicebear compare … | head`, ended the process with exit code 0. `compare` and
  `optimize --check` now finish and keep their exit code.
- **CLI:** `optimize -o <dir>` with two inputs of the same file name wrote one
  over the other, and `compare` of a directory with both `x.json` and
  `x.min.json` ignored one of them. Both refuse now.
- **CLI:** `-o -` writes to stdout, `-o avatar.gif` is refused instead of
  creating a directory of that name, `--blinkAnimation` and
  `--animationRespectReducedMotion` work before the style name, a repeated
  `--count`, `--precision` or `--seeds` takes the last value, and the error for
  a broken definition names the file.
- **Core (JS):** A typed style refused options typed as `StyleOptions` or
  `Record<string, unknown>`, such as options read from a query string, which
  10.x accepted. `@dicebear/core/lite` resolves under `moduleResolution: "node"`
  too.
- **Core (JS):** `options` set to `null` threw a `TypeError`. It renders the
  default avatar, as in the other ports.
- **Core (JS, Python):** A variant weight of `Infinity` rendered, where the
  other ports turn it down. Non-finite numbers in options are a validation error
  now.
- **Core (Go, PHP):** A `{color}ColorFillStops` past the integer range, such as
  `1e19`, dropped the gradient. It draws the same gradient as in the other ports
  now.
- **Core (PHP):** `size: 64.0`, which the schema accepts as an integer, threw a
  `TypeError`.
- **Core (C#):** `minLength` and `maxLength` counted text elements instead of
  code points, so a title of 129 accented letters written with combining marks
  passed where the other ports reject it.
- **Docs:** The HTTP API URLs that the site generates keep a colon as it is,
  `tags=eyewear:glasses` instead of `tags=eyewear%3Aglasses`. Both work.
- **Docs:** The download menu of the Playground names the size a JPEG, WebP or
  AVIF file really gets. The HTTP API stops at 256 px, so a larger size set
  under Output now reads "256 px max" instead of a size the file never had.
- **Docs:** The tag reference counts a wreath of flowers around the head as
  `headwear:headband`, as Adventurer and Avataaars tag it. Single decorations in
  the hair keep the bare `headwear` tag.

## [11.0.0-rc.4] - 2026-11-24

### Changed

- **Core (all languages):** `animationMotionQuery` from 11.0.0-rc.3 is now
  called `animationRespectReducedMotion`. The new name says what the option is
  about, the viewer's `prefers-reduced-motion` setting, rather than how the core
  honors it. Behavior and default stay the same, and so does every avatar.
  Options that still use the old name fail validation, so replace
  `animationMotionQuery=false` with `animationRespectReducedMotion=false`.
  Requires `@dicebear/schema` 3.0.0-rc.1, and the Go core now imports
  `github.com/dicebear/schema/v3`.

- **Core (all languages):** Ill-formed text in `seed` and `title` becomes U+FFFD
  before the core hashes or renders it. In JS, Python, C# and Dart that is a
  lone surrogate, for example half of an emoji. In Go and PHP it is an
  ill-formed UTF-8 sequence, with one U+FFFD per maximal subpart. Such a seed
  now renders the same avatar in every port, where the ports used to disagree
  with each other. Avatars for such seeds and titles change. All others stay the
  same.

### Fixed

- **Core (all languages):** Options and style definitions nested deeper than 64
  levels are now turned down as invalid in every port, as C# already did.
  Before, each port drew its own line, and several crashed instead: Dart with a
  `StackOverflowError`, also on values that contain themselves, Rust on a thread
  with the default 2 MiB stack, which aborts the process, and Python 3.10 and
  3.11 while the validator wrote a deeply nested value into its error message.
- **Core (PHP):** A style definition that `json_encode()` cannot encode, such as
  one with ill-formed UTF-8, threw a `TypeError`. It now throws a
  `StyleValidationError`.
- **Core (Go):** Options that `encoding/json` cannot encode, such as options
  that contain themselves, returned the `encoding/json` error. They now return a
  `ValidationError` for the options, with the original error as its cause.
- **Core (Python):** `Style.from_json` raised a `RecursionError` for JSON text
  nested deeper than the JSON decoder reads, a few hundred to a few thousand
  levels depending on the Python version. It now raises a `StyleValidationError`
  like any definition past the depth limit.
- **Core (Python):** A seed or option value with a lone surrogate raised
  `UnicodeEncodeError` while hashing or sorting.

## [11.0.0-rc.3] - 2026-11-15

### Added

- **Core (all languages):** Every component `<use>` now carries a
  `data-dicebear-component` attribute with the component's name, e.g.
  `<use href="#eyes-…" data-dicebear-component="eyes"/>`. Aliases carry their
  own name, such as `shape01`. Scripts and stylesheets can use it to select
  parts like the eyes or the mouth instead of parsing the def IDs, which remain
  internal. Avatars don't change; the markup gets one attribute longer per
  component.

- **Core (all languages):** The `animationMotionQuery` option. The animation CSS
  sits inside a `prefers-reduced-motion: no-preference` media query, which SVG
  renderers without media query support skip, so an animated avatar stays still
  in them. Flutter's SVG libraries are one case (#568). With
  `animationMotionQuery: false` the query is left out and the app decides from
  the system setting whether to pass `animation`. The default keeps the query,
  and renders that leave the option unset don't change. The resolved options of
  an animated avatar now list `animationMotionQuery`. Requires
  `@dicebear/schema` 2.1.0.

### Removed

- **Core (JS, Python, Rust, Go, Dart):** The color helpers are no longer public.
  `@dicebear/core` and `@dicebear/core/lite` drop the `Color` export, the Python
  package and the Dart library drop `Color`, the Rust crate drops the `color`
  module, and the Go package `github.com/dicebear/dicebear-go/v11/color` moves
  to `internal/color`. The renderer still uses them, so avatars don't change.
  PHP and C# already kept them internal. Code that called them can copy the
  functions it needs from the source.

### Changed

- **Styles:** Bumped `@dicebear/styles` to `11.0.0-rc.3` for the CLI, the docs,
  and the editor. The release adds `cats` and `dogs`, which take the collection
  from 61 to 63 styles. Both are animated, which takes that count from 19 to 21.
  Each has a style page with its own preview row and a preset gallery, and both
  are in the editor. The sidebar icons in the docs now come from the 11.x API,
  which is the first one that serves the two.

### Fixed

- **CLI:** The CLI runs on Windows. It read its own `package.json` through a URL
  path, which is not a valid file path on Windows, so every command,
  `dicebear --version` included, failed with `ENOENT`. Paths with spaces or
  other characters that URLs encode work as well.

## [11.0.0-rc.2] - 2026-09-07

### Removed

- **CLI:** The style names are no longer commands, and `--optimize`,
  `--optimize-check` and `--optimize-precision` are gone. `dicebear lorelei` is
  now `dicebear create lorelei`, and `dicebear my-style.json --optimize` is
  `dicebear optimize my-style.json -o my-style.json`. A bare style name gets a
  hint to the new command.

- **Core (JS, PHP, Python):** `Avatar` no longer accepts a raw style definition,
  deprecated since 10.1. Pass a `Style`:
  `new Avatar(new Style(definition), options)`. JS throws a `TypeError`, PHP and
  Python reject the argument by type.

### Changed

- **CLI:** `dicebear create <style>` prints one avatar to stdout, as SVG, JSON
  or the raw bytes of a raster format, so it can be piped. `-o` names a file,
  whose extension picks the format, or a directory for `--count`. The license
  banner and the progress bar go to stderr. `dicebear optimize <definition...>`
  prints the optimized definition to stdout and writes with `-o`, either one
  file or a directory for several definitions, `--check` reports without
  writing. svgo runs until a fresh pass leaves the output alone, so a written
  file always passes its own check. List options take a comma-separated value
  (`--backgroundColor b6e3f4,c0aede`) or repeated flags; a flag no longer
  swallows the style name that follows it. Only the requested style is loaded,
  which makes every call start faster.
- **Styles:** Bumped `@dicebear/styles` to `11.0.0-rc.2` for the CLI and the
  docs. The definitions reference `@dicebear/schema` 2.0.1.
- **Core (Go):** The module path is `github.com/dicebear/dicebear-go/v11`, as Go
  requires for the new major version. `11.0.0-rc.1` still carried `/v10` and was
  not fetchable as a Go module. The release script and the workspace tests now
  check the path against the version before a tag is created.
- **Core:** All seven cores require `@dicebear/schema` 2.0, which carries the
  animation options and the boolean `animation`. The Go module imports
  `github.com/dicebear/schema/v2`.
- **Core:** `*ColorOrder: 'fixed'` treats the style's palette the way it treats
  user colors, as announced in 10.5: the palette is used in its definition
  order, duplicates included, the contrast sort is skipped, and the gradient
  stop count defaults to the number of colors. The deduplicated, code-point
  sorted fallback is gone from all seven cores.
- **Core:** `animation` is a boolean. The name and list forms from 11.0.0-rc.1
  are gone, a single animation is switched through its `${name}Animation` option
  instead.
- **Core:** All seven cores require `@dicebear/schema` 2.0.2, which rejects
  `animations` below `defs` and `clipPath` and on elements a group cannot wrap,
  such as `stop`, `tspan` and the filter primitives. The wrappers the renderer
  adds never reach a `<use>` instance and are no valid clipPath content, so such
  an animation played nowhere and could hide the clipped content. Animations
  below `mask` stay allowed.
- **Core:** The renderer reads an element's animation switches once, after its
  children rendered. The resolved options of an avatar no longer depend on
  whether a pruned wrapper carried an `opacity` attribute.

### Added

- **CLI:** `dicebear compare <before> <after>` checks whether a new version of a
  style still renders like the released one. It takes two definition files or
  two directories, paired by file name. For every pair it diffs the canvas,
  meta, components, variants, weights, probabilities and palettes, renders a
  number of seeds on both sides, and renders every variant on its own with the
  rest of the avatar pinned. Renders are compared pixel by pixel with resvg and
  pixelmatch, `--tolerance` sets the share of pixels a render may differ by. The
  result is a table with one row per style and a detail block per change, or
  JSON with `--json`, and `-o` writes before, after and diff images of every
  reported render. The exit code is non-zero when anything differs.
- **Core (JS):** `@dicebear/core/lite` exports the same API as the package root
  without the two schema validators, about 14 kB instead of 30 kB gzipped. It is
  for definitions and options that come from your own code. The root entry keeps
  validating, so nothing changes for existing imports.
- **Core:** A switch and a speed per animation, in all seven cores.
  `blinkAnimation: true` plays the `blink` timelines alone, `animation: true`
  with `blinkAnimation: false` plays everything but them, and
  `blinkAnimationSpeed: 2` sets their pace, as a factor or a range the seed
  picks from. Each named option wins over its global counterpart. The options
  descriptor lists one switch and one speed field per animation name.
- **Core:** `animationDelay` and `${name}AnimationDelay` shift the start of the
  animations by seconds, added after the speed applies. As a range such as
  `[0, 5]` every seed starts at its own moment, so a wall of avatars no longer
  blinks in unison.

## [11.0.0-rc.1] - 2026-09-01

### Added

- **Core:** All seven cores render the declarative animations of
  `@dicebear/schema` 1.6. The new `animation` option is off by default, `true`
  plays every timeline of a style, and a name or a list of names plays only
  those. `animationSpeed` scales the pace, as a factor or as a range the seed
  picks from. With the option off the SVG stays byte-identical to before, so
  raster output and the HTTP API remain static. The CSS respects
  `prefers-reduced-motion`, and the options descriptor lists both options only
  for styles that carry animations.

- **CLI:** `--optimize` rebuilds circles and ellipses that an editor exported as
  paths, and keeps `animations` blocks intact.

- **Docs:** The playground has an animation section, and the guide for
  implementing a core covers the tag filter and the animation rendering.

### Changed

- **Editor:** Exports stay static, so the `animation` option is hidden.

## [10.7.0] - 2026-08-26

### Changed

- **Styles:** Bumped `@dicebear/styles` to `10.6.0` for the CLI, the docs, and
  the editor. The release adds `cameo`, `gaze`, `marbles`, `shadows`, `slice`,
  and `stack`, which take the collection from 55 to 61 styles. `gaze` is
  animated, which takes that count from 18 to 19. Each of the six has a style
  page with its own preview row and a preset gallery, and the four the docs list
  under Characters are in the editor too.

- **Editor:** Option labels can now differ per style. They are one flat map per
  language, because an option key almost always means the same thing wherever it
  appears. German was the exception: it gave the head and the piece sitting on
  top of it the same word, "Kopf", in `bottts` and `croodles`, which put two
  identical tabs in one strip, while English and Portuguese already told the two
  apart. A style that needs a different word now overrides that one label under
  `styles.<styleName>` in the message file, and only the language that deviates
  carries an override. `marbles` and `cameo` took one too, for a highlight that
  German and Portuguese called a flower and for a body color on a style that
  draws no body. `npm run validate:messages` now fails the build on a missing
  label, on two keys resolving to the same word inside one style, and on an
  override whose key or style is gone.

### Fixed

- **Core (C#):** Validation and rendering now agree with the other cores in
  several places where 10.7.0-rc.1 did not. Schema patterns are rewritten before
  they are compiled, because .NET reads `$` as matching before a trailing
  newline and narrows `\s` to ASCII, which let a trailing newline through every
  anchored pattern and let non-ASCII whitespace past the `javascript:` and
  `url()` filters. A seed or title holding an unpaired surrogate keeps it
  instead of becoming U+FFFD, which used to produce a different avatar. The JSON
  envelope writes supplementary-plane characters literally. `Avatar.FromJson`
  rejects JSON that is not an object. A component that references itself raises
  `CircularComponentReferenceException` instead of overflowing the stack.

  The color helpers are no longer public. `DiceBear.Color` collided with
  `Godot.Color`, `UnityEngine.Color` and `System.Drawing.Color`, so a file with
  `using DiceBear;` stopped compiling. This is a breaking change for anyone on
  10.7.0-rc.1 who called them.

## [10.7.0-rc.1] - 2026-08-22

### Added

- **Core:** A C# port, published to NuGet as `DiceBear.Core`. It renders SVG
  byte-identical to the JavaScript reference and the PHP, Python, Rust, Go, and
  Dart ports, and runs the shared parity fixtures to prove it. The package
  targets `netstandard2.0` and `net8.0`, which covers .NET 8 and newer, .NET
  Framework 4.6.1 and newer, Unity, and Godot 4.2+ with .NET. Godot was the
  reason it exists: its two scripting languages are GDScript and C#, and until
  now a Godot game could only reach DiceBear over the network. The schemas come
  from the new `DiceBear.Schema` package and are validated with JsonSchema.Net.

  Two things needed extra care to keep the output identical. The invariant
  culture only applies simple case mappings, so `ß` would stay `ß` where the
  reference writes `SS`, and the port carries the full JavaScript uppercase
  table instead. `Math.Round` rounds halves to even, so the number formatter
  compares the fractional part against 0.5 the way `Math.round` does.

  The docs gained a C# library page, and the style pages, the playground and the
  guides all carry C# snippets now. The style definitions come from the new
  `DiceBear.Styles` package.

## [10.6.1] - 2026-08-18

### Fixed

- **Core (all languages):** Avatars no longer carry empty wrapper elements. An
  optional component that came up empty left its wrapper behind, and in
  `notionists` that wrapper sits inside a mask. A masked group without content
  has no bounding box, and AndroidSVG takes the mask size from that box, so the
  whole file fails to render. Gallery apps on Android showed such avatars as
  corrupted while browsers drew them fine. Every file reported as broken has
  such a wrapper, and the working ones from the same download do not. A wrapper
  is now left out when nothing inside it renders, unless it carries an id that
  something may point at. `bottts-neutral`, `clay`, `critters`, `notionists`,
  and `squircles` were affected, `bottts-neutral` in about half of all seeds.
  The rendered image does not change.

## [10.6.0] - 2026-08-16

### Added

- **Core:** Color fields in `OptionsDescriptor` now carry `notEqualTo`, the list
  of color groups a group must differ from, next to the existing `contrastTo`,
  in all six core implementations (JavaScript, PHP, Python, Rust, Go, and Dart).
  Tooling that picks colors itself needs both constraints, because one explicit
  color per group leaves the renderer nothing to sort or filter. The descriptor
  parity fixtures and the guide on accessing all available options cover the new
  property.

### Changed

- **Styles:** Bumped `@dicebear/styles` to `10.5.0` for the CLI, the docs, and
  the editor. The release adds `cutouts`, `line-face` and `patchwork`, which
  take the collection from 52 to 55 styles, and exposes the dark color nine
  existing styles draw with as a color group: `inkColor` on seven of them,
  `outlineColor` on `lorelei`, and `strokeColor` on `toon-head`. The CLI was
  still on `^10.4.0`, a range that never matched the prerelease, so it had been
  shipping 52 definitions while the docs and the editor were already on 55.

### Fixed

- **Editor:** Shuffle drew every color on its own and ignored the `contrastTo`
  and `notEqualTo` constraints from the style definition. In `thumbs` that gave
  the shape the background color in about one of five shuffles, where it then
  vanished, and picked the worse of black and white for eyes and mouth about
  half the time. `clay`, `critters`, `micah`, `voxel-art`, and `voxel-bot` were
  affected too. Shuffle now resolves colors in dependency order and applies the
  same constraints as the renderer.

## [10.5.0] - 2026-08-09

### Added

- **Core:** New per-color option `*ColorOrder` with the values `random` and
  `fixed`, in all six core implementations (JavaScript, PHP, Python, Rust, Go,
  and Dart). `random` is the previous behavior: the PRNG shuffles the colors
  before use. With `fixed`, colors passed via `*Color` keep exactly the given
  order; gradient fills apply them as stops from first to last, solid fills
  always use the first color, and the number of gradient stops defaults to the
  number of given colors. Without user-supplied colors, `fixed` only skips the
  shuffle and uses the style's palette in sorted order; `contrastTo` and
  `notEqualTo` constraints still apply, so referenced color groups can keep the
  result seed-dependent. Existing avatars are unaffected, since `random` stays
  the default. Requested in discussion
  [#549](https://github.com/orgs/dicebear/discussions/549) for building
  gradients with a fixed color sequence, such as flag colors. `@dicebear/schema`
  1.4.0 validates the option, and two new parity fixture cases per style pin its
  behavior across the ports. The core options guide and the implementation
  specification cover the details.
- **Docs:** Style pages for `voxel-art` and `voxel-bot`, the two styles new in
  `@dicebear/styles` 10.4.0. The animated-avatars page now fills its style count
  from the definitions at build time, through the same token mechanism the
  overall count already uses; the hardcoded number it replaces had gone stale
  at 15.
- **Editor:** The eight character styles the editor was missing: `clay`,
  `critters`, `moods`, `pixelbot`, `sprouts`, `thumbs`, `voxel-art`, and
  `voxel-bot`. Its style list now matches the docs' Characters category exactly,
  and the new option labels are translated into English, German, and Portuguese.
  The animation option stays hidden in the editor, since its export writes
  static files; an avatar without an explicit `animationVariant` never animates,
  because every animated variant carries weight 0.

### Changed

- **Core (JavaScript):** The schema validators are now generated with
  [`@exodus/schemasafe`](https://github.com/ExodusMovement/schemasafe) instead
  of Ajv. The published package still has no runtime dependencies, and the
  validator code shrinks from 164 KB to 114 KB minified, so browser bundles of
  `@dicebear/core` shrink by the same amount. Both compilers accept and reject
  the same inputs: every published style definition and a set of deliberately
  broken samples produced identical verdicts. Error messages change, however.
  schemasafe reports JSON pointers without prose, so the message is now derived
  from the failing keyword (`/size is smaller than allowed`), and every
  `ValidationErrorDetail` carries two new optional fields, `schemaPath` and
  `keyword`, that name the schema rule behind a failure. When an object violates
  a named property and a pattern property at the same time, the error list only
  reports the first group; the verdict is not affected.
- **CLI:** Removed the unused `ajv` dependency, which makes a CLI install about
  2.7 MB smaller.
- **Converter:** The browser build no longer bundles an XML parser. Setting the
  render size and mirroring `mask-type` declarations now run on the native
  `DOMParser` and `XMLSerializer`, which every browser ships. The XML dependency
  stack (fast-xml-parser and friends) made up nine tenths of the browser bundle;
  it stays in the Node build, where no native XML machinery exists. A browser
  bundle of `@dicebear/converter` shrinks from 26 kB to 1.4 kB gzipped. Two
  edges change with the parser: a malformed SVG now fails with a clear error
  instead of a parser-specific one, and when `normalizeMaskType` rewrites a
  document in the browser, empty elements come back self-closing. Both helpers
  are covered by new jsdom-based tests.
- **Styles:** Bumped `@dicebear/styles` to `10.4.0` for the CLI, the docs, and
  the editor. The release adds `voxel-art` and `voxel-bot`, which take the
  collection from 50 to 52 styles. Both ship the opt-in `animation` component,
  so 18 of the 52 styles can now animate.

### Deprecated

- **Core:** The sorted fallback order that `*ColorOrder: 'fixed'` applies when
  no `*Color` option is set. In DiceBear 10, this case deduplicates and
  code-point sorts the style palette, so palettes keep their canonical order and
  only the shuffle is skipped. DiceBear 11 will use the palette in its
  definition order instead, the same verbatim rule that already applies to
  user-supplied colors. That removes the user-colors/palette distinction from
  the resolvers and makes `fixed` mean the same thing for both sources. The sort
  site in each of the six ports carries a matching deprecation comment.

### Fixed

- **Docs:** The bundle size estimator now reports what a bundler actually ships:
  one minified bundle per package, gzipped as a whole. It previously gzipped
  every published file on its own without minification, which showed
  `@dicebear/core` at 58 kB instead of 26 kB and `@dicebear/converter` at 8 kB
  instead of 26 kB, since the converter's browser build pulls its XML
  dependencies into the bundle. The converter hint also claimed PDF output; the
  package converts to PNG, JPEG, WebP, and AVIF.

## [10.4.0] - 2026-08-01

### Changed

- **Styles:** Bumped `@dicebear/styles` to `10.3.0`. The release adds thirteen
  styles: `blobs`, `clay`, `constellation`, `critters`, `landscape`, `loops`,
  `moods`, `pixelbot`, `planets`, `sprouts`, `squircles`, `waves`, and `weave`.
  It also gives `shapes`, `glass`, `thumbs`, `initial-face`, and every new style
  except `weave` an opt-in `animation` component, which stays off until the
  `animationVariant` or `tags` render option turns it on.

## [10.4.0-rc.2] - 2026-07-31

### Fixed

- **Converter:** Raster conversion no longer drops parts of rotated avatars with
  translucent layers. The resvg build that `resvg-js` bundles places the
  isolation layer of an `opacity` group in the wrong coordinate space when the
  group sits under both a `clip-path` and a large rotation, and cuts the group's
  content. The `waves` style lost about half of its image in every raster
  format, including through the HTTP API. Since the viewport crops to the canvas
  anyway, the converter now removes clip paths that cover exactly the canvas
  before it hands the SVG to resvg. A clip with rounded corners is removed as
  well and re-applied to the rendered image, so the `radius` option keeps
  working. Its corners are drawn by sharp instead of resvg as a result, which
  changes their antialiasing slightly.

## [10.4.0-rc.1] - 2026-07-31

### Added

- **Core (all languages):** A new `tags` render option narrows the pool of
  variants an avatar is drawn from. Styles may label their variants with tags
  such as `animation` or `hairLength:long`, and the option keeps or drops
  variants by those labels, so one trait is pinned down while the rest of the
  avatar stays varied. A token is `category` or `category:value`, with a leading
  `!` to exclude. An include keeps the variants carrying a matching tag together
  with those that carry no tag in the category. Several values of one category
  act as "or", different categories act as "and", and an exclude wins over an
  include. A bare `category` token requires the category and drops the variants
  without a tag in it, but only in the components where the category is in use.
  An unknown category is ignored, an unknown value is not: since nothing matches
  it, every variant tagged in that category drops out. A per-component
  `{component}Variant` option is more specific and switches the filter off for
  that component. If a filter leaves a component without a variant, the
  component is not drawn. The option takes a string or an array of strings, and
  in the HTTP API it is the comma-separated `tags` query parameter. Styles that
  carry no tags are unaffected. In the DiceBear styles, tags currently describe
  one thing, the opt-in animation of the animated styles, so `tags=animation`
  turns that animation on at a random speed per seed and `!animation` keeps it
  off. The character categories follow in a later release.
- **Docs:** Two guides cover the new option, "Filter Avatar Variants with Tags"
  for the filter itself and "How DiceBear Tags Variants" for the vocabulary the
  DiceBear styles use. The playground has a tag panel per category, where every
  token is an allow/disallow switch, and its count of unique avatars accounts
  for the filter. Style pages list the tags a style provides and mark every
  variant preview with its own. The core option reference moved out of the
  JavaScript page onto a shared "Core options" page that all six library pages
  link to.
- **CLI:** Definition files can now be compressed in place with
  `dicebear ./my-style.json --optimize`. The flag runs the same svgo pass over
  every element tree that the current Figma exporter applies on export.
  Hand-authored definitions and files from older exporter versions shrink, by up
  to 42% (`pixel-art`), while recent exports come back unchanged.
  `--optimize-check` reports without writing and exits non-zero when the file
  would change, which makes it usable as a CI gate. `--optimize-precision` sets
  the float precision for path and transform data (default 3). Color and
  component references, variables, element ids, CSS classes and `<style>`
  contents are verified after the pass, and the CLI refuses to write the file
  when any of them changed.

### Fixed

- **Core (all languages):** The id suffix for `<defs>` entries now hashes the
  style source name together with the seed. It previously hashed only the seed,
  so two avatars of different styles with the same seed produced identical ids
  for shared component names (`body`, `eyes`, `animation`, `clip`, ...) and
  stole each other's `<defs>` when inlined on one page. Rendered ids change for
  every avatar as a result.
- **Core (all languages):** The generator comment now points at
  `https://www.dicebear.com`. It carried the bare `dicebear.com` host since
  10.3.0, which only redirects to the canonical `www` host that the `<metadata>`
  block already used. The byte output of every avatar changes as a result,
  including data URIs and content hashes, so consumers that compare rendered
  SVGs against stored snapshots need to update them.
- **Docs:** In the playground, clicking "None" in a component's variant picker
  while weights were shown stored an empty weights object, which the core
  rejects — the preview then rendered no avatar at all. An empty selection is
  now stored as an empty list, which renders the avatar without that component.
  Styles that ship non-default weights were affected immediately, because their
  pickers open in weights mode.

## [10.3.2] - 2026-07-29

### Fixed

- **Converter:** Raster conversion no longer alters text content. The XML round
  trip that sets the output size trimmed whitespace and converted
  numeric-looking text, so `<text>0123</text>` rendered as `123` and `1e3` as
  `1000` in every raster format, including through the HTTP API. Text nodes and
  CDATA sections now survive the round trip unchanged. Previously the converter
  unwrapped a CDATA section into raw text, which could turn a valid SVG into
  ill-formed XML.
- **Converter:** Raster conversion now accepts SVGs nested deeper than 100
  elements. The XML parser's default nesting cap made `toPng()` and friends
  throw on valid documents that resvg renders fine. The cap is now 1024 levels.
- **Converter:** The converter now reads `mask-type` declarations the way a
  browser does. It strips a trailing `!important` instead of copying it into the
  presentation attribute, where resvg would reject the value and silently fall
  back to `luminance`. It ignores invalid values, and when a `style` attribute
  repeats the declaration, the last valid one wins.

### Changed

- **Converter:** `normalizeMaskType()` now works on the parsed XML tree instead
  of rewriting the markup with regular expressions, and the raster entry points
  apply it in the same parser pass that sets the output size. Input that needs
  no fix comes back byte-identical. So does input the XML parser cannot read,
  where the old version attempted a partial rewrite. When a mask does need
  fixing, the function re-emits the SVG from the parsed tree, which can
  normalize formatting details such as quote style or self-closing tags and
  drops a `<!DOCTYPE>` declaration. The rendered image stays the same.
- **Converter:** The XML serializer moved from the deprecated `XMLBuilder`
  export of `fast-xml-parser` to its successor package `fast-xml-builder`. The
  output is byte-identical. The only visible change for consumers is the new
  package in the dependency tree.

## [10.3.1] - 2026-07-27

### Fixed

- **Converter:** Masks that declare `mask-type: alpha` in a `style` attribute
  now rasterize correctly. resvg reads `mask-type` only as a presentation
  attribute, and without one it falls back to the `luminance` default, which
  turns a mask drawn in black into a mask that hides its subject. Seven styles
  ship such masks: `bottts-neutral`, `disco`, `glyphs`, `lorelei`, `micah`,
  `personas` and `toon-head`. On `lorelei` a bearded avatar lost its mouth in
  the PNG while the SVG rendered fine. The HTTP API converts through this
  package and was affected the same way. The normalization is also exported as
  `normalizeMaskType()` for callers that drive resvg directly.

## [10.3.0] - 2026-06-13

### Added

- **Core:** Every rendered SVG now starts with the generator comment
  `<!-- Generated by DiceBear (https://dicebear.com) -->` as the first child of
  the root `<svg>` element. The comment is byte-identical across the JavaScript,
  PHP, Python, Rust, Go, and Dart libraries. The byte output of every avatar
  changes as a result, including data URIs and content hashes, so consumers that
  compare rendered SVGs against stored snapshots need to update them. SVG
  optimizers that strip comments (e.g. SVGO with default settings) remove it
  again.
- **Dart library:** A new Dart implementation (the
  [`dicebear_core`](https://pub.dev/packages/dicebear_core) package) that
  produces identical output to the JavaScript library when given the same styles
  and options. It validates style definitions and options against the shared
  schemas (via `dicebear_schema`) and pairs with the `dicebear_styles` package.
- **Core (PHP, Python):** Added `Style::fromJson()` (PHP) and
  `Style.from_json()` (Python) to build a style from a raw JSON string without a
  separate `json_decode(..., true)` / `json.loads(...)` call. Malformed JSON
  raises the language's native parse error (`JsonException` /
  `json.JSONDecodeError`); an invalid definition raises the usual
  `StyleValidationError`. Mirrors `Style::from_str` (Rust) and `Style.parse`
  (Dart); the existing array/dict constructor is unchanged.

### Deprecated

- **Core (JS, PHP, Python):** Passing a raw style definition to `Avatar` is
  deprecated; pass a `Style` instead
  (`new Avatar(new Style(definition), options)`), which also lets you reuse one
  parsed style across many avatars. The definition still works for now and
  renders identically, but emits a deprecation warning (a one-time
  `console.warn` in JS, `E_USER_DEPRECATED` in PHP, `DeprecationWarning` in
  Python) and will be removed in v11. The Dart, Rust and Go libraries already
  require a `Style`, so this brings every port to the same `Avatar(style, …)`
  call.

## [10.2.0] - 2026-06-10

### Added

- **Go library:** A new Go implementation (the
  `github.com/dicebear/dicebear-go/v10` module) that produces identical output
  to the JavaScript library when given the same styles and options.

### Fixed

- **Core:** `Color.luminance()` now derives the sRGB linearization from a
  precomputed lookup table (one entry per 8-bit channel value) instead of
  calling `pow` at runtime. `pow` is not required to be correctly rounded and
  produced last-ULP differences between JS engines (V8 vs. others), the C math
  library (PHP, Python, Rust), and Go's pure-Go implementation, so luminance
  values, and in contrived cases contrast-based color ordering, could diverge
  across languages and even across browsers. The table holds the values the
  JavaScript reference produces today, so JavaScript output is unchanged; the
  other libraries move by at most one ULP. The Go library additionally forces
  intermediate rounding in the weighted sum, which the compiler could otherwise
  fuse into FMA instructions on arm64. Rendered SVGs are unaffected.
- **Core (PHP):** `Avatar::toDataUri()` now percent-encodes exactly like
  JavaScript's `encodeURIComponent`. Previously the PHP library used plain
  `rawurlencode`, which additionally escapes `!*'()`, characters that occur in
  every rendered SVG (e.g. `url(#…)` references and `translate(…)` transforms),
  so the data URI diverged byte-wise from the JavaScript, Python, Rust, and Go
  libraries. The decoded SVG was unaffected.
- **Core (JS):** The `initial` style variable now resolves to the full first
  code point of the initials. Previously the JavaScript library emitted a lone
  UTF-16 surrogate (ill-formed XML) when the initials started with a character
  outside the Basic Multilingual Plane (e.g. an emoji). The PHP, Python, Rust,
  and Go libraries already returned the full character; all libraries are now
  byte-identical for such seeds.
- **Core (Rust):** `Avatar.to_json()` now records `size` before `title` in the
  resolved-options snapshot, matching the JavaScript, PHP, and Python libraries.
  The rendered SVG was unaffected; only consumers comparing or hashing the
  serialized options JSON across languages were affected.
- **Core (Python):** `Avatar.to_json()` now serializes whole-number floats in
  the resolved-options snapshot as integers (`1`, not `1.0`), matching the
  JavaScript, Rust, and PHP libraries. Previously snapshot values such as
  `scale`, `rotate`, `translateX`/`translateY`, `borderRadius`, color angles,
  and per-component transforms were emitted as `1.0`/`0.0`, so the serialized
  JSON diverged from the other ports. The rendered SVG was unaffected. The
  values were already numerically equal, so only consumers comparing or hashing
  the serialized options JSON across languages were affected.

## [10.2.0-rc.1] - 2026-06-07

### Added

- **Rust library:** A new Rust implementation (the `dicebear-core` crate) that
  produces identical output to the JavaScript library when given the same styles
  and options.

### Fixed

- **Core:** Initials now discard everything from the first `@` to the end of the
  seed (e.g. an email domain). Previously the strip stopped at the first line
  terminator (at a line feed in PHP and Python, and additionally at a carriage
  return or `U+2028`/`U+2029` in JavaScript), so a seed with a line break after
  the `@` kept the trailing text as a second word, and the libraries could even
  diverge from each other. All language libraries now produce byte-identical
  initials for such seeds.

## [10.1.0] - 2026-06-06

### Changed

- **Schema:** Bumped the bundled `@dicebear/schema` to `1.1.0` across the
  JavaScript, PHP, and Python libraries. It adds an upper bound of `1000000` to
  the canvas and component `width`/`height`, preventing the language ports'
  number-to-string formatting from diverging at extreme values. Official styles
  use ~100, so no real avatar is affected.
- **Styles:** Bumped `@dicebear/styles` to `10.1.0`. Lorelei's mouth is now
  visible through `beard` variants (the overlaying mask was previously rendered
  at `0` opacity), and all style definitions now reference
  `@dicebear/schema@1.1.0`.

## [10.1.0-rc.1] - 2026-06-02

### Added

- **Python library:** A new Python implementation that produces identical output
  to the JavaScript library when given the same styles and options.

## [10.0.2] - 2026-06-02

### Fixed

- **Core:** Numeric values in rendered SVGs are now consistently rounded to at
  most 5 decimal places, so the JavaScript and PHP libraries produce
  byte-identical output for every input. Previously, fractional or very
  small/large values (e.g. a fractional `borderRadius` or `translateX`,
  component transforms, or gradient stop offsets) could be stringified
  differently between languages (scientific notation, differing precision).
  Avatars built from whole-number options are unaffected.
- **Core (PHP):** `Prng::float` now rounds halves toward +Infinity (matching the
  JavaScript reference's `Math.round`) instead of PHP's native `round()`, which
  rounds halves away from zero. The two diverged for negative values landing
  exactly on a `.5` boundary, so a PHP-rendered avatar could differ from the
  JavaScript one by `0.0001` in a rotate/translate transform or color angle for
  certain seeds. Output is now byte-identical across languages.
- **Core (PHP):** Initials are now derived correctly from seeds containing
  multibyte letters such as `ü` or `ô`. The quote-stripping step was missing the
  `/u` (Unicode) flag, so it removed raw UTF-8 bytes and corrupted those
  letters: e.g. `über` and `côté` produced wrong or empty initials instead of
  `ÜB` / `CÔ`. The PHP output now matches the JavaScript reference.
- **Core:** Range options (`scale`, `borderRadius`, `rotate`,
  `translateX`/`translateY`, and per-color angle/fill-stops) given as a
  single-element array `[n]` are now treated as the fixed value `n` (identical
  to the scalar `n`), and an empty array `[]` falls back to the option's
  default. Both forms are permitted by the schema. Previously the behavior
  diverged: the JavaScript library emitted `NaN` (e.g. `scale(NaN)`), while PHP
  dropped `[n]` to the default. All three now agree.

## [10.0.1] - 2026-05-29

### Fixed

- **CLI:** `dicebear --version` and `dicebear --help` no longer fail by trying
  to read a file named `--version`/`--help`. The definition path is now resolved
  via the argument parser, so flags (and the values they consume) before the
  path are handled correctly, e.g. `dicebear --json my-style.json` and
  `dicebear --count 2 my-style.json`.

## [10.0.0] - 2026-05-27

See the
[v10.0.0 release notes](https://github.com/dicebear/dicebear/releases/tag/v10.0.0).

### Added

- **6 new avatar styles:** Disco, Glyphs, Initial Face, Shape Grid, Stripes, and
  Triangles.
- **PHP library:** A new PHP implementation that produces identical output to
  the JavaScript library when given the same styles and options.
- **CLI support for custom styles:** Generate avatars from a JSON style
  definition, e.g. `dicebear ./path/to/style.json --seed test --format svg`.
- **Weighted variants:** Assign weights to component variants to control how
  frequently each appears.
- **Gradient support:** Colors can be defined as gradients, including an angle
  parameter.
- **Integrated validation:** Built-in validation for avatar styles and options.
- **Redesigned playground:** Adjust options, upload custom styles, batch
  download avatars, and view the number of possible combinations.
- **New tools:** WCAG Contrast Picker and Bundle Size Estimator.
- Reorganized and improved documentation, with better style docs and component
  previews.

### Changed

- Each avatar style is now stored as a JSON definition file instead of
  JavaScript code, separating licensing concerns from implementation.
- Styles are now distributed via `@dicebear/styles` as JSON definitions.
- The JavaScript API now uses `Style` and `Avatar` classes together with
  definition imports.
- **BREAKING:** Component options are now suffixed with `Variant` (e.g.
  `eyesVariant` instead of `eyes`).

### Removed

- **BREAKING:** Individual style packages (e.g. `@dicebear/initials`) have been
  removed in favor of `@dicebear/styles`.

[Unreleased]: https://github.com/dicebear/dicebear/compare/v11.2.1...HEAD
[11.2.1]: https://github.com/dicebear/dicebear/compare/v11.2.0...v11.2.1
[11.2.0]: https://github.com/dicebear/dicebear/compare/v11.2.0-rc.1...v11.2.0
[11.2.0-rc.1]:
  https://github.com/dicebear/dicebear/compare/v11.1.0...v11.2.0-rc.1
[11.1.0]: https://github.com/dicebear/dicebear/compare/v11.1.0-rc.2...v11.1.0
[11.1.0-rc.2]:
  https://github.com/dicebear/dicebear/compare/v11.1.0-rc.1...v11.1.0-rc.2
[11.1.0-rc.1]:
  https://github.com/dicebear/dicebear/compare/v11.0.0...v11.1.0-rc.1
[11.0.0]: https://github.com/dicebear/dicebear/compare/v11.0.0-rc.4...v11.0.0
[11.0.0-rc.4]:
  https://github.com/dicebear/dicebear/compare/v11.0.0-rc.3...v11.0.0-rc.4
[11.0.0-rc.3]:
  https://github.com/dicebear/dicebear/compare/v11.0.0-rc.2...v11.0.0-rc.3
[11.0.0-rc.2]:
  https://github.com/dicebear/dicebear/compare/v11.0.0-rc.1...v11.0.0-rc.2
[11.0.0-rc.1]:
  https://github.com/dicebear/dicebear/compare/v10.7.0...v11.0.0-rc.1
[10.7.0]: https://github.com/dicebear/dicebear/compare/v10.7.0-rc.1...v10.7.0
[10.7.0-rc.1]:
  https://github.com/dicebear/dicebear/compare/v10.6.1...v10.7.0-rc.1
[10.6.1]: https://github.com/dicebear/dicebear/compare/v10.6.0...v10.6.1
[10.6.0]: https://github.com/dicebear/dicebear/compare/v10.5.0...v10.6.0
[10.5.0]: https://github.com/dicebear/dicebear/compare/v10.4.0...v10.5.0
[10.4.0]: https://github.com/dicebear/dicebear/compare/v10.4.0-rc.2...v10.4.0
[10.4.0-rc.2]:
  https://github.com/dicebear/dicebear/compare/v10.4.0-rc.1...v10.4.0-rc.2
[10.4.0-rc.1]:
  https://github.com/dicebear/dicebear/compare/v10.3.2...v10.4.0-rc.1
[10.3.2]: https://github.com/dicebear/dicebear/compare/v10.3.1...v10.3.2
[10.3.1]: https://github.com/dicebear/dicebear/compare/v10.3.0...v10.3.1
[10.3.0]: https://github.com/dicebear/dicebear/compare/v10.2.0...v10.3.0
[10.2.0]: https://github.com/dicebear/dicebear/compare/v10.2.0-rc.1...v10.2.0
[10.2.0-rc.1]:
  https://github.com/dicebear/dicebear/compare/v10.1.0...v10.2.0-rc.1
[10.1.0]: https://github.com/dicebear/dicebear/compare/v10.1.0-rc.1...v10.1.0
[10.1.0-rc.1]:
  https://github.com/dicebear/dicebear/compare/v10.0.2...v10.1.0-rc.1
[10.0.2]: https://github.com/dicebear/dicebear/compare/v10.0.1...v10.0.2
[10.0.1]: https://github.com/dicebear/dicebear/compare/v10.0.0...v10.0.1
[10.0.0]: https://github.com/dicebear/dicebear/releases/tag/v10.0.0

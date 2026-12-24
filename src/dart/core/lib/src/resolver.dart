/// Derives every deterministic value for an avatar from the style, the user
/// options, and a seeded PRNG, exposing them as memoized named accessors.
library;

import 'error/circular_color_reference_error.dart';
import 'options.dart';
import 'prng/prng.dart';
import 'range.dart';
import 'style.dart';
import 'style/color.dart';
import 'style/component.dart';
import 'style/component_variant.dart';
import 'utils/color.dart';

/// Bundles the three inputs needed to derive any deterministic value for an
/// avatar — the [Style], the validated user [Options], and a seeded [Prng] —
/// and exposes them as named accessors. Each accessor memoizes its result so
/// that repeated calls cannot drift. The memo also serves as the
/// informational snapshot returned by [resolved] — every value the resolver
/// picks during one resolution lands there, except for the raw seed.
/// The `tags` filter tokens grouped by role, as [Resolver] composes them.
typedef _TagFilter = ({
  List<MapEntry<String, List<String>>> allowGroups,
  Set<String> bares,
  List<({String category, String? value})> disallows,
  Set<String> bareDisallows,
});

class Resolver {
  final Style _style;
  final Options _options;
  final Prng _prng;
  final List<String> _colorResolving = [];
  final List<String> _hideResolving = [];

  // The memo doubles as the resolved-options snapshot: the first write wins,
  // and the map's insertion order is the first-resolution order the JSON
  // envelope emits (Dart maps preserve it natively; Go had to track the order
  // explicitly). Unset values are recorded as null and filtered on exposure.
  final Map<String, Object?> _result = {};

  _TagFilter? _tagFilterCache;

  Resolver(Style style, Options options)
      : _style = style,
        _options = options,
        _prng = Prng(options.seed() ?? '');

  /// Deliberately not memoized — the seed is the only input we keep out of
  /// the [resolved] snapshot, so a serialized avatar never leaks it.
  String seed() => _options.seed() ?? '';

  double? size() => _memo('size', () => _options.size());

  bool idRandomization() =>
      _memo('idRandomization', () => _options.idRandomization() ?? false);

  /// The global animation switch. Deliberately without PRNG involvement:
  /// whether an avatar animates must not depend on the seed.
  bool animation() => _memo('animation', () => _options.animation() ?? false);

  /// Whether one timeline plays. A named timeline follows its
  /// `${name}Animation` switch when the user set one, recorded under that
  /// key, and the global `animation` switch otherwise. Unnamed timelines
  /// always follow the global switch.
  bool animationPlays(String? name) {
    final value = name == null ? null : _options.animationFor(name);

    if (name == null || value == null) {
      return animation();
    }

    return _memo('${name}Animation', () => value);
  }

  double animationSpeed() =>
      _memoFloat('animationSpeed', _options.animationSpeed(), 1);

  /// Returns the speed factor of one timeline. A named timeline plays at its
  /// `${name}AnimationSpeed` option when the user set one, drawn under that
  /// key, and at the global factor otherwise. Unnamed timelines always follow
  /// the global factor. The per-name value is memoized only when asked for,
  /// so a name the style does not carry leaves nothing in the [resolved]
  /// snapshot.
  double animationSpeedFor(String? name) {
    final range = name == null ? null : _options.animationSpeedFor(name);

    if (name == null || range == null) {
      return animationSpeed();
    }

    return _memoFloat('${name}AnimationSpeed', range, 1);
  }

  double animationDelay() =>
      _memoFloat('animationDelay', _options.animationDelay(), 0);

  /// Returns the start offset of one timeline in seconds. A named timeline
  /// uses its `${name}AnimationDelay` option when the user set one, drawn
  /// under that key, and the global offset otherwise. Unnamed timelines
  /// always follow the global offset.
  double animationDelayFor(String? name) {
    final range = name == null ? null : _options.animationDelayFor(name);

    if (name == null || range == null) {
      return animationDelay();
    }

    return _memoFloat('${name}AnimationDelay', range, 0);
  }

  /// Whether the animation CSS sits inside a `prefers-reduced-motion` media
  /// query. On by default. Renderers that ignore media queries need it off,
  /// and the app then decides about `animation` from the system setting.
  bool animationRespectReducedMotion() {
    final value = _options.animationRespectReducedMotion() ?? true;

    return _memo('animationRespectReducedMotion', () => value);
  }

  String? title() => _memo('title', () => _options.title());

  String flip() =>
      _memo('flip', () => _prng.pick('flip', _options.flip()) ?? 'none');

  String fontFamily() => _memo(
        'fontFamily',
        () => _prng.pick('fontFamily', _options.fontFamily()) ?? 'system-ui',
      );

  double fontWeight() => _memo(
        'fontWeight',
        () => _prng.pick('fontWeight', _options.fontWeight()) ?? 400.0,
      );

  double scale() => _memoFloat('scale', _options.scale(), 1);

  double borderRadius() =>
      _memoFloat('borderRadius', _options.borderRadius(), 0);

  double rotate() => _memoFloat('rotate', _options.rotate(), 0);

  double translateX() => _memoFloat('translateX', _options.translateX(), 0);

  double translateY() => _memoFloat('translateY', _options.translateY(), 0);

  /// Selects a variant for the given component, or `null` when the component
  /// is unknown, hidden by another component's variant (see [_isHidden]) or
  /// rolled invisible. The pool the PRNG draws from is built
  /// from the per-component `${name}Variant` option and the global `tags`
  /// filter (see [_variantWeights]). Only variants that exist in the style
  /// definition are considered.
  ///
  /// User option lookup uses the component's source name (so a single option
  /// propagates to every alias), while the PRNG keys use the element's own
  /// name — each alias rolls its own visibility and variant.
  String? variant(String name) {
    return _memo('${name}Variant', () {
      final component = _style.components[name];

      if (component == null ||
          _isHidden(name) ||
          !_isVisible(name, component)) {
        return null;
      }

      return _prng.weightedPick(
        '${name}Variant',
        _variantWeights(component),
      );
    });
  }

  /// Builds the name → weight map the PRNG draws a variant from. The
  /// per-component `${name}Variant` option is more specific than the global
  /// `tags` filter, so it takes precedence: when set, it fully governs the
  /// component's pool (its named variants, weighted by the option) and the
  /// tags filter is ignored for that component. The tags filter applies only
  /// where the user gave no explicit `${name}Variant` (see
  /// [_tagFilteredNames]), and falls back to every variant when neither is
  /// set.
  ///
  /// Names the style does not define are dropped, and an empty `${name}Variant`
  /// (or an empty tag result) yields no variant.
  Map<String, double> _variantWeights(Component component) {
    final variants = component.variants();
    final named = _options.componentVariant(component.sourceName);
    final weights = <String, double>{};

    final Iterable<String> names;

    if (named != null) {
      names = named.keys;
    } else if (_options.tags().isNotEmpty) {
      names = _tagFilteredNames(variants);
    } else {
      names = variants.keys;
    }

    for (final name in names) {
      final variant = variants[name];

      if (variant != null) {
        weights[name] = named != null ? named[name]! : variant.weight();
      }
    }

    return weights;
  }

  /// Classifies the parsed [Options.tags] tokens into the allow groups, bare
  /// requirements and disallows the filter is composed from. The result depends
  /// only on the options, never on a component, so it is computed once per
  /// avatar rather than rebuilt for each of a style's components.
  /// `bareDisallows` is the subset of `disallows` carrying no value, kept as a
  /// lookup set for the per-component narrowing.
  _TagFilter _tagFilter() {
    final cached = _tagFilterCache;

    if (cached != null) {
      return cached;
    }

    final allows = <String, List<String>>{};
    final bares = <String>{};
    final disallows = <({String category, String? value})>[];
    final bareDisallows = <String>{};

    for (final token in _options.tags()) {
      if (token.negated) {
        disallows.add((category: token.category, value: token.value));

        if (token.value == null) {
          bareDisallows.add(token.category);
        }
      } else if (token.value != null) {
        allows.putIfAbsent(token.category, () => []).add(token.value!);
      } else {
        bares.add(token.category);
      }
    }

    // Materialize the allow groups once, not on every variant.
    return _tagFilterCache = (
      allowGroups: allows.entries.toList(),
      bares: bares,
      disallows: disallows,
      bareDisallows: bareDisallows,
    );
  }

  /// Narrows a component's variants to the names satisfying the global `tags`
  /// filter, applying the parsed [Options.tags] tokens in one pass over the
  /// pool:
  ///
  /// - A positive `cat:value` token is an axis-scoped allow. Within each
  ///   category some allow mentions, a variant is kept only if it carries no
  ///   tag in that category (untouched) or matches one of the allowed values
  ///   (OR within the category). Distinct allowed categories combine with
  ///   AND, and a category no allow mentions is left unconstrained.
  /// - A bare positive `cat` token requires the category: it drops variants
  ///   that carry no tag in `cat`. It only binds where the category is in
  ///   use — a component with no `cat` tag on any variant is left untouched,
  ///   so `animation` turns on a style's opt-in animation without erasing
  ///   the components that know nothing about it.
  /// - A negative `!cat`/`!cat:value` token disallows, dropping every variant
  ///   carrying any tag in `cat` (bare) or the exact `cat:value` tag. Disallows
  ///   are checked alongside allows but always win.
  ///
  /// Returns the surviving variant names in definition order.
  List<String> _tagFilteredNames(Map<String, ComponentVariant> variants) {
    final (:allowGroups, :bares, :disallows, :bareDisallows) = _tagFilter();

    // A bare token only binds where its category is in use, so this narrowing
    // — unlike the classification — is genuinely per-component.
    final required = bares
        .where(
          (category) =>
              !bareDisallows.contains(category) &&
              variants.values.any((variant) => variant.hasTag(category)),
        )
        .toList();

    final names = <String>[];

    for (final entry in variants.entries) {
      final variant = entry.value;

      final allowed = allowGroups.every(
            (group) =>
                !variant.hasTag(group.key) ||
                group.value.any((value) => variant.hasTag(group.key, value)),
          ) &&
          required.every((category) => variant.hasTag(category));
      final disallowed = disallows.any(
        (token) => variant.hasTag(token.category, token.value),
      );

      if (allowed && !disallowed) {
        names.add(entry.key);
      }
    }

    return names;
  }

  /// Resolves a named color to its final stop list.
  ///
  /// The memo is also a DoS guard: a color already resolved this pass is
  /// returned from the snapshot instead of being recomputed. Without it, a
  /// graph where each color references the next via both `contrastTo` and
  /// `notEqualTo` re-resolves exponentially (a schema-valid hang).
  List<String> color(String name) =>
      _memo('${name}Color', () => _resolveColor(name));

  String colorFill(String name) => _memo('${name}ColorFill', () {
        final fills = _options.colorFill(name);
        final source = _derivedFrom(name);

        if (fills.isEmpty && source != null) {
          return colorFill(source);
        }

        return _prng.pick('${name}ColorFill', fills) ?? 'solid';
      });

  /// Memoized like every float option, but only ever called while a gradient
  /// def is built — `${name}ColorAngle` therefore appears in the snapshot
  /// only for colors that actually rendered as a gradient.
  double colorAngle(String name) {
    final range = _options.colorAngle(name);
    final source = _derivedFrom(name);

    if (range == null && source != null) {
      return _memo('${name}ColorAngle', () => colorAngle(source));
    }

    return _memoFloat('${name}ColorAngle', range, 0);
  }

  /// Deliberately not memoized: unlike [colorFill] this is no PRNG pick, so
  /// it stays out of the [resolved] snapshot.
  String colorOrder(String name) {
    final order = _options.colorOrder(name);
    final source = _derivedFrom(name);

    if (order == null && source != null) {
      return colorOrder(source);
    }

    return order ?? colorOrderRandom;
  }

  /// Picks the rotate/translateX/translateY/scale values for a single
  /// component. Memoized per `name`, so the four values land in [resolved] as
  /// `${name}Rotate` / `${name}TranslateX` / `${name}TranslateY` /
  /// `${name}Scale` for downstream introspection — recorded in exactly that
  /// order, which the snapshot key order depends on.
  ({double rotate, double translateX, double translateY, double scale})
      componentTransform(String name) {
    final component = _style.components[name];

    // Record fields evaluate in source order: Rotate, TranslateX,
    // TranslateY, Scale — the same order the JS port memoizes them in.
    return (
      rotate: _memoFloat('${name}Rotate', component?.rotate(), 0),
      translateX:
          _memoFloat('${name}TranslateX', component?.translate().x(), 0),
      translateY:
          _memoFloat('${name}TranslateY', component?.translate().y(), 0),
      scale: _memoFloat('${name}Scale', component?.scale(), 1),
    );
  }

  /// Returns an informational snapshot of every value the resolver picked.
  /// Includes top-level options (scale/rotate/translate/…), per-component
  /// variants/colors, and per-component transform picks. The raw seed is
  /// deliberately excluded; unset values are recorded as `null` and filtered
  /// out on exposure (Avatar drops them, like `JSON.stringify` drops
  /// `undefined` properties in JS).
  ///
  /// The returned map aliases the internal cache; callers that need isolation
  /// (e.g. `Avatar.toJson`) clone it themselves.
  Map<String, Object?> resolved() => _result;

  /// Returns the visibility probability (0–100) for the given component.
  /// Aliases read the source component's user-set probability so a single
  /// `<source>Probability` option propagates to every alias of the source.
  double _probability(Component component) =>
      _options.componentProbability(component.sourceName) ??
      component.probability();

  /// Whether a variant picked for another component hides this one. It wins
  /// over the `${name}Probability` and `${name}Variant` options. The PRNG
  /// draws by key, so resolving the hiding component early changes none of
  /// its picks, and a hidden component draws nothing.
  ///
  /// The validator rules out chains, so for a valid style this looks one step
  /// ahead. A style built without validation may carry a cycle: a component
  /// met again on the way counts as not hidden, so the cycle ends instead of
  /// recursing. The [variant] memo keeps the first pick, so a component the
  /// guard resolved early is not drawn a second time.
  bool _isHidden(String name) {
    if (_hideResolving.contains(name)) {
      return false;
    }

    _hideResolving.add(name);

    try {
      for (final hider in _style.hidersOf(name)) {
        final variant = this.variant(hider.component);

        if (variant != null && hider.variants.contains(variant)) {
          return true;
        }
      }

      return false;
    } finally {
      _hideResolving.removeLast();
    }
  }

  // `${name}Probability` is a PRNG key but never a memo key — visibility
  // rolls are not part of the resolved snapshot in any port.
  bool _isVisible(String name, Component component) =>
      _prng.boolean('${name}Probability', _probability(component));

  /// Resolves a named color to its final stop list, applying contrast sorting
  /// and the `notEqualTo` and `minContrast` filters from the style definition.
  /// Detects circular references between colors and throws
  /// [CircularColorReferenceError].
  ///
  /// A user-set `${name}ColorOrder: 'fixed'` pins the candidates to their
  /// given order, whether they come from the option or from the style's
  /// palette: the shuffle and the contrast sort are skipped (the
  /// `notEqualTo` and `minContrast` filters still apply), and the gradient stop
  /// count defaults to the number of candidates instead of 2.
  ///
  /// A derived color takes whatever the user did not set for it from its
  /// source: the colors, which are calculated then, but also the fill, the
  /// number of stops, the angle and the order. Colors of its own turn it into
  /// an ordinary color without constraints.
  List<String> _resolveColor(String name) {
    final userColors = _options.color(name);
    final styleColor = _style.colors[name];
    final source = userColors ?? styleColor?.values() ?? const <String>[];

    var candidates = [for (final c in source) Color.toHex(c)];
    final fixed = colorOrder(name) == colorOrderFixed;

    // colorFill is memoized inside this computation, so it lands in the
    // snapshot before `${name}Color` — the memo writes after compute returns.
    final fill = colorFill(name);
    final stops = fill == 'solid'
        ? 1
        : _colorFillStops(name, fixed ? candidates.length : 2);

    if (styleColor == null) {
      return _takeN(_order(name, candidates, fixed), stops);
    }

    // Detect circular references (e.g. a.contrastTo = b, b.contrastTo = a).
    if (_colorResolving.contains(name)) {
      throw CircularColorReferenceError([..._colorResolving, name]);
    }

    _colorResolving.add(name);
    final contrastTo = _contrastTo(styleColor);
    final notEqualTo = styleColor.notEqualTo();
    final derivedFrom = styleColor.derivedFrom();

    try {
      if (derivedFrom != null && userColors == null) {
        return _deriveColors(name, styleColor, derivedFrom);
      }

      if (contrastTo != null && !fixed) {
        final refColors = color(contrastTo);

        if (refColors.isNotEmpty) {
          candidates = Color.sortByContrast(candidates, refColors[0]);
        }
      }

      if (notEqualTo.isNotEmpty) {
        final excluded = <String>[];

        for (final ref in notEqualTo) {
          excluded.addAll(color(ref));
        }

        candidates = Color.filterNotEqualTo(candidates, excluded);
      }

      // Skip the shuffle when sorted by contrast, to preserve that ordering.
      final ordered =
          contrastTo != null ? candidates : _order(name, candidates, fixed);

      // Filtered after the shuffle, so that a color only changes where it
      // broke the rule: a shorter list would be shuffled differently.
      final references = _minContrastReferences(styleColor.minContrast());

      return _takeN(Color.filterMinContrast(ordered, references), stops);
    } finally {
      _colorResolving.removeLast();
    }
  }

  /// Returns the source of a derived color, `null` for any other color.
  String? _derivedFrom(String name) => _style.colors[name]?.derivedFrom();

  /// Calculates the stops of a derived color, one for every stop of its source
  /// and in the same order. Draws nothing from the PRNG for the colors, so a
  /// derived color never changes another pick. A fill or a stop count set for
  /// the derived color itself can only take stops away.
  List<String> _deriveColors(
    String name,
    ColorDefinition styleColor,
    String derivedFrom,
  ) {
    final source = color(derivedFrom);
    final toward = styleColor.toward();
    // Without a color to move to, `derive` falls back to white.
    final target = toward == null ? null : color(toward).firstOrNull;
    final colors = [
      for (final stop in source)
        Color.derive(
          stop,
          styleColor.lightness(),
          styleColor.chroma(),
          target,
        ),
    ];

    if (colorFill(name) == 'solid') {
      return _takeN(colors, 1);
    }

    final range = _options.colorFillStops(name);

    return range == null
        ? colors
        : _takeN(colors, _prng.integer('${name}ColorFillStops', range));
  }

  /// Resolves the colors a `minContrast` object refers to and pairs every stop
  /// with the minimum of its group. The names are resolved in sorted order, so
  /// the order of the keys never decides which circular reference is reported.
  List<({String color, num ratio})> _minContrastReferences(
    Map<String, num> minContrast,
  ) {
    final names = minContrast.keys.toList()..sort();

    return [
      for (final name in names)
        for (final stop in color(name))
          (color: stop, ratio: minContrast[name]!),
    ];
  }

  /// Applies `${name}ColorOrder` to the candidate list. `random` shuffles via
  /// the PRNG, `fixed` keeps the candidates as given, duplicates included.
  List<String> _order(String name, List<String> candidates, bool fixed) =>
      fixed ? candidates : _prng.shuffle('${name}Color', candidates);

  // The JS port's truthy check: an empty `contrastTo` counts as unset.
  static String? _contrastTo(ColorDefinition styleColor) {
    final value = styleColor.contrastTo();

    return value == null || value.isEmpty ? null : value;
  }

  /// Draws the gradient stop count, defaulting to [fallback]. Not memoized:
  /// the `${name}ColorFillStops` PRNG key never appears in the snapshot.
  int _colorFillStops(String name, int fallback) {
    final range = _options.colorFillStops(name);
    final source = _derivedFrom(name);

    if (range == null && source != null) {
      return _colorFillStops(source, fallback);
    }

    return range != null
        ? _prng.integer('${name}ColorFillStops', range)
        : fallback;
  }

  double _memoFloat(String key, Range? range, double fallback) =>
      _memo(key, () => range != null ? _prng.float(key, range) : fallback);

  T _memo<T>(String key, T Function() compute) {
    if (_result.containsKey(key)) {
      return _result[key] as T;
    }

    final value = compute();

    _result[key] = value;

    return value;
  }

  /// Returns a copy of the first [n] elements of [list] (or all of them when
  /// [n] is larger), mirroring the JS `slice(0, stops)`. Negative counts are
  /// clamped to 0, like the Go and Rust ports — the schema forbids them.
  static List<String> _takeN(List<String> list, int n) {
    if (n > list.length) {
      n = list.length;
    }

    if (n < 0) {
      n = 0;
    }

    return list.sublist(0, n);
  }
}

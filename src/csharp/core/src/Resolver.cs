using System;
using System.Collections.Generic;
using System.Linq;

namespace DiceBear.Internal
{
    /// <summary>
    /// Bundles the three inputs needed to derive any deterministic value for an
    /// avatar — the <see cref="Style"/>, the validated user
    /// <see cref="Options"/>, and a seeded <see cref="Prng"/> — and exposes
    /// them as named accessors.
    /// </summary>
    /// <remarks>
    /// Each accessor memoizes its result so that repeated calls cannot drift.
    /// The memo also serves as the informational snapshot returned by
    /// <see cref="Resolved"/>: every value the resolver picks during one
    /// resolution lands there, except for the raw seed.
    /// </remarks>
    internal sealed class Resolver
    {
        internal const string ColorOrderRandom = "random";
        internal const string ColorOrderFixed = "fixed";

        private readonly Style _style;
        private readonly Options _options;
        private readonly Prng _prng;
        private readonly List<string> _colorResolving = new List<string>();
        private readonly List<string> _hideResolving = new List<string>();
        private readonly OrderedMap<object?> _result = new OrderedMap<object?>();

        private TagFilter? _tagFilterCache;

        internal Resolver(Style style, Options options)
        {
            _style = style;
            _options = options;
            _prng = new Prng(Seed());
        }

        /// <summary>
        /// The avatar's seed. Deliberately not memoized — it is the only input
        /// kept out of the <see cref="Resolved"/> snapshot, so a serialized
        /// avatar never leaks it.
        /// </summary>
        internal string Seed() => _options.Seed() ?? string.Empty;

        internal double? Size() => Memo("size", this, static self => self._options.Size());

        internal bool IdRandomization() =>
            Memo("idRandomization", this, static self => self._options.IdRandomization() ?? false);

        /// <summary>
        /// The global animation switch. Deliberately without PRNG
        /// involvement: whether an avatar animates must not depend on the
        /// seed.
        /// </summary>
        internal bool Animation() => Memo("animation", this, static self => self._options.Animation() ?? false);

        /// <summary>
        /// Whether one timeline plays. A named timeline follows its
        /// <c>{name}Animation</c> switch when the user set one, recorded under
        /// that key, and the global <c>animation</c> switch otherwise. Unnamed
        /// timelines always follow the global switch.
        /// </summary>
        internal bool AnimationPlays(string? name)
        {
            var value = name is null ? null : _options.AnimationFor(name);

            if (name is null || !value.HasValue)
            {
                return Animation();
            }

            return Memo(name + "Animation", value.Value, static flag => flag);
        }

        internal double AnimationSpeed() => MemoFloat("animationSpeed", _options.AnimationSpeed(), 1.0);

        /// <summary>
        /// Returns the speed factor of one timeline. A named timeline plays at
        /// its <c>{name}AnimationSpeed</c> option when the user set one, drawn
        /// under that key, and at the global factor otherwise. Unnamed
        /// timelines always follow the global factor.
        /// </summary>
        /// <remarks>
        /// The option is drawn only when asked for. The class namespace hash
        /// asks for every name the style carries once any animation plays, so
        /// a name the style does not carry or a static render leaves nothing
        /// in the <see cref="Resolved"/> snapshot.
        /// </remarks>
        internal double AnimationSpeedFor(string? name)
        {
            var range = name is null ? null : _options.AnimationSpeedFor(name);

            if (name is null || !range.HasValue)
            {
                return AnimationSpeed();
            }

            return MemoFloat(name + "AnimationSpeed", range, 1.0);
        }

        internal double AnimationDelay() => MemoFloat("animationDelay", _options.AnimationDelay(), 0.0);

        /// <summary>
        /// Returns the start offset of one timeline in seconds. A named
        /// timeline uses its <c>{name}AnimationDelay</c> option when the user
        /// set one, drawn under that key, and the global offset otherwise.
        /// Unnamed timelines always follow the global offset.
        /// </summary>
        /// <remarks>
        /// The option is drawn only when asked for, the same way
        /// <see cref="AnimationSpeedFor"/> handles the factor.
        /// </remarks>
        internal double AnimationDelayFor(string? name)
        {
            var range = name is null ? null : _options.AnimationDelayFor(name);

            if (name is null || !range.HasValue)
            {
                return AnimationDelay();
            }

            return MemoFloat(name + "AnimationDelay", range, 0.0);
        }

        /// <summary>
        /// Whether the animation CSS sits inside a <c>prefers-reduced-motion</c>
        /// media query. On by default. Renderers that ignore media queries
        /// need it off, and the app then decides about <c>animation</c> from
        /// the system setting.
        /// </summary>
        internal bool AnimationRespectReducedMotion() =>
            Memo("animationRespectReducedMotion", this, static self => self._options.AnimationRespectReducedMotion() ?? true);

        internal string? Title() => Memo("title", this, static self => self._options.Title());

        internal string Flip() =>
            Memo("flip", this, static self => self._prng.Pick("flip", self._options.Flip()) ?? "none");

        internal string FontFamily() =>
            Memo(
                "fontFamily",
                this,
                static self => self._prng.Pick("fontFamily", self._options.FontFamily()) ?? "system-ui");

        internal double FontWeight() =>
            Memo(
                "fontWeight",
                this,
                static self => self._prng.Pick("fontWeight", self._options.FontWeight()) ?? 400.0);

        internal double Scale() => MemoFloat("scale", _options.Scale(), 1.0);

        internal double BorderRadius() => MemoFloat("borderRadius", _options.BorderRadius(), 0.0);

        internal double Rotate() => MemoFloat("rotate", _options.Rotate(), 0.0);

        internal double TranslateX() => MemoFloat("translateX", _options.TranslateX(), 0.0);

        internal double TranslateY() => MemoFloat("translateY", _options.TranslateY(), 0.0);

        /// <summary>
        /// Selects a variant for the given component.
        /// </summary>
        /// <remarks>
        /// The pool the PRNG draws from is built from the per-component
        /// <c>{name}Variant</c> option and the global <c>tags</c> filter (see
        /// <see cref="VariantWeights"/>). Only variants that exist in the style
        /// definition are considered.
        /// </remarks>
        internal string? Variant(string name) =>
            Memo(name + "Variant", (self: this, name), static state => state.self.ResolveVariant(state.name));

        internal IReadOnlyList<string> Color(string name) =>
            Memo(name + "Color", (self: this, name), static state => state.self.ResolveColor(state.name));

        internal string ColorFill(string name) =>
            Memo(name + "ColorFill", (self: this, name), static state => state.self.ResolveColorFill(state.name));

        internal double ColorAngle(string name)
        {
            var range = _options.ColorAngle(name);
            var source = DerivedFrom(name);

            return !range.HasValue && source is not null
                ? MemoFloat(name + "ColorAngle", null, ColorAngle(source))
                : MemoFloat(name + "ColorAngle", range, 0.0);
        }

        /// <summary>
        /// Deliberately not memoized: unlike <see cref="ColorFill"/> this is no
        /// PRNG pick, so it stays out of the <see cref="Resolved"/> snapshot.
        /// </summary>
        internal string ColorOrder(string name)
        {
            var order = _options.ColorOrder(name);
            var source = DerivedFrom(name);

            return order is null && source is not null
                ? ColorOrder(source)
                : order ?? ColorOrderRandom;
        }

        /// <summary>
        /// Picks the rotate, translateX, translateY and scale values for a
        /// single component.
        /// </summary>
        /// <remarks>
        /// Memoized per name, so the four values land in
        /// <see cref="Resolved"/> as <c>{name}Rotate</c>,
        /// <c>{name}TranslateX</c>, <c>{name}TranslateY</c> and
        /// <c>{name}Scale</c> for downstream introspection.
        /// </remarks>
        internal ComponentTransform Transform(string name)
        {
            _style.Components().TryGetValue(name, out var component);

            return new ComponentTransform(
                rotate: MemoFloat(name + "Rotate", component?.Rotate(), 0.0),
                translateX: MemoFloat(name + "TranslateX", component?.Translate().X(), 0.0),
                translateY: MemoFloat(name + "TranslateY", component?.Translate().Y(), 0.0),
                scale: MemoFloat(name + "Scale", component?.Scale(), 1.0));
        }

        /// <summary>
        /// Returns an informational snapshot of every value the resolver
        /// picked, in resolution order.
        /// </summary>
        /// <remarks>
        /// <para>
        /// Includes the top-level options (scale, rotate, translate, …), the
        /// per-component variants and colors, and the per-component transform
        /// picks. The raw seed is deliberately excluded, and an option the user
        /// left unset is stored as <see langword="null"/>, which the JSON
        /// envelope drops the way <c>JSON.stringify</c> drops an
        /// <c>undefined</c>.
        /// </para>
        /// <para>
        /// The snapshot is not a round-trippable options object: extra keys
        /// like <c>{name}Rotate</c> are not render options, and feeding the
        /// snapshot back into a new avatar is not supported. Callers that need
        /// to reproduce an avatar should pass the original seed and
        /// user-supplied options.
        /// </para>
        /// </remarks>
        internal OrderedMap<object?> Resolved() => _result;

        /// <summary>
        /// Returns the visibility probability (0–100) for the given component.
        /// Aliases read the source component's user-set probability, so a
        /// single <c>{source}Probability</c> option propagates to every alias
        /// of the source.
        /// </summary>
        private double Probability(Component component) =>
            _options.ComponentProbability(component.SourceName()) ?? component.Probability();

        /// <summary>
        /// Whether a variant picked for another component hides this one. It
        /// wins over the <c>{name}Probability</c> and <c>{name}Variant</c>
        /// options. The PRNG draws by key, so resolving the hiding component
        /// early changes none of its picks, and a hidden component draws
        /// nothing.
        /// </summary>
        /// <remarks>
        /// The validator rules out chains, so for a valid style this looks one
        /// step ahead. An unvalidated style may carry a cycle: a component met
        /// again on the way counts as not hidden, so the cycle ends instead of
        /// recursing.
        /// </remarks>
        private bool IsHidden(string name)
        {
            if (_hideResolving.Contains(name))
            {
                return false;
            }

            _hideResolving.Add(name);

            try
            {
                foreach (var hider in _style.HidersOf(name))
                {
                    var variant = Variant(hider.Component);

                    if (variant is not null && hider.HidesWith(variant))
                    {
                        return true;
                    }
                }

                return false;
            }
            finally
            {
                _hideResolving.RemoveAt(_hideResolving.Count - 1);
            }
        }

        private bool IsVisible(string name, Component component) =>
            _prng.Bool(name + "Probability", Probability(component));

        /// <summary>
        /// The body behind <see cref="Variant"/>, run once per component name.
        /// </summary>
        private string? ResolveVariant(string name)
        {
            if (!_style.Components().TryGetValue(name, out var component)
                || IsHidden(name)
                || !IsVisible(name, component))
            {
                return null;
            }

            return _prng.WeightedPick(name + "Variant", VariantWeights(component));
        }

        /// <summary>
        /// Builds the name to weight map the PRNG draws a variant from.
        /// </summary>
        /// <remarks>
        /// The per-component <c>{name}Variant</c> option is more specific than
        /// the global <c>tags</c> filter, so it takes precedence: when set, it
        /// fully governs the component's pool (its named variants, weighted by
        /// the option) and the tags filter is ignored for that component. The
        /// tags filter applies only where the user gave no explicit
        /// <c>{name}Variant</c> (see <see cref="TagFilteredNames"/>), and falls
        /// back to every variant when neither is set. Names the style does not
        /// define are dropped, and an empty <c>{name}Variant</c> (or an empty
        /// tag result) yields no variant.
        /// </remarks>
        private OrderedMap<double> VariantWeights(Component component)
        {
            var variants = component.Variants();
            var named = _options.ComponentVariant(component.SourceName());
            var weights = new OrderedMap<double>();

            IReadOnlyList<string> names;

            if (named is not null)
            {
                names = named.Keys;
            }
            else if (_options.Tags().Count > 0)
            {
                names = TagFilteredNames(variants);
            }
            else
            {
                names = variants.Keys;
            }

            foreach (var name in names)
            {
                if (!variants.TryGetValue(name, out var variant))
                {
                    continue;
                }

                if (named is not null)
                {
                    named.TryGetValue(name, out var weight);
                    weights.Set(name, weight);
                }
                else
                {
                    weights.Set(name, variant.Weight());
                }
            }

            return weights;
        }

        /// <summary>
        /// Classifies the parsed <see cref="Options.Tags"/> tokens into the
        /// allow groups, bare requirements and disallows the filter is composed
        /// from. The result depends only on the options, never on a component,
        /// so it is computed once per avatar rather than rebuilt for each of a
        /// style's components.
        /// </summary>
        private TagFilter BuildTagFilter()
        {
            if (_tagFilterCache is not null)
            {
                return _tagFilterCache;
            }

            var allows = new OrderedMap<List<string>>();
            var bares = new List<string>();
            var disallows = new List<TagFilterToken>();
            var bareDisallows = new HashSet<string>(StringComparer.Ordinal);

            foreach (var token in _options.Tags())
            {
                if (token.Negated)
                {
                    disallows.Add(token);

                    if (token.Value is null)
                    {
                        bareDisallows.Add(token.Category);
                    }
                }
                else if (token.Value is not null)
                {
                    if (!allows.TryGetValue(token.Category, out var values))
                    {
                        values = new List<string>();
                        allows.Set(token.Category, values);
                    }

                    values.Add(token.Value);
                }
                else if (!bares.Contains(token.Category))
                {
                    bares.Add(token.Category);
                }
            }

            return _tagFilterCache = new TagFilter(allows, bares, disallows, bareDisallows);
        }

        /// <summary>
        /// Narrows a component's variants to the names satisfying the global
        /// <c>tags</c> filter, applying the parsed
        /// <see cref="Options.Tags"/> tokens in one pass over the pool.
        /// </summary>
        /// <remarks>
        /// <para>
        /// A positive <c>cat:value</c> token is an axis-scoped allow. Within
        /// each category some allow mentions, a variant is kept only if it
        /// carries no tag in that category (untouched) or matches one of the
        /// allowed values (OR within the category). Distinct allowed categories
        /// combine with AND, and a category no allow mentions is left
        /// unconstrained.
        /// </para>
        /// <para>
        /// A bare positive <c>cat</c> token requires the category: it drops
        /// variants that carry no tag in <c>cat</c>. It only binds where the
        /// category is in use — a component with no <c>cat</c> tag on any
        /// variant is left untouched, so <c>animation</c> turns on a style's
        /// opt-in animation without erasing the components that know nothing
        /// about it.
        /// </para>
        /// <para>
        /// A negative <c>!cat</c> or <c>!cat:value</c> token disallows,
        /// dropping every variant carrying any tag in <c>cat</c> (bare) or the
        /// exact <c>cat:value</c> tag. Disallows are checked alongside allows
        /// but always win.
        /// </para>
        /// <para>
        /// Returns the surviving variant names in definition order.
        /// </para>
        /// </remarks>
        private IReadOnlyList<string> TagFilteredNames(OrderedMap<ComponentVariant> variants)
        {
            var filter = BuildTagFilter();

            // A bare token only binds where its category is in use, so this
            // narrowing — unlike the classification above — is genuinely
            // per-component.
            var required = new List<string>();

            foreach (var category in filter.Bares)
            {
                if (filter.BareDisallows.Contains(category))
                {
                    continue;
                }

                foreach (var variant in variants.Values)
                {
                    if (variant.HasTag(category))
                    {
                        required.Add(category);
                        break;
                    }
                }
            }

            var names = new List<string>();

            foreach (var entry in variants)
            {
                var variant = entry.Value;
                var allowed =
                    filter.AllowGroups.All(group =>
                        !variant.HasTag(group.Key)
                        || group.Value.Any(value => variant.HasTag(group.Key, value)))
                    && required.All(category => variant.HasTag(category));
                var disallowed = filter.Disallows.Any(token => variant.HasTag(token.Category, token.Value));

                if (allowed && !disallowed)
                {
                    names.Add(entry.Key);
                }
            }

            return names;
        }

        /// <summary>
        /// Resolves a named color to its final stop list, applying contrast
        /// sorting and the <c>notEqualTo</c> and <c>minContrast</c> filters
        /// from the style definition. Detects circular references between colors and throws
        /// <see cref="CircularColorReferenceException"/>.
        /// </summary>
        /// <remarks>
        /// <para>
        /// A user-set <c>{name}ColorOrder: "fixed"</c> pins the candidates to
        /// their given order, whether they come from the option or from the
        /// style's palette: the shuffle and the contrast sort are skipped
        /// (the <c>notEqualTo</c> and <c>minContrast</c> filters still apply),
        /// and the gradient stop count defaults to the number of candidates
        /// instead of 2.
        /// </para>
        /// <para>
        /// A derived color takes whatever the user did not set for it from its
        /// source: the colors, which are calculated then, but also the fill, the
        /// number of stops, the angle and the order. Colors of its own turn it
        /// into an ordinary color without constraints.
        /// </para>
        /// </remarks>
        private IReadOnlyList<string> ResolveColor(string name)
        {
            var userColors = _options.ColorNames(name);
            var hasStyleColor = _style.Colors().TryGetValue(name, out var styleColor);
            var source = userColors ?? (hasStyleColor ? styleColor.Values() : Array.Empty<string>());

            var candidates = source.Select(DiceBear.Internal.Color.ToHex).ToList();
            var isFixed = ColorOrder(name) == ColorOrderFixed;
            var fill = ColorFill(name);
            var stops = fill == "solid"
                ? 1
                : ColorFillStops(name, isFixed ? candidates.Count : 2);

            if (!hasStyleColor)
            {
                return Take(Order(name, candidates, isFixed), stops);
            }

            // Detect circular references (e.g. a.contrastTo = b, b.contrastTo = a)
            if (_colorResolving.Contains(name))
            {
                var chain = new List<string>(_colorResolving) { name };

                throw new CircularColorReferenceException(chain);
            }

            _colorResolving.Add(name);

            var contrastTo = styleColor.ContrastTo();
            var notEqualTo = styleColor.NotEqualTo();
            var derivedFrom = styleColor.DerivedFrom();

            try
            {
                if (derivedFrom is not null && userColors is null)
                {
                    return DeriveColors(name, styleColor, derivedFrom);
                }

                if (!string.IsNullOrEmpty(contrastTo) && !isFixed)
                {
                    var reference = Color(contrastTo!);

                    if (reference.Count > 0)
                    {
                        candidates = DiceBear.Internal.Color.SortByContrast(candidates, reference[0]).ToList();
                    }
                }

                if (notEqualTo.Count > 0)
                {
                    var excluded = new List<string>();

                    foreach (var reference in notEqualTo)
                    {
                        excluded.AddRange(Color(reference));
                    }

                    candidates = DiceBear.Internal.Color.FilterNotEqualTo(candidates, excluded).ToList();
                }

                // Skip the shuffle when sorted by contrast, to preserve the ordering
                var ordered = !string.IsNullOrEmpty(contrastTo)
                    ? candidates
                    : Order(name, candidates, isFixed);

                // Filtered after the shuffle, so that a color only changes
                // where it broke the rule: a shorter list would be shuffled
                // differently.
                var filtered = DiceBear.Internal.Color.FilterMinContrast(
                    ordered,
                    MinContrastReferences(styleColor));

                return Take(filtered, stops);
            }
            finally
            {
                _colorResolving.RemoveAt(_colorResolving.Count - 1);
            }
        }

        /// <summary>
        /// Returns the source of a derived color, <see langword="null"/> for any
        /// other color.
        /// </summary>
        private string? DerivedFrom(string name) =>
            _style.Colors().TryGetValue(name, out var styleColor) ? styleColor.DerivedFrom() : null;

        /// <summary>
        /// Calculates the stops of a derived color, one for every stop of its
        /// source and in the same order.
        /// </summary>
        /// <remarks>
        /// Draws nothing from the PRNG for the colors, so a derived color never
        /// changes another pick. A fill or a stop count set for the derived
        /// color itself can only take stops away.
        /// </remarks>
        private IReadOnlyList<string> DeriveColors(string name, StyleColor styleColor, string derivedFrom)
        {
            var source = Color(derivedFrom);
            var toward = styleColor.Toward();

            // Without a color to move to, Derive falls back to white.
            var target = toward is null ? null : Color(toward).FirstOrDefault();
            var colors = source
                .Select(stop => DiceBear.Internal.Color.Derive(
                    stop,
                    styleColor.Lightness(),
                    styleColor.Chroma(),
                    target))
                .ToList();

            if (ColorFill(name) == "solid")
            {
                return Take(colors, 1);
            }

            return _options.ColorFillStops(name).HasValue
                ? Take(colors, ColorFillStops(name, colors.Count))
                : colors;
        }

        /// <summary>
        /// Resolves the colors a <c>minContrast</c> object refers to and pairs
        /// every stop with the minimum of its group.
        /// </summary>
        /// <remarks>
        /// The names are resolved in sorted order, so the order of the keys
        /// never decides which circular reference is reported.
        /// </remarks>
        private IReadOnlyList<(string Color, double Ratio)> MinContrastReferences(StyleColor styleColor)
        {
            var references = new List<(string Color, double Ratio)>();

            foreach (var minimum in styleColor.MinContrast())
            {
                foreach (var stop in Color(minimum.Key))
                {
                    references.Add((stop, minimum.Value));
                }
            }

            return references;
        }

        /// <summary>
        /// The body behind <see cref="ColorFill"/>, run once per color name.
        /// </summary>
        private string ResolveColorFill(string name)
        {
            var fills = _options.ColorFill(name);
            var source = DerivedFrom(name);

            return fills.Count == 0 && source is not null
                ? ColorFill(source)
                : _prng.Pick(name + "ColorFill", fills) ?? "solid";
        }

        /// <summary>
        /// Applies <c>{name}ColorOrder</c> to the candidate list.
        /// </summary>
        /// <remarks>
        /// <c>random</c> shuffles via the PRNG, <c>fixed</c> keeps the
        /// candidates as given, duplicates included.
        /// </remarks>
        private IReadOnlyList<string> Order(string name, IReadOnlyList<string> candidates, bool isFixed) =>
            isFixed ? candidates : _prng.Shuffle(name + "Color", candidates);

        private int ColorFillStops(string name, int fallback)
        {
            var range = _options.ColorFillStops(name);

            if (!range.HasValue)
            {
                var source = DerivedFrom(name);

                return source is null ? fallback : ColorFillStops(source, fallback);
            }

            var stops = _prng.Integer(name + "ColorFillStops", range.Value);

            // The count only ever feeds Take, which cannot hand back more
            // entries than the palette holds, so clamping to int range says
            // the same thing as the reference's unbounded number.
            return stops > int.MaxValue ? int.MaxValue : stops < 0 ? 0 : (int)stops;
        }

        private static IReadOnlyList<string> Take(IReadOnlyList<string> values, int count) =>
            values.Take(Math.Max(count, 0)).ToList();

        private double MemoFloat(string key, NumberRange? range, double fallback)
        {
            if (_result.TryGetValue(key, out var existing))
            {
                return (double)existing!;
            }

            var value = range.HasValue ? _prng.Float(key, range.Value) : fallback;

            _result.Set(key, value);

            return value;
        }

        /// <summary>
        /// Returns the value recorded under <paramref name="key"/>, computing
        /// and recording it on first use.
        /// </summary>
        /// <remarks>
        /// Everything <paramref name="compute"/> needs arrives through
        /// <paramref name="state"/> instead of a captured variable, which lets
        /// every caller pass a static lambda the compiler allocates once for
        /// the whole program. Two properties of the map are observable and
        /// have to hold: keys keep the order they were first recorded in,
        /// because the JSON envelope emits the resolved options in that order,
        /// and a recorded <see langword="null"/> counts as a hit rather than a
        /// miss.
        /// </remarks>
        private T Memo<TState, T>(string key, TState state, Func<TState, T> compute)
        {
            if (_result.TryGetValue(key, out var existing))
            {
                return (T)existing!;
            }

            var value = compute(state);

            _result.Set(key, value);

            return value;
        }

        /// <summary>
        /// The four transform values a component's placement is built from.
        /// </summary>
        internal readonly struct ComponentTransform
        {
            internal ComponentTransform(double rotate, double translateX, double translateY, double scale)
            {
                Rotate = rotate;
                TranslateX = translateX;
                TranslateY = translateY;
                Scale = scale;
            }

            internal double Rotate { get; }

            internal double TranslateX { get; }

            internal double TranslateY { get; }

            internal double Scale { get; }
        }

        /// <summary>
        /// The <c>tags</c> filter tokens grouped by role, as the resolver
        /// composes them. <see cref="BareDisallows"/> is the subset of
        /// <see cref="Disallows"/> carrying no value, kept apart so the
        /// per-component narrowing can cancel the matching bare requirements.
        /// </summary>
        private sealed class TagFilter
        {
            internal TagFilter(
                OrderedMap<List<string>> allowGroups,
                IReadOnlyList<string> bares,
                IReadOnlyList<TagFilterToken> disallows,
                HashSet<string> bareDisallows)
            {
                AllowGroups = allowGroups;
                Bares = bares;
                Disallows = disallows;
                BareDisallows = bareDisallows;
            }

            internal OrderedMap<List<string>> AllowGroups { get; }

            internal IReadOnlyList<string> Bares { get; }

            internal IReadOnlyList<TagFilterToken> Disallows { get; }

            internal HashSet<string> BareDisallows { get; }
        }
    }
}

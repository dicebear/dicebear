using System;
using System.Collections.Generic;
using System.Text.Json.Nodes;
using DiceBear.Internal;

namespace DiceBear
{
    /// <summary>
    /// A validated, lazily-decomposed wrapper around a style definition. Build
    /// it once and reuse it across many avatars.
    /// </summary>
    /// <remarks>
    /// Construction runs the JSON Schema validator and stores a deep copy of
    /// the input, so later mutation of the source object cannot leak into a
    /// rendered avatar.
    /// </remarks>
    public sealed class Style
    {
        private readonly JsonObject _data;

        private Meta? _meta;
        private Canvas? _canvas;
        private OrderedMap<Component>? _components;
        private OrderedMap<IReadOnlyList<Hider>>? _hiders;
        private OrderedMap<StyleColor>? _colors;
        private bool? _hasAnimations;
        private IReadOnlyList<string>? _animationNames;

        /// <summary>
        /// Validates and wraps a style definition.
        /// </summary>
        /// <exception cref="StyleValidationException">
        /// The definition violates the style definition schema, an
        /// <c>extends</c> alias points at something that cannot be aliased, a
        /// <c>hides</c> list names an unknown component, the hiding component
        /// itself or a chain of hiding components, or the definition nests
        /// deeper than this port reads.
        /// </exception>
        public Style(JsonNode? definition)
            : this(definition, validate: true)
        {
        }

        private Style(JsonNode? definition, bool validate)
        {
            if (validate)
            {
                StyleValidator.Validate(definition);
            }

            _data = JsonSnapshot.Of(definition);
        }

        /// <summary>
        /// Wraps a style definition without validating it, the way the lite
        /// entry of the JavaScript port trusts its input. Only tests use it,
        /// to reach the resolver guards that a validated definition never
        /// trips. Invalid input may render wrongly or not at all.
        /// </summary>
        internal static Style Unvalidated(JsonNode? definition) => new Style(definition, validate: false);

        /// <summary>
        /// Parses and validates a style definition from its JSON text.
        /// </summary>
        /// <exception cref="StyleValidationException">
        /// The text is not valid JSON, the definition violates the schema, or
        /// it nests deeper than this port reads.
        /// </exception>
        public static Style Parse(string json)
        {
            JsonNode? node;

            try
            {
                // The reader carries a nesting limit of its own, so hand it the
                // port's number and both ways into a Style stop in the same
                // place.
                node = JsonNode.Parse(
                    json,
                    documentOptions: new System.Text.Json.JsonDocumentOptions
                    {
                        MaxDepth = JsonSnapshot.MaxDepth,
                    });
            }
            catch (System.Text.Json.JsonException exception)
            {
                throw new StyleValidationException(new[]
                {
                    new ValidationErrorDetail(message: exception.Message),
                });
            }

            return new Style(node);
        }

        /// <summary>
        /// The definition's <c>$id</c>, or <see langword="null"/> when not set.
        /// </summary>
        public string? Id => JsonRead.Str(_data, "$id");

        /// <summary>
        /// The definition's <c>$schema</c> URI, or <see langword="null"/> when
        /// not set.
        /// </summary>
        public string? Schema => JsonRead.Str(_data, "$schema");

        /// <summary>
        /// The definition's <c>$comment</c>, or <see langword="null"/> when not
        /// set.
        /// </summary>
        public string? Comment => JsonRead.Str(_data, "$comment");

        /// <summary>
        /// Returns a deep copy of the root SVG attributes from the definition,
        /// defaulting to an empty object.
        /// </summary>
        public JsonObject Attributes() =>
            JsonRead.Obj(_data, "attributes")?.DeepClone().AsObject() ?? new JsonObject();

        /// <summary>
        /// Returns a deep copy of the underlying definition.
        /// </summary>
        public JsonObject Definition() => _data.DeepClone().AsObject();

        /// <summary>
        /// Returns the <see cref="Meta"/> view, lazily constructed on first
        /// access.
        /// </summary>
        internal Meta MetaBlock() =>
            _meta ??= new Meta(JsonRead.Obj(_data, "meta") ?? new JsonObject());

        /// <summary>
        /// Returns the <see cref="Canvas"/> view, lazily constructed on first
        /// access.
        /// </summary>
        internal Canvas CanvasBlock() =>
            _canvas ??= new Canvas(JsonRead.Obj(_data, "canvas") ?? new JsonObject());

        /// <summary>
        /// Returns a name to <see cref="Component"/> map for all defined
        /// components, in definition order, built lazily on first access.
        /// </summary>
        internal OrderedMap<Component> Components()
        {
            if (_components is not null)
            {
                return _components;
            }

            var map = new OrderedMap<Component>();
            var components = JsonRead.Obj(_data, "components");

            if (components is null)
            {
                return _components = map;
            }

            foreach (var entry in components)
            {
                if (entry.Value is JsonObject obj && !IsAlias(obj))
                {
                    map.Set(entry.Key, new Component(entry.Key, obj));
                }
            }

            foreach (var entry in components)
            {
                if (entry.Value is JsonObject obj && IsAlias(obj))
                {
                    map.TryGetValue(JsonRead.Str(obj, "extends")!, out var source);
                    map.Set(entry.Key, new Component(entry.Key, obj, source));
                }
            }

            return _components = map;
        }

        /// <summary>
        /// Returns the components that can hide the given one, each with the
        /// names of its variants that do.
        /// </summary>
        /// <remarks>
        /// A variant hides what its <c>hides</c> list names. The name of a
        /// base component reaches its aliases too, the name of an alias
        /// reaches only that alias. Aliases of a hiding component hide as
        /// well, since they share its variants. The index is built once, on
        /// first access.
        /// </remarks>
        internal IReadOnlyList<Hider> HidersOf(string name)
        {
            _hiders ??= BuildHiders();

            return _hiders.TryGetValue(name, out var hiders) ? hiders : Array.Empty<Hider>();
        }

        private OrderedMap<IReadOnlyList<Hider>> BuildHiders()
        {
            var index = new OrderedMap<OrderedMap<List<string>>>();

            foreach (var hider in Components())
            {
                foreach (var variant in hider.Value.Variants())
                {
                    foreach (var target in variant.Value.Hides())
                    {
                        foreach (var reached in ReachedBy(target))
                        {
                            if (!index.TryGetValue(reached, out var byHider))
                            {
                                byHider = new OrderedMap<List<string>>();
                                index.Set(reached, byHider);
                            }

                            if (!byHider.TryGetValue(hider.Key, out var variants))
                            {
                                variants = new List<string>();
                                byHider.Set(hider.Key, variants);
                            }

                            if (!variants.Contains(variant.Key))
                            {
                                variants.Add(variant.Key);
                            }
                        }
                    }
                }
            }

            var result = new OrderedMap<IReadOnlyList<Hider>>();

            foreach (var entry in index)
            {
                var hiders = new List<Hider>(entry.Value.Count);

                foreach (var byHider in entry.Value)
                {
                    hiders.Add(new Hider(byHider.Key, byHider.Value));
                }

                result.Set(entry.Key, hiders);
            }

            return result;
        }

        /// <summary>
        /// Returns the components a name in a <c>hides</c> list reaches: the
        /// component itself and, for a base component, its aliases. An unknown
        /// name reaches nothing.
        /// </summary>
        private IReadOnlyList<string> ReachedBy(string target)
        {
            var components = Components();

            if (!components.TryGetValue(target, out var component))
            {
                return Array.Empty<string>();
            }

            if (component.ExtendsName() is not null)
            {
                return new[] { target };
            }

            var reached = new List<string>();

            foreach (var entry in components)
            {
                if (entry.Key == target || entry.Value.ExtendsName() == target)
                {
                    reached.Add(entry.Key);
                }
            }

            return reached;
        }

        /// <summary>
        /// Returns a name to <see cref="StyleColor"/> map for all defined
        /// colors, in definition order, built lazily on first access.
        /// </summary>
        internal OrderedMap<StyleColor> Colors()
        {
            if (_colors is not null)
            {
                return _colors;
            }

            var map = new OrderedMap<StyleColor>();
            var colors = JsonRead.Obj(_data, "colors");

            if (colors is null)
            {
                return _colors = map;
            }

            foreach (var entry in colors)
            {
                if (entry.Value is JsonObject obj)
                {
                    map.Set(entry.Key, new StyleColor(obj));
                }
            }

            return _colors = map;
        }

        private static bool IsAlias(JsonObject data) => data.ContainsKey("extends");

        /// <summary>
        /// Walks every element in the definition — the canvas tree and every
        /// component variant tree — and invokes <paramref name="visit"/> with
        /// the element and its JSON pointer path.
        /// </summary>
        private void VisitElements(Action<JsonObject, string> visit)
        {
            void Walk(JsonArray? elements, string path)
            {
                if (elements is null)
                {
                    return;
                }

                for (var i = 0; i < elements.Count; i++)
                {
                    if (elements[i] is not JsonObject element)
                    {
                        continue;
                    }

                    var elementPath = path + "/" + i;

                    visit(element, elementPath);
                    Walk(element["children"] as JsonArray, elementPath + "/children");
                }
            }

            Walk(JsonRead.Obj(_data, "canvas")?["elements"] as JsonArray, "/canvas/elements");

            var components = JsonRead.Obj(_data, "components");

            if (components is null)
            {
                return;
            }

            foreach (var entry in components)
            {
                if (entry.Value is not JsonObject component || IsAlias(component))
                {
                    continue;
                }

                var variants = JsonRead.Obj(component, "variants");

                if (variants is null)
                {
                    continue;
                }

                foreach (var variantEntry in variants)
                {
                    if (variantEntry.Value is JsonObject variant)
                    {
                        Walk(
                            variant["elements"] as JsonArray,
                            $"/components/{entry.Key}/variants/{variantEntry.Key}/elements");
                    }
                }
            }
        }

        /// <summary>
        /// Returns whether any element in the definition carries declarative
        /// animations. Computed once and cached. Consumed by the options
        /// descriptor to advertise the <c>animation</c> options only where
        /// they have an effect.
        /// </summary>
        public bool HasAnimations()
        {
            if (_hasAnimations is null)
            {
                var found = false;

                VisitElements((element, _) =>
                {
                    if (element["animations"] is JsonArray animations && animations.Count > 0)
                    {
                        found = true;
                    }
                });

                _hasAnimations = found;
            }

            return _hasAnimations.Value;
        }

        /// <summary>
        /// Returns the sorted distinct names of the definition's animation
        /// timelines. Computed once and cached. Consumed by the options
        /// descriptor so tooling can offer a switch, a speed and a delay per
        /// animation name. Sorted so every port reports the same order
        /// regardless of how it walks the definition.
        /// </summary>
        public IReadOnlyList<string> AnimationNames()
        {
            if (_animationNames is null)
            {
                var names = new SortedSet<string>(StringComparer.Ordinal);

                VisitElements((element, _) =>
                {
                    if (element["animations"] is not JsonArray animations)
                    {
                        return;
                    }

                    foreach (var node in animations)
                    {
                        if (JsonRead.Str(node, "name") is string name)
                        {
                            names.Add(name);
                        }
                    }
                });

                _animationNames = new List<string>(names);
            }

            return _animationNames;
        }
    }
}

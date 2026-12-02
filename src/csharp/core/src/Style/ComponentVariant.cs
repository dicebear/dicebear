using System;
using System.Collections.Generic;
using System.Text.Json.Nodes;

namespace DiceBear.Internal
{
    /// <summary>
    /// Read-only view over an entry in a component's <c>variants</c> block.
    /// </summary>
    internal sealed class ComponentVariant
    {
        private readonly JsonObject _data;

        private IReadOnlyList<Element>? _elements;
        private IReadOnlyList<string>? _tags;
        private IReadOnlyList<string>? _hides;

        internal ComponentVariant(JsonObject data) => _data = data;

        /// <summary>
        /// Returns the variant's elements, lazily wrapped as
        /// <see cref="Element"/> instances on first access.
        /// </summary>
        internal IReadOnlyList<Element> Elements() => _elements ??= JsonRead.Elements(_data, "elements");

        /// <summary>
        /// Returns the weighted-pick weight for this variant, defaulting
        /// to <c>1</c>.
        /// </summary>
        internal double Weight() => JsonRead.Num(_data, "weight") ?? 1.0;

        /// <summary>
        /// Returns the variant's descriptive tags (e.g. <c>hairLength:long</c>),
        /// or an empty list when none are authored. Consumed by the <c>tags</c>
        /// render option to filter the variant pool.
        /// </summary>
        internal IReadOnlyList<string> Tags() => _tags ??= Strings("tags");

        /// <summary>
        /// Returns the names of the components this variant hides while it is the
        /// picked variant of its component, whether that component is drawn or not,
        /// or an empty list when it hides none.
        /// </summary>
        internal IReadOnlyList<string> Hides() => _hides ??= Strings("hides");

        /// <summary>
        /// Tests this variant against a single tag-filter token's grammar.
        /// </summary>
        /// <remarks>
        /// With no <paramref name="value"/>, it matches a whole category: the
        /// bare <c>category</c> tag or any <c>category:value</c> tag. With a
        /// value, it matches only the exact <c>category:value</c> tag. The
        /// resolver composes these checks into the allow/disallow filter
        /// structure.
        /// </remarks>
        internal bool HasTag(string category, string? value = null)
        {
            var tags = Tags();

            if (value is null)
            {
                var prefix = category + ":";

                foreach (var tag in tags)
                {
                    if (string.Equals(tag, category, StringComparison.Ordinal)
                        || tag.StartsWith(prefix, StringComparison.Ordinal))
                    {
                        return true;
                    }
                }

                return false;
            }

            var exact = category + ":" + value;

            foreach (var tag in tags)
            {
                if (string.Equals(tag, exact, StringComparison.Ordinal))
                {
                    return true;
                }
            }

            return false;
        }

        /// <summary>
        /// Reads the string entries of an optional array field, or an empty
        /// list when the field is absent.
        /// </summary>
        private IReadOnlyList<string> Strings(string key)
        {
            var array = JsonRead.Arr(_data, key);

            if (array is null)
            {
                return Array.Empty<string>();
            }

            var result = new List<string>(array.Count);

            foreach (var item in array)
            {
                var value = JsonRead.Str(item);

                if (value is not null)
                {
                    result.Add(value);
                }
            }

            return result;
        }
    }
}

using System;
using System.Collections.Generic;
using System.Text.Json.Nodes;

namespace DiceBear.Internal
{
    /// <summary>
    /// Read-only view over an entry in a style definition's <c>colors</c>
    /// block. Named <c>StyleColor</c> to keep it apart from the
    /// <see cref="DiceBear.Internal.Color"/> helpers.
    /// </summary>
    /// <remarks>
    /// A style is built once and rendered many times, so the string lists are
    /// read from the JSON on first access and then handed out as they stand.
    /// Callers read them without modifying them.
    /// </remarks>
    internal sealed class StyleColor
    {
        private readonly JsonObject _data;

        private IReadOnlyList<string>? _values;
        private IReadOnlyList<string>? _notEqualTo;
        private IReadOnlyList<KeyValuePair<string, double>>? _minContrast;

        internal StyleColor(JsonObject data) => _data = data;

        /// <summary>
        /// Returns the candidate color values, in definition order, or an empty
        /// list for a color that is calculated from another one.
        /// </summary>
        internal IReadOnlyList<string> Values() => _values ??= Strings("values");

        /// <summary>
        /// Returns the colors that the resolver should avoid picking, or an
        /// empty list when the field is unset.
        /// </summary>
        internal IReadOnlyList<string> NotEqualTo() => _notEqualTo ??= Strings("notEqualTo");

        /// <summary>
        /// Returns the name of another color that this one should contrast
        /// against, or <see langword="null"/> when no contrast constraint is
        /// defined.
        /// </summary>
        internal string? ContrastTo() => JsonRead.Str(_data, "contrastTo");

        /// <summary>
        /// Returns the names of other colors with the minimum contrast ratio to
        /// keep to them, or an empty list when the field is unset. The names
        /// are sorted, so the order of the keys in the definition has no effect.
        /// </summary>
        internal IReadOnlyList<KeyValuePair<string, double>> MinContrast() =>
            _minContrast ??= ReadMinContrast();

        /// <summary>
        /// Returns a copy of the field as the definition writes it, or
        /// <see langword="null"/> when it is unset.
        /// </summary>
        internal JsonObject? MinContrastNode() =>
            JsonRead.Obj(_data, "minContrast")?.DeepClone().AsObject();

        /// <summary>
        /// Returns the name of the color this one is calculated from, or
        /// <see langword="null"/> when it has a palette of its own.
        /// </summary>
        internal string? DerivedFrom() => JsonRead.Str(_data, "derivedFrom");

        /// <summary>
        /// Returns the name of the color whose lightness a derived color moves
        /// to, or <see langword="null"/> when the target is white or black.
        /// </summary>
        internal string? Toward() => JsonRead.Str(_data, "toward");

        /// <summary>
        /// Returns how far the lightness of a derived color moves to its
        /// target, 0 for a color with a palette.
        /// </summary>
        internal double Lightness() => JsonRead.Num(_data["lightness"]) ?? 0.0;

        /// <summary>
        /// Returns the factor for the chroma of a derived color, 1 when unset.
        /// </summary>
        internal double Chroma() => JsonRead.Num(_data["chroma"]) ?? 1.0;

        private IReadOnlyList<KeyValuePair<string, double>> ReadMinContrast()
        {
            var minimums = new List<KeyValuePair<string, double>>();
            var node = JsonRead.Obj(_data, "minContrast");

            if (node is null)
            {
                return minimums;
            }

            foreach (var entry in node)
            {
                var ratio = JsonRead.Num(entry.Value);

                if (ratio is not null)
                {
                    minimums.Add(new KeyValuePair<string, double>(entry.Key, ratio.Value));
                }
            }

            minimums.Sort((a, b) => string.CompareOrdinal(a.Key, b.Key));

            return minimums;
        }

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

using System;
using System.Collections.Generic;
using System.Text.Json.Nodes;

namespace DiceBear.Internal
{
    /// <summary>
    /// Runtime validation of avatar options: the nesting limit, the shared
    /// JSON Schema, and the names in the options against the style.
    /// </summary>
    internal static class OptionsValidator
    {
        private static readonly string[] ComponentSuffixes = { "Variant", "Probability" };

        private static readonly string[] ColorSuffixes =
        {
            "Color", "ColorFill", "ColorFillStops", "ColorAngle", "ColorOrder",
        };

        /// <summary>
        /// Throws an <see cref="OptionsValidationException"/> when
        /// <paramref name="data"/> nests deeper than this port reads or
        /// violates the options schema.
        /// </summary>
        internal static void Validate(JsonNode? data)
        {
            // Before the schema validator, which walks the options with
            // recursion and would run out of stack rather than report
            // anything.
            if (JsonSnapshot.ExceedsMaxDepth(data))
            {
                throw new OptionsValidationException(new[]
                {
                    new ValidationErrorDetail(message: JsonSnapshot.DepthMessage),
                });
            }

            OptionsSchemaValidator.Validate(data);
        }

        /// <summary>
        /// Checks every component, variant and color name in the options
        /// against the style and throws one
        /// <see cref="OptionsValidationException"/> that lists all unknown
        /// ones. Expects options that passed <see cref="Validate"/>.
        /// </summary>
        /// <remarks>
        /// An alias shares the options of its source, so its own name is no
        /// option either. <c>background</c> is a color of every style.
        /// Animation names are not checked: <c>${name}Animation</c> may
        /// address a name the style does not have.
        /// </remarks>
        internal static void ValidateNames(JsonObject? data, Style style)
        {
            if (data is null)
            {
                return;
            }

            var errors = new List<ValidationErrorDetail>();
            var components = style.Components();
            var colors = style.Colors();

            foreach (var entry in data)
            {
                var key = entry.Key;
                var name = NameBefore(key, ComponentSuffixes);

                if (name is not null)
                {
                    if (!components.TryGetValue(name, out var component))
                    {
                        errors.Add(new ValidationErrorDetail(
                            message: $"references unknown component \"{name}\"",
                            instancePath: $"/{key}"));
                    }
                    else if (component.ExtendsName() is not null)
                    {
                        var option = component.SourceName() + key.Substring(name.Length);

                        errors.Add(new ValidationErrorDetail(
                            message: $"references alias \"{name}\" — use \"{option}\" instead",
                            instancePath: $"/{key}"));
                    }
                    else if (key.EndsWith("Variant", StringComparison.Ordinal))
                    {
                        var variants = component.Variants();

                        foreach (var (path, variant) in VariantNames(entry.Value))
                        {
                            if (!variants.ContainsKey(variant))
                            {
                                errors.Add(new ValidationErrorDetail(
                                    message: $"references unknown variant \"{variant}\"",
                                    instancePath: $"/{key}{path}"));
                            }
                        }
                    }

                    continue;
                }

                name = NameBefore(key, ColorSuffixes);

                if (name is not null && name != "background" && !colors.ContainsKey(name))
                {
                    errors.Add(new ValidationErrorDetail(
                        message: $"references unknown color \"{name}\"",
                        instancePath: $"/{key}"));
                }
            }

            if (errors.Count > 0)
            {
                throw new OptionsValidationException(errors);
            }
        }

        /// <summary>
        /// Returns what precedes the suffix the key ends with, or
        /// <see langword="null"/> when it ends with none of them.
        /// </summary>
        private static string? NameBefore(string key, string[] suffixes)
        {
            foreach (var suffix in suffixes)
            {
                if (key.EndsWith(suffix, StringComparison.Ordinal))
                {
                    return key.Substring(0, key.Length - suffix.Length);
                }
            }

            return null;
        }

        /// <summary>
        /// Returns the variant names in a <c>${name}Variant</c> value, each
        /// with its path below the option: a single name, a list of names, or
        /// a map from name to weight.
        /// </summary>
        private static IEnumerable<(string Path, string Name)> VariantNames(JsonNode? value)
        {
            switch (value)
            {
                case JsonArray names:
                    for (var i = 0; i < names.Count; i++)
                    {
                        yield return ($"/{i}", JsonRead.Str(names[i]) ?? string.Empty);
                    }

                    break;
                case JsonObject weights:
                    foreach (var weight in weights)
                    {
                        yield return ($"/{weight.Key}", weight.Key);
                    }

                    break;
                default:
                    yield return (string.Empty, JsonRead.Str(value) ?? string.Empty);

                    break;
            }
        }
    }
}

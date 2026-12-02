using System;
using System.Collections.Generic;

namespace DiceBear.Internal
{
    /// <summary>
    /// A component that can hide another one, with the names of its variants
    /// that do. See <see cref="Style.HidersOf"/>.
    /// </summary>
    internal sealed class Hider
    {
        internal Hider(string component, IReadOnlyList<string> variants)
        {
            Component = component;
            Variants = variants;
        }

        /// <summary>
        /// The name of the hiding component, a base component or an alias.
        /// </summary>
        internal string Component { get; }

        /// <summary>
        /// The names of the hiding component's variants that hide, in
        /// definition order.
        /// </summary>
        internal IReadOnlyList<string> Variants { get; }

        /// <summary>
        /// Whether the given variant of the hiding component hides.
        /// </summary>
        internal bool HidesWith(string variant)
        {
            foreach (var name in Variants)
            {
                if (string.Equals(name, variant, StringComparison.Ordinal))
                {
                    return true;
                }
            }

            return false;
        }
    }
}

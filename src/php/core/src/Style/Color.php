<?php

declare(strict_types=1);

namespace DiceBear\Style;

/**
 * Read-only view over an entry in a style definition's `colors` block.
 */
class Color
{
    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private readonly array $data) {}

    /**
     * Returns the candidate color values, in definition order, or an empty list
     * for a color that is calculated from another one.
     *
     * @return list<string>
     */
    public function values(): array
    {
        return $this->data['values'] ?? [];
    }

    /**
     * Returns the colors that the resolver should avoid picking, or an empty
     * list when the field is unset.
     *
     * @return list<string>
     */
    public function notEqualTo(): array
    {
        return $this->data['notEqualTo'] ?? [];
    }

    /**
     * Returns the name of another color that this one should contrast against,
     * or `null` when no contrast constraint is defined.
     */
    public function contrastTo(): ?string
    {
        return $this->data['contrastTo'] ?? null;
    }

    /**
     * Returns the minimum contrast ratio this color should keep to other
     * colors, keyed by their names, or an empty array when the field is unset.
     *
     * @return array<string, int|float>
     */
    public function minContrast(): array
    {
        return $this->data['minContrast'] ?? [];
    }

    /**
     * Returns the name of the color this one is calculated from, or `null` when
     * it has a palette of its own.
     */
    public function derivedFrom(): ?string
    {
        return $this->data['derivedFrom'] ?? null;
    }

    /**
     * Returns the name of the color whose lightness a derived color moves to,
     * or `null` when the target is white or black.
     */
    public function toward(): ?string
    {
        return $this->data['toward'] ?? null;
    }

    /**
     * Returns how far the lightness of a derived color moves to its target, 0
     * for a color with a palette.
     */
    public function lightness(): float
    {
        return $this->data['lightness'] ?? 0.0;
    }

    /**
     * Returns the factor for the chroma of a derived color, 1 when unset.
     */
    public function chroma(): float
    {
        return $this->data['chroma'] ?? 1.0;
    }
}

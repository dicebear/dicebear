<?php

declare(strict_types=1);

namespace DiceBear\Validator;

use DiceBear\Error\OptionsValidationError;
use DiceBear\Style;

/**
 * Validates avatar options. {@see validate()} runs
 * {@see OptionsSchemaValidator}, {@see validateNames()} then checks the names
 * in the options against the style, which the schema does not know.
 *
 * @internal
 */
class OptionsValidator
{
    private const COMPONENT_SUFFIXES = ['Variant', 'Probability'];
    private const COLOR_SUFFIXES = ['Color', 'ColorFill', 'ColorFillStops', 'ColorAngle', 'ColorOrder'];

    /**
     * Validates the given options.
     *
     * Throws an {@see OptionsValidationError} on failure.
     */
    public static function validate(mixed $data): void
    {
        OptionsSchemaValidator::validate($data);
    }

    /**
     * Checks every component, variant and color name in the options against
     * the style and throws one {@see OptionsValidationError} that lists all
     * unknown ones. Expects options that passed {@see validate()}.
     *
     * An alias shares the options of its source, so its own name is no option
     * either. `background` is a color of every style. Animation names are not
     * checked: `${name}Animation` may address a name the style does not have.
     *
     * @param array<string, mixed> $data
     */
    public static function validateNames(array $data, Style $style): void
    {
        $errors = [];
        $components = $style->components();
        $colors = $style->colors();

        foreach ($data as $key => $value) {
            $path = "/{$key}";
            $name = self::nameBefore($key, self::COMPONENT_SUFFIXES);

            if ($name !== null) {
                $component = $components[$name] ?? null;

                if ($component === null) {
                    $errors[] = [
                        'instancePath' => $path,
                        'message' => "references unknown component \"{$name}\"",
                    ];
                } elseif ($component->extendsName() !== null) {
                    $option = $component->sourceName() . substr($key, strlen($name));
                    $errors[] = [
                        'instancePath' => $path,
                        'message' => "references alias \"{$name}\" — use \"{$option}\" instead",
                    ];
                } elseif (str_ends_with($key, 'Variant')) {
                    $variants = $component->variants();

                    foreach (self::variantNames($value) as [$below, $variant]) {
                        if (!array_key_exists($variant, $variants)) {
                            $errors[] = [
                                'instancePath' => $path . $below,
                                'message' => "references unknown variant \"{$variant}\"",
                            ];
                        }
                    }
                }

                continue;
            }

            $name = self::nameBefore($key, self::COLOR_SUFFIXES);

            if ($name !== null && $name !== 'background' && !array_key_exists($name, $colors)) {
                $errors[] = [
                    'instancePath' => $path,
                    'message' => "references unknown color \"{$name}\"",
                ];
            }
        }

        if ($errors !== []) {
            throw new OptionsValidationError($errors);
        }
    }

    /**
     * Returns what precedes the suffix `$key` ends with, or `null` when it
     * ends with none of them.
     *
     * @param list<string> $suffixes
     */
    private static function nameBefore(string $key, array $suffixes): ?string
    {
        foreach ($suffixes as $suffix) {
            if (str_ends_with($key, $suffix)) {
                return substr($key, 0, -strlen($suffix));
            }
        }

        return null;
    }

    /**
     * Returns the variant names in a `${name}Variant` value, each with its
     * path below the option: a single name, a list of names, or a map from
     * name to weight.
     *
     * @return list<array{string, string}>
     */
    private static function variantNames(mixed $value): array
    {
        if (is_string($value)) {
            return [['', $value]];
        }

        $names = [];
        $isList = array_is_list($value);

        foreach ($value as $key => $entry) {
            $names[] = ["/{$key}", $isList ? $entry : (string) $key];
        }

        return $names;
    }
}

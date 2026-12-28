/// Runtime validation of avatar options: the nesting depth limit, then the
/// shared JSON Schema, then the names in the options against the style.
library;

import '../error/options_validation_error.dart';
import '../error/validation_error.dart';
import '../style.dart';
import 'options_schema_validator.dart';
import 'validator.dart';

const _componentSuffixes = ['Variant', 'Probability'];
const _colorSuffixes = [
  'Color',
  'ColorFill',
  'ColorFillStops',
  'ColorAngle',
  'ColorOrder',
];

/// Throws an [OptionsValidationError] when [data] is not valid avatar
/// options: nested too deeply, or in violation of the options schema.
void validateOptions(Object? data) {
  if (exceedsMaxJsonDepth(data)) {
    throw OptionsValidationError(const [
      ValidationErrorDetail(message: maxJsonDepthMessage),
    ]);
  }

  validateOptionsSchema(data);
}

/// Checks every component, variant and color name in [data] against [style]
/// and throws one [OptionsValidationError] that lists all unknown ones.
/// Expects options that passed [validateOptions].
///
/// An alias shares the options of its source, so its own name is no option
/// either. `background` is a color of every style. Animation names are not
/// checked: `${name}Animation` may address a name the style does not have.
void validateOptionNames(Map<String, Object?>? data, Style style) {
  final errors = <ValidationErrorDetail>[];
  final components = style.components;
  final colors = style.colors;

  for (final MapEntry(:key, :value) in (data ?? const {}).entries) {
    final componentName = _nameBefore(key, _componentSuffixes);

    if (componentName != null) {
      final component = components[componentName];

      if (component == null) {
        errors.add(ValidationErrorDetail(
          instancePath: '/$key',
          message: 'references unknown component "$componentName"',
        ));
      } else if (component.extendsName != null) {
        final option =
            '${component.sourceName}${key.substring(componentName.length)}';

        errors.add(ValidationErrorDetail(
          instancePath: '/$key',
          message: 'references alias "$componentName" — use "$option" instead',
        ));
      } else if (key.endsWith('Variant')) {
        for (final (path, variant) in _variantNames(value)) {
          if (!component.variants().containsKey(variant)) {
            errors.add(ValidationErrorDetail(
              instancePath: '/$key$path',
              message: 'references unknown variant "$variant"',
            ));
          }
        }
      }

      continue;
    }

    final colorName = _nameBefore(key, _colorSuffixes);

    if (colorName != null &&
        colorName != 'background' &&
        !colors.containsKey(colorName)) {
      errors.add(ValidationErrorDetail(
        instancePath: '/$key',
        message: 'references unknown color "$colorName"',
      ));
    }
  }

  if (errors.isNotEmpty) {
    throw OptionsValidationError(errors);
  }
}

/// Returns what precedes the suffix [key] ends with, or `null` when it ends
/// with none of [suffixes].
String? _nameBefore(String key, List<String> suffixes) {
  for (final suffix in suffixes) {
    if (key.endsWith(suffix)) {
      return key.substring(0, key.length - suffix.length);
    }
  }

  return null;
}

/// Returns the variant names in a `${name}Variant` value, each with its path
/// below the option: a single name, a list of names, or a map from name to
/// weight.
Iterable<(String, String)> _variantNames(Object? value) => switch (value) {
      final String name => [('', name)],
      final List<Object?> names => [
          for (final (index, name) in names.indexed)
            if (name is String) ('/$index', name),
        ],
      final Map<Object?, Object?> weights => [
          for (final name in weights.keys)
            if (name is String) ('/$name', name),
        ],
      _ => const [],
    };

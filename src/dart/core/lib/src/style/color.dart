/// Read-only view over an entry in a style definition's `colors` block.
library;

/// A named color of a style: the candidate values plus the contrast and
/// exclusion constraints the resolver applies. The color math itself lives in
/// the public `Color` utility class.
///
/// Named `ColorDefinition` (not `Color`) to keep it distinct from the public
/// color-math class — the renderer imports both.
class ColorDefinition {
  final Map<String, Object?> _data;
  List<String>? _values;
  List<String>? _notEqualTo;
  Map<String, num>? _minContrast;

  ColorDefinition(Map<String, Object?> data) : _data = data;

  /// Returns the candidate color values, in definition order, or an empty list
  /// for a color that is calculated from another one.
  List<String> values() => _values ??= List.unmodifiable(
        (_data['values'] as List<Object?>? ?? const []).cast<String>(),
      );

  /// Returns the names of the colors that the resolver should avoid picking,
  /// or an empty list when the field is unset.
  List<String> notEqualTo() => _notEqualTo ??= List.unmodifiable(
        (_data['notEqualTo'] as List<Object?>? ?? const []).cast<String>(),
      );

  /// Returns the name of another color that this one should contrast
  /// against, or `null` when no contrast constraint is defined.
  String? contrastTo() => _data['contrastTo'] as String?;

  /// Returns the minimum contrast ratios this color should keep to other
  /// colors, keyed by their names, or an empty map when the field is unset.
  Map<String, num> minContrast() => _minContrast ??= Map.unmodifiable(
        (_data['minContrast'] as Map<String, Object?>? ?? const {})
            .cast<String, num>(),
      );

  /// Returns the name of the color this one is calculated from, or `null` when
  /// it has a palette of its own.
  String? derivedFrom() => _data['derivedFrom'] as String?;

  /// Returns the name of the color whose lightness a derived color moves to,
  /// or `null` when the target is white or black.
  String? toward() => _data['toward'] as String?;

  /// Returns how far the lightness of a derived color moves to its target, 0
  /// for a color with a palette.
  double lightness() => (_data['lightness'] as num? ?? 0).toDouble();

  /// Returns the factor for the chroma of a derived color, 1 when unset.
  double chroma() => (_data['chroma'] as num? ?? 1).toDouble();
}

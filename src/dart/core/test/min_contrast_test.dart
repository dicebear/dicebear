// The `minContrast` rule of a color group, ported from the JS reference suites.
// These run without the parity fixtures, so they also cover the web platform
// and the split pub.dev repository.
library;

import 'package:dicebear_core/dicebear_core.dart';
import 'package:dicebear_core/src/options.dart';
import 'package:dicebear_core/src/resolver.dart';
import 'package:dicebear_core/src/utils/color.dart';
import 'package:test/test.dart';

const _palette = ['#241d22', '#b48c50', '#f1d792', '#dfb868', '#9b3025'];

Style _styleWith(Map<String, Object?> colors) => Style({
      'canvas': {'width': 100, 'height': 100, 'elements': <Object?>[]},
      'colors': colors,
    });

/// Colors of `hair` over several seeds, as a sorted list of unique values.
List<String> _hairOver(
  Map<String, Object?> colors, [
  Map<String, Object?> options = const {},
]) {
  final style = _styleWith(colors);
  final picked = <String>{};

  for (var i = 0; i < 60; i++) {
    final data = {'seed': 'min-contrast-$i', ...options};

    picked.addAll(Resolver(style, Options(data)).color('hair'));
  }

  return picked.toList()..sort();
}

Map<String, Object?> _hairOnSkin(List<String> skin) => {
      'skin': {'values': skin},
      'hair': {
        'values': _palette,
        'minContrast': {'skin': 1.4},
      },
    };

Map<String, Object?> _hairOnly(Map<String, num> minContrast) => {
      'hair': {'values': _palette, 'minContrast': minContrast},
    };

void main() {
  group('Color.filterMinContrast', () {
    const white = '#ffffff';
    const black = '#000000';

    test('keeps the candidates that reach every minimum, in their order', () {
      const references = [(color: white, ratio: 3), (color: black, ratio: 3)];

      expect(
        Color.filterMinContrast(
          [white, '#808080', black, '#808080'],
          references,
        ),
        ['#808080', '#808080'],
      );
      expect(Color.filterMinContrast([], references), isEmpty);
    });

    test('keeps a candidate that is exactly on the minimum', () {
      expect(
        Color.filterMinContrast([white, black], [(color: white, ratio: 21)]),
        [black],
      );
    });

    test('keeps all candidates without references', () {
      expect(Color.filterMinContrast([white, black], []), [white, black]);
    });

    test('lets the weakest reference decide when none passes', () {
      const references = [(color: white, ratio: 10), (color: black, ratio: 10)];

      expect(
        Color.filterMinContrast(
          ['#333333', '#777777', '#cccccc', '777777'],
          references,
        ),
        ['#777777', '777777'],
      );
    });
  });

  group('Resolver minContrast', () {
    test('picks among the colors that pass', () {
      expect(
        _hairOver(_hairOnSkin(['#f4d7c3'])),
        ['#241d22', '#9b3025', '#b48c50'],
      );
    });

    test('compares against every stop of the reference', () {
      expect(
        _hairOver(
          _hairOnSkin(['#f4d7c3', '#3b2219']),
          {'skinColorFill': 'linear'},
        ),
        ['#9b3025', '#b48c50'],
      );
    });

    test('uses the closest color when none passes', () {
      expect(
        _hairOver(
            _hairOnSkin([
              '#f4d7c3',
            ]),
            {
              'hairColor': ['#f8e0c8', '#ffe8d0'],
            }),
        ['#ffe8d0'],
      );
    });

    test('has no effect when the reference has no colors', () {
      for (final ref in ['background', 'unknown']) {
        expect(_hairOver(_hairOnly({ref: 21})), [..._palette]..sort());
      }
    });

    test('applies to a background set by the user', () {
      expect(
        _hairOver(
          _hairOnly({'background': 4.5}),
          {'backgroundColor': '#f4d7c3'},
        ),
        ['#241d22', '#9b3025'],
      );
    });

    test('requires the minimum of every reference', () {
      for (final minContrast in [
        {'skin': 1.4, 'shirt': 3},
        {'shirt': 3, 'skin': 1.4},
      ]) {
        expect(
          _hairOver({
            'skin': {
              'values': ['#f4d7c3'],
            },
            'shirt': {
              'values': ['#241d22'],
            },
            ..._hairOnly(minContrast),
          }),
          ['#b48c50'],
        );
      }
    });

    test('reports the circular reference over the name that sorts first', () {
      final style = _styleWith({
        'a': {
          'values': ['#000000'],
          'minContrast': {'c': 2, 'b': 2},
        },
        'b': {
          'values': ['#ffffff'],
          'notEqualTo': ['a'],
        },
        'c': {
          'values': ['#ffffff'],
          'notEqualTo': ['a'],
        },
      });
      final resolver = Resolver(style, Options({'seed': 'circular'}));

      // Both: the failed attempt must not leave names on the stack.
      for (final chain in [
        ['a', 'b', 'a'],
        ['b', 'a', 'b'],
      ]) {
        expect(
          () => resolver.color(chain.first),
          throwsA(
            isA<CircularColorReferenceError>()
                .having((e) => e.chain, 'chain', chain),
          ),
        );
      }
    });
  });
}

// Colors that are calculated from another one, ported from the JS reference
// suites. These run without the parity fixtures, so they also cover the web
// platform and the split pub.dev repository.
library;

import 'package:dicebear_core/dicebear_core.dart';
import 'package:dicebear_core/src/options.dart';
import 'package:dicebear_core/src/resolver.dart';
import 'package:dicebear_core/src/utils/color.dart';
import 'package:test/test.dart';

const _own = ['#ff00ff', '#00ffff', '#ffff00', '#808080'];

Style _styleWith(Map<String, Object?> colors) => Style({
      'canvas': {'width': 100, 'height': 100, 'elements': <Object?>[]},
      'colors': colors,
    });

/// A light tone of `icon` that moves toward `ground`.
final _style = _styleWith({
  'ground': {
    'values': ['#def8e8'],
  },
  'icon': {
    'values': ['#a43b38', '#1034b1', '#007956', '#ffd54f'],
  },
  'light': {
    'derivedFrom': 'icon',
    'toward': 'ground',
    'lightness': 0.5,
    'chroma': 0.75,
  },
});

Resolver _resolver(Map<String, Object?> options, [Style? style]) =>
    Resolver(style ?? _style, Options(options));

String _lighter(String color, [String target = '#def8e8']) =>
    Color.derive(color, 0.5, 0.75, target);

void main() {
  group('Color.derive', () {
    test('moves toward white and black', () {
      expect(Color.derive('#a43b38', 0, 1), '#a43b38');
      expect(Color.derive('#a43b38', 0.5, 1), '#fa8880');
      expect(Color.derive('#a43b38', -0.4, 1), '#5d0008');
      expect(Color.derive('#ffff00', 1, 2), '#ffffff');
      expect(Color.derive('#ffff00', -1, 2), '#000000');
    });

    test('reduces the chroma instead of clipping a channel', () {
      // Clipping would give #398cff, #ff6954 and #42ff3b.
      expect(Color.derive('#0000ff', 0.5, 1), '#79a4ff');
      expect(Color.derive('#ff0000', 0.5, 1), '#ffa89b');
      expect(Color.derive('#00ff00', 0.5, 1), '#b7ffb0');
    });

    test('carries only the alpha channel of the color over', () {
      expect(Color.derive('#a43b3880', 0.5, 1), '#fa888080');
      expect(Color.derive('#a43b3880', 1, 1), '#ffffff80');
      expect(Color.derive('#a43b3880', -1, 1), '#00000080');
      expect(Color.derive('0AF8', 0, 1), '#00aaff88');
      expect(
        Color.derive('#a43b38', 0.5, 1, '#1a1a2e00'),
        Color.derive('#a43b38', 0.5, 1, '#1a1a2e'),
      );
    });
  });

  group('Resolver derivedFrom', () {
    test('follows the color its source resolves to', () {
      final seen = <String>{};

      for (var i = 0; i < 40; i++) {
        final resolver = _resolver({'seed': 'derived-$i'});
        // Asked for first, so the derived color has to resolve its source.
        final light = resolver.color('light');
        final icon = resolver.color('icon');

        expect(light, [_lighter(icon.single)]);
        seen.add(icon.single);
      }

      expect(seen, hasLength(4));
    });

    test('follows colors the user sets', () {
      final options = {'iconColor': '#61206f', 'groundColor': '#111111'};

      expect(
        _resolver(options).color('light'),
        [_lighter('#61206f', '#111111')],
      );
      expect(
        _resolver({...options, 'groundColor': <String>[]}).color('light'),
        [_lighter('#61206f', '#ffffff')],
        reason: 'white is the target without a color',
      );
      expect(
        _resolver({
          ...options,
          'groundColor': ['#1a1a2e', '#def8e8'],
          'groundColorFill': 'linear',
          'groundColorOrder': 'fixed',
        }).color('light'),
        [_lighter('#61206f', '#1a1a2e')],
        reason: 'the first stop of a gradient is the target',
      );
      expect(
        _resolver({'iconColor': <String>[]}).color('light'),
        isEmpty,
      );
    });

    test('takes over the gradient of its source', () {
      final resolver = _resolver({
        'seed': 'gradient',
        'iconColorFill': 'radial',
        'iconColorFillStops': 3,
        'iconColorAngle': [10, 80],
      });

      expect(resolver.color('light'), hasLength(3));
      expect(
        resolver.color('light'),
        [for (final stop in resolver.color('icon')) _lighter(stop)],
      );
      expect(resolver.colorFill('light'), 'radial');
      expect(resolver.colorAngle('light'), resolver.colorAngle('icon'));
      expect(resolver.colorAngle('light'), isNot(0));
    });

    test('prefers its own options over those of its source', () {
      final resolver = _resolver({
        'iconColorFill': 'linear',
        'iconColorFillStops': 4,
        'iconColorAngle': 45,
        'lightColorFill': 'radial',
        'lightColorFillStops': 2,
        'lightColorAngle': 90,
      });

      expect(
        resolver.color('light'),
        [for (final stop in resolver.color('icon').take(2)) _lighter(stop)],
      );
      expect(resolver.colorFill('light'), 'radial');
      expect(resolver.colorAngle('light'), 90);
    });

    test('uses only the first stop with a solid fill of its own', () {
      final resolver = _resolver({
        'iconColorFill': 'linear',
        'lightColorFill': 'solid',
      });

      expect(resolver.color('icon'), hasLength(2));
      expect(
        resolver.color('light'),
        [_lighter(resolver.color('icon').first)],
      );
    });

    test('behaves like an ordinary color with colors of its own', () {
      final plain = _styleWith({
        'light': {'values': _own},
      });

      for (var i = 0; i < 40; i++) {
        expect(
          _resolver({'seed': 'own-$i', 'lightColor': _own}).color('light'),
          _resolver({'seed': 'own-$i'}, plain).color('light'),
        );
      }
    });

    test('keeps the order and stops of its source with colors of its own', () {
      final resolver = _resolver({
        'lightColor': _own,
        'iconColorFill': 'linear',
        'iconColorFillStops': 3,
        'iconColorOrder': 'fixed',
      });

      expect(resolver.color('light'), _own.take(3));
    });

    test('reports a constraint that leads back to it', () {
      final style = _styleWith({
        'a': {'derivedFrom': 'b', 'lightness': 0.5},
        'b': {
          'values': ['#ffffff', '#000000'],
          'minContrast': {'a': 2},
        },
      });

      expect(
        () => _resolver({}, style).color('a'),
        throwsA(
          isA<CircularColorReferenceError>()
              .having((e) => e.chain, 'chain', ['a', 'b', 'a']),
        ),
      );
    });
  });
}

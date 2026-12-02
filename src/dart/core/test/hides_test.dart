// Component hiding through a variant's `hides` list, ported from the
// `component hiding` blocks of the JS reference suites (Style.test.js and
// Resolver.test.js). These run without the parity fixtures, so they also cover
// the web platform and the split pub.dev repository.
library;

import 'package:dicebear_core/dicebear_core.dart';
import 'package:dicebear_core/src/options.dart';
import 'package:dicebear_core/src/resolver.dart';
import 'package:dicebear_core/src/style.dart' show unvalidatedStyle;
import 'package:test/test.dart';

const _rect = {
  'type': 'element',
  'name': 'rect',
  'attributes': {'width': '10', 'height': '10'},
};

Map<String, Object?> _component(Map<String, Object?> variants) =>
    {'width': 10, 'height': 10, 'variants': variants};

Map<String, Object?> _hat(List<String> hides) => _component({
      'hood': {
        'elements': [_rect],
        'hides': hides,
      },
      'none': {
        'elements': [_rect],
      },
    });

final _beard = _component({
  'full': {
    'elements': [_rect],
  },
});

Resolver _resolver(Style style, Map<String, Object?> options) =>
    Resolver(style, Options(options));

void main() {
  group('Style component hiding', () {
    Map<String, Object?> styleWith(Map<String, Object?> components) => {
          'canvas': {
            'width': 10,
            'height': 10,
            'elements': [
              for (final name in components.keys)
                {'type': 'component', 'name': name},
            ],
          },
          'components': components,
        };

    void rejects(
      Map<String, Object?> components,
      String instancePath,
      String message,
    ) {
      expect(
        () => Style(styleWith(components)),
        throwsA(isA<StyleValidationError>().having(
          (error) => error.details.any(
            (detail) =>
                detail.instancePath == instancePath &&
                detail.message == message,
          ),
          'a detail at $instancePath with message $message',
          isTrue,
        )),
      );
    }

    List<List<Object>> hiders(Style style, String name) => [
          for (final hider in style.hidersOf(name))
            [hider.component, hider.variants.toList()],
        ];

    test('indexes the hiding variants of each component', () {
      final style = Style(styleWith({
        'hat': _hat(['beard']),
        'beard': _beard
      }));

      expect(hiders(style, 'beard'), [
        [
          'hat',
          ['hood']
        ],
      ]);
      expect(hiders(style, 'hat'), isEmpty);
    });

    test('reaches the aliases of a base component', () {
      final style = Style(styleWith({
        'hat': _hat(['beard']),
        'beard': _beard,
        'beardEcho': {'extends': 'beard'},
      }));

      expect(hiders(style, 'beardEcho'), [
        [
          'hat',
          ['hood']
        ],
      ]);
    });

    test('reaches only the alias an alias name names', () {
      final style = Style(styleWith({
        'hat': _hat(['beardEcho']),
        'beard': _beard,
        'beardEcho': {'extends': 'beard'},
      }));

      expect(hiders(style, 'beard'), isEmpty);
      expect(hiders(style, 'beardEcho'), [
        [
          'hat',
          ['hood']
        ],
      ]);
    });

    test('lets an alias of the hiding component hide too', () {
      final style = Style(styleWith({
        'hat': _hat(['beard']),
        'hatTwin': {'extends': 'hat'},
        'beard': _beard,
      }));

      expect(hiders(style, 'beard'), [
        [
          'hat',
          ['hood']
        ],
        [
          'hatTwin',
          ['hood']
        ],
      ]);
    });

    test('rejects an unknown component', () {
      rejects(
        {
          'hat': _hat(['moustache']),
          'beard': _beard
        },
        '/components/hat/variants/hood/hides/0',
        'references unknown component "moustache"',
      );
    });

    test('rejects hiding its own component', () {
      rejects(
        {
          'hat': _hat(['hat']),
          'beard': _beard
        },
        '/components/hat/variants/hood/hides/0',
        'hides "hat", a component of its own',
      );
    });

    test('rejects hiding its own component through an alias', () {
      rejects(
        {
          'hat': _hat(['hatTwin']),
          'hatTwin': {'extends': 'hat'},
          'beard': _beard,
        },
        '/components/hat/variants/hood/hides/0',
        'hides "hatTwin", a component of its own',
      );
    });

    test('rejects a chain at both ends', () {
      final components = {
        'hat': _hat(['beard']),
        'beard': _component({
          'full': {
            'elements': [_rect],
            'hides': ['mouth'],
          },
        }),
        'mouth': _component({
          'open': {
            'elements': [_rect],
          },
        }),
      };

      rejects(
        components,
        '/components/hat/variants/hood/hides/0',
        'hides "beard", which hides components itself — chains are not allowed',
      );
      rejects(
        components,
        '/components/beard/variants/full/hides/0',
        'belongs to "beard", which is hidden itself — chains are not allowed',
      );
    });

    test('rejects a chain through an alias', () {
      rejects(
        {
          'hat': _hat(['beardEcho']),
          'beard': _component({
            'full': {
              'elements': [_rect],
              'hides': ['mouth'],
            },
          }),
          'beardEcho': {'extends': 'beard'},
          'mouth': _component({
            'open': {
              'elements': [_rect],
            },
          }),
        },
        '/components/hat/variants/hood/hides/0',
        'hides "beardEcho", which hides components itself — chains are not '
            'allowed',
      );
    });

    test('collects every error before it throws', () {
      expect(
        () => Style(styleWith({
          'hat': _component({
            'hood': {
              'elements': [_rect],
              'hides': ['moustache', 'hat'],
            },
          }),
          'beard': _beard,
        })),
        throwsA(isA<StyleValidationError>().having(
          (error) => [
            for (final detail in error.details)
              (detail.instancePath, detail.message),
          ],
          'details',
          [
            (
              '/components/hat/variants/hood/hides/0',
              'references unknown component "moustache"',
            ),
            (
              '/components/hat/variants/hood/hides/1',
              'hides "hat", a component of its own',
            ),
          ],
        )),
      );
    });

    test('accepts several components hiding the same one', () {
      final style = Style(styleWith({
        'hat': _hat(['beard']),
        'scarf': _hat(['beard']),
        'beard': _beard,
      }));

      expect(style.hidersOf('beard'), hasLength(2));
    });
  });

  group('Resolver component hiding', () {
    Map<String, Object?> definition([
      List<String> hides = const ['beard'],
      Map<String, Object?> more = const {},
    ]) =>
        {
          'canvas': {'width': 10, 'height': 10, 'elements': <Object?>[]},
          'components': {
            'hat': _hat(hides),
            'beard': _component({
              'full': {
                'elements': [_rect],
              },
              'short': {
                'elements': [_rect],
              },
            }),
            ...more,
          },
        };

    final seeds = [for (var i = 0; i < 40; i++) 'hide-$i'];
    final hiding = Style(definition());
    final plain = Style({
      ...definition(),
      'components': {
        ...definition()['components'] as Map<String, Object?>,
        'hat': _component({
          'hood': {
            'elements': [_rect],
          },
          'none': {
            'elements': [_rect],
          },
        }),
      },
    });

    test('hides a component while the hiding variant is picked', () {
      final picks = <String?>{};

      for (final seed in seeds) {
        final resolver = _resolver(hiding, {'seed': seed});
        final hat = resolver.variant('hat');

        picks.add(hat);
        expect(resolver.variant('beard') == null, hat == 'hood',
            reason: 'seed $seed');
      }

      expect(picks, unorderedEquals(['hood', 'none']));
    });

    test('changes no other pick', () {
      for (final seed in seeds) {
        final a = _resolver(hiding, {'seed': seed});
        final b = _resolver(plain, {'seed': seed});

        expect(a.variant('hat'), b.variant('hat'), reason: 'seed $seed');

        if (a.variant('hat') != 'hood') {
          expect(a.variant('beard'), b.variant('beard'), reason: 'seed $seed');
        }
      }
    });

    test('does not depend on which component is resolved first', () {
      for (final seed in seeds) {
        final first = _resolver(hiding, {'seed': seed});
        final second = _resolver(hiding, {'seed': seed});
        final beard = first.variant('beard');

        second.variant('hat');
        expect(second.variant('beard'), beard, reason: 'seed $seed');
      }
    });

    test('wins over the probability and variant options', () {
      final resolver = _resolver(hiding, {
        'seed': 'hide-options',
        'hatVariant': 'hood',
        'beardProbability': 100,
        'beardVariant': 'full',
      });

      expect(resolver.variant('beard'), isNull);
    });

    test('hides nothing while the hiding component is invisible', () {
      final resolver = _resolver(hiding, {
        'seed': 'hide-invisible',
        'hatVariant': 'hood',
        'hatProbability': 0,
      });

      expect(resolver.variant('hat'), isNull);
      expect(resolver.variant('beard'), isNotNull);
    });

    test('hides the aliases of a base component', () {
      final style = Style(definition([
        'beard'
      ], {
        'beardEcho': {'extends': 'beard'},
      }));
      final resolver =
          _resolver(style, {'seed': 'hide-alias', 'hatVariant': 'hood'});

      expect(resolver.variant('beard'), isNull);
      expect(resolver.variant('beardEcho'), isNull);
    });

    test('hides only the alias an alias name names', () {
      final style = Style(definition([
        'beardEcho'
      ], {
        'beardEcho': {'extends': 'beard'},
      }));
      final resolver =
          _resolver(style, {'seed': 'hide-alias', 'hatVariant': 'hood'});

      expect(resolver.variant('beard'), isNotNull);
      expect(resolver.variant('beardEcho'), isNull);
    });

    test('hides through an alias of the hiding component', () {
      final style = Style(definition([
        'beard'
      ], {
        'hatTwin': {'extends': 'hat'},
      }));

      for (final seed in seeds) {
        final resolver = _resolver(style, {'seed': seed});
        final hidden = resolver.variant('hat') == 'hood' ||
            resolver.variant('hatTwin') == 'hood';

        expect(resolver.variant('beard') == null, hidden, reason: 'seed $seed');
      }
    });

    test('leaves the hidden component out of the resolved snapshot', () {
      final resolver =
          _resolver(hiding, {'seed': 'hide-snapshot', 'hatVariant': 'hood'});

      resolver.variant('beard');
      expect(resolver.resolved()['beardVariant'], isNull);

      final avatar = Avatar(hiding, {
        'seed': 'hide-snapshot',
        'hatVariant': 'hood',
      });

      expect(avatar.toJson()['options'], isNot(contains('beardVariant')));
    });

    test('ends a cycle a style built without validation lets through', () {
      final style = unvalidatedStyle({
        'canvas': {'width': 10, 'height': 10, 'elements': <Object?>[]},
        'components': {
          'a': _component({
            'on': {
              'elements': [_rect],
              'hides': ['b'],
            },
          }),
          'b': _component({
            'on': {
              'elements': [_rect],
              'hides': ['a'],
            },
          }),
        },
      });

      expect(() => Style(style.definition()),
          throwsA(isA<StyleValidationError>()));

      final resolver = _resolver(style, {'seed': 'hide-cycle'});
      final picks = [resolver.variant('a'), resolver.variant('b')];

      expect(picks.where((pick) => pick != null), hasLength(1));
      expect([resolver.variant('a'), resolver.variant('b')], picks);
    });
  });
}

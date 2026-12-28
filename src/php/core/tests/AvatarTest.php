<?php

declare(strict_types=1);

namespace DiceBear\Tests;

use DiceBear\Avatar;
use DiceBear\Error\OptionsValidationError;
use DiceBear\Style;
use PHPUnit\Framework\TestCase;

class AvatarTest extends TestCase
{
    private static function minimalStyleData(): array
    {
        return ['canvas' => ['width' => 100, 'height' => 100, 'elements' => []]];
    }

    // constructor

    public function testAcceptsStyleInstanceAndRawOptions(): void
    {
        $style = new Style(self::minimalStyleData());
        $avatar = new Avatar($style, ['seed' => 'test']);
        $this->assertInstanceOf(Avatar::class, $avatar);
    }

    public function testRejectsARawDefinitionArray(): void
    {
        $this->expectException(\TypeError::class);
        new Avatar(self::minimalStyleData(), ['seed' => 'test']);
    }

    public function testAcceptsRawOptions(): void
    {
        $avatar = new Avatar(new Style(self::minimalStyleData()), ['seed' => 'test']);
        $this->assertInstanceOf(Avatar::class, $avatar);
    }

    public function testWorksWithoutOptions(): void
    {
        $style = new Style(self::minimalStyleData());
        $avatar = new Avatar($style);
        $this->assertInstanceOf(Avatar::class, $avatar);
    }

    // names in the options

    /** @return list<string> */
    private static function nameErrors(array $options): array
    {
        $style = new Style([
            ...self::minimalStyleData(),
            'components' => [
                'eyes' => [
                    'width' => 10,
                    'height' => 10,
                    'variants' => ['open' => ['elements' => []], 'closed' => ['elements' => []]],
                ],
                'eyesRight' => ['extends' => 'eyes'],
            ],
            'colors' => ['hair' => ['values' => ['#000000']]],
        ]);

        try {
            new Avatar($style, $options);
        } catch (OptionsValidationError $e) {
            return array_map(static fn (array $d) => "{$d['instancePath']} {$d['message']}", $e->details);
        }

        return [];
    }

    public function testNamesTheOptionAndTheUnknownVariant(): void
    {
        $this->assertSame(
            ['/eyesVariant references unknown variant "nope"'],
            self::nameErrors(['eyesVariant' => 'nope']),
        );
        $this->assertSame(
            ['/eyesVariant/1 references unknown variant "nope"'],
            self::nameErrors(['eyesVariant' => ['open', 'nope']]),
        );
        $this->assertSame(
            ['/eyesVariant/nope references unknown variant "nope"'],
            self::nameErrors(['eyesVariant' => ['open' => 1, 'nope' => 0]]),
        );
    }

    public function testListsEveryUnknownNameInOneError(): void
    {
        $this->assertSame(
            [
                '/eyesVariant/0 references unknown variant "nope"',
                '/noseProbability references unknown component "nose"',
                '/eyesRightProbability references alias "eyesRight" — use "eyesProbability" instead',
                '/skinColor references unknown color "skin"',
            ],
            self::nameErrors([
                'eyesVariant' => ['nope'],
                'noseProbability' => 50,
                'eyesRightProbability' => 50,
                'skinColor' => '#ffffff',
            ]),
        );
    }

    // toString

    public function testToStringReturnsString(): void
    {
        $style = new Style(self::minimalStyleData());
        $avatar = new Avatar($style, ['seed' => 'test']);
        $this->assertIsString($avatar->toString());
    }

    // toJSON

    public function testToJsonReturnsObjectWithSvgAndOptions(): void
    {
        $style = new Style(self::minimalStyleData());
        $avatar = new Avatar($style, ['seed' => 'test']);
        $json = $avatar->toJSON();

        $this->assertIsString($json['svg']);
        $this->assertIsArray($json['options']);
    }

    public function testToJsonConsistentWithToString(): void
    {
        $style = new Style(self::minimalStyleData());
        $avatar = new Avatar($style, ['seed' => 'test']);

        $this->assertSame($avatar->toJSON()['svg'], $avatar->toString());
    }

    public function testToJsonReturnsDeepCopyOfOptions(): void
    {
        $style = new Style(self::minimalStyleData());
        $avatar = new Avatar($style, ['seed' => 'test']);

        $json1 = $avatar->toJSON();
        $json2 = $avatar->toJSON();
        $json1['options']['injected'] = 'modified';

        $this->assertArrayNotHasKey('injected', $json2['options']);
    }

    public function testToJsonDoesNotIncludeSeed(): void
    {
        $style = new Style(self::minimalStyleData());
        $avatar = new Avatar($style, ['seed' => 'test']);

        $this->assertArrayNotHasKey('seed', $avatar->toJSON()['options']);
    }

    // toDataUri

    public function testToDataUriReturnsDataUri(): void
    {
        $style = new Style(self::minimalStyleData());
        $avatar = new Avatar($style, ['seed' => 'test']);

        $this->assertStringStartsWith('data:image/svg+xml;charset=utf-8,', $avatar->toDataUri());
    }

    public function testToDataUriContainsEncodedSvg(): void
    {
        $style = new Style(self::minimalStyleData());
        $avatar = new Avatar($style, ['seed' => 'test']);

        // The exact byte-level encoding (JS encodeURIComponent) is pinned by
        // the parity fixtures; here only the round-trip is asserted.
        $payload = substr($avatar->toDataUri(), strlen('data:image/svg+xml;charset=utf-8,'));
        $this->assertSame($avatar->toString(), rawurldecode($payload));
    }

    public function testAcceptsAWholeNumberSizeGivenAsFloat(): void
    {
        $style = new Style([
            'canvas' => ['width' => 10, 'height' => 10, 'elements' => []],
        ]);

        $this->assertSame(
            (string) new Avatar($style, ['size' => 64]),
            (string) new Avatar($style, ['size' => 64.0]),
        );
    }
}

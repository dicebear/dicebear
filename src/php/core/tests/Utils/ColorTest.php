<?php

declare(strict_types=1);

namespace DiceBear\Tests\Utils;

use DiceBear\Utils\Color;
use PHPUnit\Framework\TestCase;

class ColorTest extends TestCase
{
    // toRgbHex

    public function testToRgbHexNormalizes6Digit(): void
    {
        $this->assertSame('#ff0000', Color::toRgbHex('#ff0000'));
    }

    public function testToRgbHexNormalizes3Digit(): void
    {
        $this->assertSame('#ff0000', Color::toRgbHex('#f00'));
    }

    public function testToRgbHexStripsAlpha4Digit(): void
    {
        $this->assertSame('#ff0000', Color::toRgbHex('#f008'));
    }

    public function testToRgbHexStripsAlpha8Digit(): void
    {
        $this->assertSame('#ff0000', Color::toRgbHex('#ff000080'));
    }

    public function testToRgbHexLowercases(): void
    {
        $this->assertSame('#ff0000', Color::toRgbHex('#FF0000'));
        $this->assertSame('#ff0000', Color::toRgbHex('#F00'));
    }

    public function testToRgbHexHandlesMissingPrefix(): void
    {
        $this->assertSame('#ff0000', Color::toRgbHex('ff0000'));
        $this->assertSame('#ff0000', Color::toRgbHex('f00'));
    }

    // parseHex

    public function testParseHex6Digit(): void
    {
        $this->assertSame([255, 0, 0], Color::parseHex('#ff0000'));
        $this->assertSame([0, 255, 0], Color::parseHex('#00ff00'));
        $this->assertSame([0, 0, 255], Color::parseHex('#0000ff'));
    }

    public function testParseHex3Digit(): void
    {
        $this->assertSame([255, 0, 0], Color::parseHex('#f00'));
        $this->assertSame([255, 255, 255], Color::parseHex('#fff'));
    }

    public function testParseHex4Digit(): void
    {
        $this->assertSame([255, 0, 0], Color::parseHex('#f008'));
    }

    public function testParseHex8Digit(): void
    {
        $this->assertSame([255, 0, 0], Color::parseHex('#ff000080'));
    }

    public function testParseHexCaseInsensitive(): void
    {
        $this->assertSame([255, 0, 0], Color::parseHex('#FF0000'));
    }

    // luminance

    public function testLuminanceBlackIsZero(): void
    {
        $this->assertSame(0.0, Color::luminance('#000000'));
    }

    public function testLuminanceWhiteIsOne(): void
    {
        $this->assertSame(1.0, Color::luminance('#ffffff'));
    }

    public function testLuminanceMidGray(): void
    {
        $lum = Color::luminance('#808080');

        $this->assertGreaterThan(0.2, $lum);
        $this->assertLessThan(0.25, $lum);
    }

    public function testLuminance3DigitHex(): void
    {
        $this->assertSame(0.0, Color::luminance('#000'));
        $this->assertSame(1.0, Color::luminance('#fff'));
    }

    // sortByContrast

    public function testSortByContrastDescending(): void
    {
        $result = Color::sortByContrast(['#ffffff', '#808080', '#000000'], '#ffffff');

        $this->assertSame('#000000', $result[0]);
        $this->assertSame('#ffffff', $result[2]);
    }

    public function testSortByContrastColoredReference(): void
    {
        $result = Color::sortByContrast(['#000000', '#ffffff'], '#f0c8a0');

        $this->assertSame('#000000', $result[0]);
    }

    public function testSortByContrastPreservesLength(): void
    {
        $result = Color::sortByContrast(['#ff0000', '#00ff00', '#0000ff'], '#ffffff');

        $this->assertCount(3, $result);
    }

    // filterNotEqualTo

    public function testFilterExactMatches(): void
    {
        $result = Color::filterNotEqualTo(['#ff0000', '#00ff00', '#0000ff'], ['#ff0000']);

        $this->assertSame(['#00ff00', '#0000ff'], $result);
    }

    public function testFilterCaseInsensitive(): void
    {
        $result = Color::filterNotEqualTo(['#ff0000', '#00ff00'], ['#FF0000']);

        $this->assertSame(['#00ff00'], $result);
    }

    public function testFilterMatchesShortAndLongHex(): void
    {
        $result = Color::filterNotEqualTo(['#ff0000', '#00ff00'], ['#f00']);

        $this->assertSame(['#00ff00'], $result);
    }

    public function testFilterKeepsAllWhenWouldEmpty(): void
    {
        $result = Color::filterNotEqualTo(['#ff0000'], ['#ff0000']);

        $this->assertSame(['#ff0000'], $result);
    }

    public function testFilterMultipleExclusions(): void
    {
        $result = Color::filterNotEqualTo(['#ff0000', '#00ff00', '#0000ff'], ['#ff0000', '#0000ff']);

        $this->assertSame(['#00ff00'], $result);
    }

    // filterMinContrast

    public function testMinContrastKeepsPassingCandidatesInOrder(): void
    {
        $result = Color::filterMinContrast(
            ['#ffffff', '#222222', '#eeeeee', '#111111', '#222222'],
            [['color' => '#ffffff', 'ratio' => 3]],
        );

        $this->assertSame(['#222222', '#111111', '#222222'], $result);
    }

    public function testMinContrastKeepsCandidateExactlyOnTheMinimum(): void
    {
        $result = Color::filterMinContrast(['#ffffff', '#000000'], [['color' => '#ffffff', 'ratio' => 21]]);

        $this->assertSame(['#000000'], $result);
    }

    public function testMinContrastKeepsTheClosestCandidatesWhenNonePasses(): void
    {
        $result = Color::filterMinContrast(
            ['#dddddd', '#bbbbbb', '#eeeeee', 'bbbbbb'],
            [['color' => '#ffffff', 'ratio' => 3]],
        );

        $this->assertSame(['#bbbbbb', 'bbbbbb'], $result);
    }

    public function testMinContrastLetsTheWeakestReferenceDecideWhenNonePasses(): void
    {
        $result = Color::filterMinContrast(
            ['#333333', '#777777', '#cccccc'],
            [['color' => '#ffffff', 'ratio' => 10], ['color' => '#000000', 'ratio' => 10]],
        );

        $this->assertSame(['#777777'], $result);
    }

    public function testMinContrastKeepsAllWithoutReferences(): void
    {
        $this->assertSame(['#ff0000', '#00ff00'], Color::filterMinContrast(['#ff0000', '#00ff00'], []));
        $this->assertSame([], Color::filterMinContrast([], [['color' => '#ffffff', 'ratio' => 3]]));
    }

    // derive

    public function testDeriveReturnsTheColorItselfWithoutAChange(): void
    {
        foreach (['#a43b38', '#000001', '#fffffe', '#00ff00'] as $color) {
            $this->assertSame($color, Color::derive($color, 0, 1));
        }
    }

    public function testDeriveMovesTowardWhiteAndBlack(): void
    {
        $this->assertSame('#fa8880', Color::derive('#a43b38', 0.5, 1));
        $this->assertSame('#5d0008', Color::derive('#a43b38', -0.4, 1));
    }

    public function testDeriveReturnsPureWhiteAndBlackAtTheEnds(): void
    {
        foreach (['#a43b38', '#ffff00', '#000000', '#ffffff'] as $color) {
            $this->assertSame('#ffffff', Color::derive($color, 1, 2));
            $this->assertSame('#000000', Color::derive($color, -1, 2));
        }
    }

    public function testDeriveReducesTheChromaInsteadOfClippingAChannel(): void
    {
        // Clipping would give #398cff, #ff6954 and #42ff3b.
        $this->assertSame('#79a4ff', Color::derive('#0000ff', 0.5, 1));
        $this->assertSame('#ffa89b', Color::derive('#ff0000', 0.5, 1));
        $this->assertSame('#b7ffb0', Color::derive('#00ff00', 0.5, 1));
    }

    public function testDeriveCarriesOnlyTheAlphaChannelOfTheColorOver(): void
    {
        $this->assertSame('#fa888080', Color::derive('#a43b3880', 0.5, 1));
        $this->assertSame('#ffffff80', Color::derive('#a43b3880', 1, 1));
        $this->assertSame('#00000080', Color::derive('#a43b3880', -1, 1));
        $this->assertSame(
            Color::derive('#a43b38', 0.5, 1, '#1a1a2e'),
            Color::derive('#a43b38', 0.5, 1, '#1a1a2e00'),
        );
    }

    public function testDeriveAcceptsShortUppercaseAndUnprefixedValues(): void
    {
        $this->assertSame('#00aaff', Color::derive('0AF', 0, 1));
        $this->assertSame('#00aaff88', Color::derive('#0af8', 0, 1));
    }
}

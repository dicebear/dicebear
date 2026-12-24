using System.Text.Json.Nodes;
using DiceBear.Internal;
using Xunit;

namespace DiceBear.Tests;

/// <summary>
/// Colors that are calculated from another one. The behaviors mirror the other
/// ports' suites, so a change in one port is visible as a gap in the others.
/// </summary>
public class DerivedColorTests
{
    private const string Own = """["#ff00ff", "#00ffff", "#ffff00", "#808080"]""";

    /// <summary>
    /// A light tone of <c>icon</c> that moves toward <c>ground</c>.
    /// </summary>
    private static readonly Style Derived = StyleWith("""
        {
          "ground": { "values": ["#def8e8"] },
          "icon": { "values": ["#a43b38", "#1034b1", "#007956", "#ffd54f"] },
          "light": { "derivedFrom": "icon", "toward": "ground", "lightness": 0.5, "chroma": 0.75 }
        }
        """);

    [Theory]
    [InlineData("#a43b38", 0, 1, "#a43b38")]
    [InlineData("#a43b38", 0.5, 1, "#fa8880")]
    [InlineData("#a43b38", -0.4, 1, "#5d0008")]
    [InlineData("#ffff00", 1, 2, "#ffffff")]
    [InlineData("#ffff00", -1, 2, "#000000")]
    [InlineData("#a43b3880", 0.5, 1, "#fa888080")]
    [InlineData("#a43b3880", 1, 1, "#ffffff80")]
    [InlineData("#a43b3880", -1, 1, "#00000080")]
    [InlineData("0AF8", 0, 1, "#00aaff88")]
    public void MovesTowardWhiteAndBlackAndKeepsTheAlphaChannel(
        string color, double lightness, double chroma, string expected) =>
        Assert.Equal(expected, Color.Derive(color, lightness, chroma));

    // Clipping would give #398cff, #ff6954 and #42ff3b.
    [Theory]
    [InlineData("#0000ff", "#79a4ff")]
    [InlineData("#ff0000", "#ffa89b")]
    [InlineData("#00ff00", "#b7ffb0")]
    public void ReducesTheChromaInsteadOfClippingAChannel(string color, string expected) =>
        Assert.Equal(expected, Color.Derive(color, 0.5, 1));

    [Fact]
    public void IgnoresTheAlphaChannelOfTheTarget() =>
        Assert.Equal(
            Color.Derive("#a43b38", 0.5, 1, "#1a1a2e"),
            Color.Derive("#a43b38", 0.5, 1, "#1a1a2e00"));

    [Fact]
    public void FollowsTheColorItsSourceResolvesTo()
    {
        var seen = new HashSet<string>();

        for (var i = 0; i < 40; i++)
        {
            var resolver = ResolverFor($$"""{ "seed": "derived-{{i}}" }""");

            // Asked for first, so the derived color has to resolve its source.
            var light = resolver.Color("light");
            var icon = resolver.Color("icon");

            Assert.Equal(new[] { Lighter(icon[0]) }, light);
            seen.Add(icon[0]);
        }

        Assert.Equal(4, seen.Count);
    }

    // Without a color for the target it moves toward white, and a gradient
    // counts with its first stop.
    [Theory]
    [InlineData("\"#111111\"", "#111111")]
    [InlineData("[]", "#ffffff")]
    [InlineData("[\"#1a1a2e\", \"#def8e8\"]", "#1a1a2e")]
    public void FollowsColorsTheUserSets(string ground, string target) =>
        Assert.Equal(
            new[] { Lighter("#61206f", target) },
            ResolverFor($$"""
                {
                  "iconColor": "#61206f",
                  "groundColor": {{ground}},
                  "groundColorFill": "linear",
                  "groundColorOrder": "fixed"
                }
                """).Color("light"));

    [Fact]
    public void HasNoColorWhenTheSourceHasNone() =>
        Assert.Empty(ResolverFor("""{ "iconColor": [] }""").Color("light"));

    [Fact]
    public void TakesOverTheGradientOfItsSource()
    {
        var resolver = ResolverFor("""
            {
              "seed": "gradient",
              "iconColorFill": "radial",
              "iconColorFillStops": 3,
              "iconColorAngle": [10, 80]
            }
            """);

        Assert.Equal(3, resolver.Color("light").Count);
        Assert.Equal(resolver.Color("icon").Select(stop => Lighter(stop)), resolver.Color("light"));
        Assert.Equal("radial", resolver.ColorFill("light"));
        Assert.Equal(resolver.ColorAngle("icon"), resolver.ColorAngle("light"));
        Assert.NotEqual(0, resolver.ColorAngle("light"));
    }

    [Fact]
    public void PrefersItsOwnOptionsOverThoseOfItsSource()
    {
        var resolver = ResolverFor("""
            {
              "iconColorFill": "linear",
              "iconColorFillStops": 4,
              "iconColorAngle": 45,
              "lightColorFill": "radial",
              "lightColorFillStops": 2,
              "lightColorAngle": 90
            }
            """);

        Assert.Equal(resolver.Color("icon").Take(2).Select(stop => Lighter(stop)), resolver.Color("light"));
        Assert.Equal("radial", resolver.ColorFill("light"));
        Assert.Equal(90, resolver.ColorAngle("light"));
    }

    [Fact]
    public void UsesOnlyTheFirstStopWithASolidFillOfItsOwn()
    {
        var resolver = ResolverFor("""{ "iconColorFill": "linear", "lightColorFill": "solid" }""");

        Assert.Equal(2, resolver.Color("icon").Count);
        Assert.Equal(new[] { Lighter(resolver.Color("icon")[0]) }, resolver.Color("light"));
    }

    [Fact]
    public void BehavesLikeAnOrdinaryColorWithColorsOfItsOwn()
    {
        var plain = StyleWith($$"""{ "light": { "values": {{Own}} } }""");

        for (var i = 0; i < 40; i++)
        {
            Assert.Equal(
                ResolverFor($$"""{ "seed": "own-{{i}}" }""", plain).Color("light"),
                ResolverFor($$"""{ "seed": "own-{{i}}", "lightColor": {{Own}} }""").Color("light"));
        }
    }

    [Fact]
    public void KeepsTheOrderAndStopsOfItsSourceWithColorsOfItsOwn() =>
        Assert.Equal(
            new[] { "#ff00ff", "#00ffff", "#ffff00" },
            ResolverFor($$"""
                {
                  "lightColor": {{Own}},
                  "iconColorFill": "linear",
                  "iconColorFillStops": 3,
                  "iconColorOrder": "fixed"
                }
                """).Color("light"));

    [Fact]
    public void ReportsAConstraintThatLeadsBackToIt()
    {
        var style = StyleWith("""
            {
              "a": { "derivedFrom": "b", "lightness": 0.5 },
              "b": { "values": ["#ffffff", "#000000"], "minContrast": { "a": 2 } }
            }
            """);

        var exception = Assert.Throws<CircularColorReferenceException>(
            () => ResolverFor("{}", style).Color("a"));

        Assert.Equal(new[] { "a", "b", "a" }, exception.Chain);
    }

    private static Resolver ResolverFor(string options, Style? style = null) =>
        new(style ?? Derived, new Options(JsonNode.Parse(options)!.AsObject()));

    private static string Lighter(string color, string target = "#def8e8") =>
        Color.Derive(color, 0.5, 0.75, target);

    private static Style StyleWith(string colors) =>
        Style.Parse("{\"canvas\":{\"width\":100,\"height\":100,\"elements\":[]},\"colors\":" + colors + "}");
}

using System.Text.Json.Nodes;
using DiceBear.Internal;
using Xunit;

namespace DiceBear.Tests;

/// <summary>
/// The <c>minContrast</c> rule of a color group. The behaviors mirror the other
/// ports' suites, so a change in one port is visible as a gap in the others.
/// </summary>
public class MinContrastTests
{
    private const string Palette = """["#241d22", "#b48c50", "#f1d792", "#dfb868", "#9b3025"]""";

    private static readonly string[] SortedPalette =
        { "#241d22", "#9b3025", "#b48c50", "#dfb868", "#f1d792" };

    [Fact]
    public void KeepsTheCandidatesThatReachEveryMinimum()
    {
        var candidates = new[] { "#ffffff", "#808080", "#000000", "#808080" };
        var references = new (string, double)[] { ("#ffffff", 3), ("#000000", 3) };

        Assert.Equal(new[] { "#808080", "#808080" }, Color.FilterMinContrast(candidates, references));
        Assert.Equal(candidates, Color.FilterMinContrast(candidates, Array.Empty<(string, double)>()));
        Assert.Empty(Color.FilterMinContrast(Array.Empty<string>(), references));
    }

    [Fact]
    public void KeepsTheClosestCandidatesWhenNonePasses()
    {
        var candidates = new[] { "#333333", "#777777", "#cccccc", "777777" };
        var references = new (string, double)[] { ("#ffffff", 10), ("#000000", 10) };

        Assert.Equal(new[] { "#777777", "777777" }, Color.FilterMinContrast(candidates, references));
    }

    [Fact]
    public void PicksAmongTheColorsThatPass() =>
        Assert.Equal(
            new[] { "#241d22", "#9b3025", "#b48c50" },
            HairOver(HairOnSkin("""["#f4d7c3"]""")));

    [Fact]
    public void ComparesAgainstEveryStopOfTheReference() =>
        Assert.Equal(
            new[] { "#9b3025", "#b48c50" },
            HairOver(
                HairOnSkin("""["#f4d7c3", "#3b2219"]"""),
                """{ "skinColorFill": "linear" }"""));

    [Fact]
    public void UsesTheClosestColorWhenNonePasses() =>
        Assert.Equal(
            new[] { "#ffe8d0" },
            HairOver(
                HairOnSkin("""["#f4d7c3"]"""),
                """{ "hairColor": ["#f8e0c8", "#ffe8d0"] }"""));

    [Theory]
    [InlineData("background")]
    [InlineData("unknown")]
    public void HasNoEffectWhenTheReferenceHasNoColors(string reference) =>
        Assert.Equal(SortedPalette, HairOver(HairOnly($"{{ \"{reference}\": 21 }}")));

    [Fact]
    public void AppliesToABackgroundSetByTheUser() =>
        Assert.Equal(
            new[] { "#241d22", "#9b3025" },
            HairOver(HairOnly("""{ "background": 4.5 }"""), """{ "backgroundColor": "#f4d7c3" }"""));

    [Theory]
    [InlineData("""{ "skin": 1.4, "shirt": 3 }""")]
    [InlineData("""{ "shirt": 3, "skin": 1.4 }""")]
    public void RequiresTheMinimumOfEveryReference(string minContrast) =>
        Assert.Equal(
            new[] { "#b48c50" },
            HairOver(
                """{ "skin": { "values": ["#f4d7c3"] }, "shirt": { "values": ["#241d22"] }, """
                + HairOnly(minContrast).Substring(1)));

    [Fact]
    public void ReadsMinimumsOfADefinitionBuiltByHand()
    {
        var style = new Style(new JsonObject
        {
            ["canvas"] = new JsonObject
            {
                ["width"] = 100,
                ["height"] = 100,
                ["elements"] = new JsonArray(),
            },
            ["colors"] = new JsonObject
            {
                ["skin"] = new JsonObject { ["values"] = new JsonArray("#ffffff") },
                ["hair"] = new JsonObject
                {
                    ["values"] = new JsonArray("#eeeeee", "#000000"),
                    ["minContrast"] = new JsonObject { ["skin"] = 2 },
                },
            },
        });

        for (var i = 0; i < 10; i++)
        {
            var resolver = new Resolver(style, new Options(new JsonObject { ["seed"] = "by-hand-" + i }));

            Assert.Equal(new[] { "#000000" }, resolver.Color("hair"));
        }
    }

    [Fact]
    public void ReportsTheCircularReferenceOverTheNameThatSortsFirst()
    {
        var style = StyleWith("""
            {
              "a": { "values": ["#000000"], "minContrast": { "c": 2, "b": 2 } },
              "b": { "values": ["#ffffff"], "notEqualTo": ["a"] },
              "c": { "values": ["#ffffff"], "notEqualTo": ["a"] }
            }
            """);
        var resolver = new Resolver(style, new Options(new JsonObject { ["seed"] = "circular" }));

        // Both: the failed attempt must not leave names on the stack.
        foreach (var chain in new[] { new[] { "a", "b", "a" }, new[] { "b", "a", "b" } })
        {
            var exception = Assert.Throws<CircularColorReferenceException>(() => resolver.Color(chain[0]));

            Assert.Equal(chain, exception.Chain);
        }
    }

    /// <summary>
    /// Colors of <c>hair</c> over several seeds, as a sorted list of unique
    /// values.
    /// </summary>
    private static IReadOnlyList<string> HairOver(string colors, string options = "{}")
    {
        var style = StyleWith(colors);
        var picked = new SortedSet<string>(StringComparer.Ordinal);

        for (var i = 0; i < 60; i++)
        {
            var data = JsonNode.Parse(options)!.AsObject();

            data["seed"] = "min-contrast-" + i;
            picked.UnionWith(new Resolver(style, new Options(data)).Color("hair"));
        }

        return picked.ToList();
    }

    private static Style StyleWith(string colors) =>
        Style.Parse("{\"canvas\":{\"width\":100,\"height\":100,\"elements\":[]},\"colors\":" + colors + "}");

    private static string HairOnSkin(string skin) =>
        "{\"skin\":{\"values\":" + skin + "}," + HairOnly("""{ "skin": 1.4 }""").Substring(1);

    private static string HairOnly(string minContrast) =>
        "{\"hair\":{\"values\":" + Palette + ",\"minContrast\":" + minContrast + "}}";
}

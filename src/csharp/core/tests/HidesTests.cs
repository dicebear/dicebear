using System.Text.Json.Nodes;
using DiceBear.Internal;
using Xunit;

namespace DiceBear.Tests;

/// <summary>
/// The <c>hides</c> list of a component variant: the index the style builds,
/// the validator rules and the resolver behavior. The behaviors mirror the
/// other ports' suites, so a change in one port is visible as a gap in the
/// others.
/// </summary>
public class HidesTests
{
    private static readonly string[] Seeds = Enumerable.Range(0, 40).Select(i => $"hide-{i}").ToArray();

    [Fact]
    public void IndexesTheHidingVariantsOfEachComponent()
    {
        var style = new Style(StyleWith(("hat", Hat("beard")), ("beard", Beard("full"))));

        Assert.Equal(new[] { "hat:hood" }, Hiders(style, "beard"));
        Assert.Empty(Hiders(style, "hat"));
    }

    [Fact]
    public void ReachesTheAliasesOfABaseComponent()
    {
        var style = new Style(StyleWith(("hat", Hat("beard")), ("beard", Beard("full")), ("beardEcho", Alias("beard"))));

        Assert.Equal(new[] { "hat:hood" }, Hiders(style, "beardEcho"));
    }

    [Fact]
    public void ReachesOnlyTheAliasAnAliasNameNames()
    {
        var style = new Style(StyleWith(("hat", Hat("beardEcho")), ("beard", Beard("full")), ("beardEcho", Alias("beard"))));

        Assert.Empty(Hiders(style, "beard"));
        Assert.Equal(new[] { "hat:hood" }, Hiders(style, "beardEcho"));
    }

    [Fact]
    public void LetsAnAliasOfTheHidingComponentHideToo()
    {
        var style = new Style(StyleWith(("hat", Hat("beard")), ("hatTwin", Alias("hat")), ("beard", Beard("full"))));

        Assert.Equal(new[] { "hat:hood", "hatTwin:hood" }, Hiders(style, "beard"));
    }

    [Fact]
    public void RejectsAnUnknownComponent() =>
        Rejects(
            new[] { ("hat", Hat("moustache")), ("beard", Beard("full")) },
            "/components/hat/variants/hood/hides/0",
            "references unknown component \"moustache\"");

    [Fact]
    public void RejectsANameInheritedFromObjectPrototypeInJavaScript() =>
        Rejects(
            new[] { ("hat", Hat("constructor")), ("beard", Beard("full")) },
            "/components/hat/variants/hood/hides/0",
            "references unknown component \"constructor\"");

    [Fact]
    public void RejectsHidingItsOwnComponent() =>
        Rejects(
            new[] { ("hat", Hat("hat")), ("beard", Beard("full")) },
            "/components/hat/variants/hood/hides/0",
            "hides \"hat\", a component of its own");

    [Fact]
    public void RejectsHidingItsOwnComponentThroughAnAlias() =>
        Rejects(
            new[] { ("hat", Hat("hatTwin")), ("hatTwin", Alias("hat")), ("beard", Beard("full")) },
            "/components/hat/variants/hood/hides/0",
            "hides \"hatTwin\", a component of its own");

    [Fact]
    public void RejectsAChainAtBothEnds()
    {
        var components = new[]
        {
            ("hat", Hat("beard")),
            ("beard", Component(("full", Variant("mouth")))),
            ("mouth", Component(("open", Variant()))),
        };

        Rejects(
            components,
            "/components/hat/variants/hood/hides/0",
            "hides \"beard\", which hides components itself — chains are not allowed");
        Rejects(
            components,
            "/components/beard/variants/full/hides/0",
            "belongs to \"beard\", which is hidden itself — chains are not allowed");
    }

    [Fact]
    public void RejectsAChainThroughAnAlias() =>
        Rejects(
            new[]
            {
                ("hat", Hat("beardEcho")),
                ("beard", Component(("full", Variant("mouth")))),
                ("beardEcho", Alias("beard")),
                ("mouth", Component(("open", Variant()))),
            },
            "/components/hat/variants/hood/hides/0",
            "hides \"beardEcho\", which hides components itself — chains are not allowed");

    [Fact]
    public void ReportsEveryErrorAtOnce()
    {
        var exception = Assert.Throws<StyleValidationException>(() => new Style(StyleWith(
            ("hat", Component(("hood", Variant("moustache", "hat")))),
            ("beard", Beard("full")))));

        Assert.Equal(
            new[]
            {
                "/components/hat/variants/hood/hides/0 references unknown component \"moustache\"",
                "/components/hat/variants/hood/hides/1 hides \"hat\", a component of its own",
            },
            exception.Details.Select(detail => detail.InstancePath + " " + detail.Message));
    }

    [Fact]
    public void AcceptsSeveralComponentsHidingTheSameOne()
    {
        var style = new Style(StyleWith(("hat", Hat("beard")), ("scarf", Hat("beard")), ("beard", Beard("full"))));

        Assert.Equal(2, style.HidersOf("beard").Count);
    }

    [Fact]
    public void HidesAComponentWhileTheHidingVariantIsPicked()
    {
        var hiding = HidingStyle();
        var picks = new SortedSet<string>(StringComparer.Ordinal);

        foreach (var seed in Seeds)
        {
            var resolver = MakeResolver(hiding, seed);
            var hat = resolver.Variant("hat");

            picks.Add(hat ?? "(none)");
            Assert.Equal(hat == "hood", resolver.Variant("beard") is null);
        }

        Assert.Equal(new[] { "hood", "none" }, picks);
    }

    [Fact]
    public void ChangesNoOtherPick()
    {
        var hiding = HidingStyle();
        var plain = new Style(Definition(
            ("hat", Component(("hood", Variant()), ("none", Variant()))),
            ("beard", Beard("full", "short"))));

        foreach (var seed in Seeds)
        {
            var a = MakeResolver(hiding, seed);
            var b = MakeResolver(plain, seed);

            Assert.Equal(a.Variant("hat"), b.Variant("hat"));

            if (a.Variant("hat") != "hood")
            {
                Assert.Equal(a.Variant("beard"), b.Variant("beard"));
            }
        }
    }

    [Fact]
    public void DoesNotDependOnWhichComponentIsResolvedFirst()
    {
        var hiding = HidingStyle();

        foreach (var seed in Seeds)
        {
            var first = MakeResolver(hiding, seed);
            var second = MakeResolver(hiding, seed);
            var beard = first.Variant("beard");

            second.Variant("hat");
            Assert.Equal(beard, second.Variant("beard"));
        }
    }

    [Fact]
    public void WinsOverTheProbabilityAndVariantOptions()
    {
        var resolver = MakeResolver(
            HidingStyle(),
            "hide-options",
            new JsonObject { ["hatVariant"] = "hood", ["beardProbability"] = 100, ["beardVariant"] = "full" });

        Assert.Null(resolver.Variant("beard"));
    }

    [Fact]
    public void HidesNothingWhileTheHidingComponentIsInvisible()
    {
        var resolver = MakeResolver(
            HidingStyle(),
            "hide-invisible",
            new JsonObject { ["hatVariant"] = "hood", ["hatProbability"] = 0 });

        Assert.Null(resolver.Variant("hat"));
        Assert.NotNull(resolver.Variant("beard"));
    }

    [Fact]
    public void HidesTheAliasesOfABaseComponent()
    {
        var style = new Style(Definition(
            ("hat", Hat("beard")),
            ("beard", Beard("full", "short")),
            ("beardEcho", Alias("beard"))));
        var resolver = MakeResolver(style, "hide-alias", new JsonObject { ["hatVariant"] = "hood" });

        Assert.Null(resolver.Variant("beard"));
        Assert.Null(resolver.Variant("beardEcho"));
    }

    [Fact]
    public void HidesOnlyTheAliasAnAliasNameNames()
    {
        var style = new Style(Definition(
            ("hat", Hat("beardEcho")),
            ("beard", Beard("full", "short")),
            ("beardEcho", Alias("beard"))));
        var resolver = MakeResolver(style, "hide-alias", new JsonObject { ["hatVariant"] = "hood" });

        Assert.NotNull(resolver.Variant("beard"));
        Assert.Null(resolver.Variant("beardEcho"));
    }

    [Fact]
    public void HidesThroughAnAliasOfTheHidingComponent()
    {
        var style = new Style(Definition(
            ("hat", Hat("beard")),
            ("beard", Beard("full", "short")),
            ("hatTwin", Alias("hat"))));

        foreach (var seed in Seeds)
        {
            var resolver = MakeResolver(style, seed);
            var hidden = resolver.Variant("hat") == "hood" || resolver.Variant("hatTwin") == "hood";

            Assert.Equal(hidden, resolver.Variant("beard") is null);
        }
    }

    [Fact]
    public void LeavesTheHiddenComponentOutOfTheResolvedSnapshot()
    {
        var resolver = MakeResolver(HidingStyle(), "hide-snapshot", new JsonObject { ["hatVariant"] = "hood" });

        resolver.Variant("beard");

        Assert.True(resolver.Resolved().TryGetValue("beardVariant", out var value));
        Assert.Null(value);

        // The JSON envelope drops the null, the way JSON.stringify drops an
        // undefined.
        var avatar = new Avatar(HidingStyle(), new JsonObject { ["seed"] = "hide-snapshot", ["hatVariant"] = "hood" });

        Assert.False(avatar.ResolvedOptions().ContainsKey("beardVariant"));
    }

    [Fact]
    public void EndsACycleAnUnvalidatedStyleLetsThrough()
    {
        var style = Style.Unvalidated(Definition(
            ("a", Component(("on", Variant("b")))),
            ("b", Component(("on", Variant("a"))))));
        var resolver = MakeResolver(style, "hide-cycle");
        var picks = new[] { resolver.Variant("a"), resolver.Variant("b") };

        Assert.Single(picks, pick => pick is not null);

        // A second call returns the memoized pick instead of drawing again.
        Assert.Equal(picks, new[] { resolver.Variant("a"), resolver.Variant("b") });
    }

    private static Style HidingStyle() =>
        new Style(Definition(("hat", Hat("beard")), ("beard", Beard("full", "short"))));

    private static Resolver MakeResolver(Style style, string seed, JsonObject? options = null)
    {
        var data = options ?? new JsonObject();

        data["seed"] = seed;

        return new Resolver(style, new Options(data));
    }

    private static IEnumerable<string> Hiders(Style style, string name) =>
        style.HidersOf(name).Select(hider => hider.Component + ":" + string.Join(",", hider.Variants));

    private static void Rejects((string Name, JsonObject Data)[] components, string instancePath, string message)
    {
        var exception = Assert.Throws<StyleValidationException>(() => new Style(StyleWith(components)));

        Assert.Contains(
            exception.Details,
            detail => detail.InstancePath == instancePath && detail.Message == message);
    }

    private static JsonObject Rect() => new()
    {
        ["type"] = "element",
        ["name"] = "rect",
        ["attributes"] = new JsonObject { ["width"] = "10", ["height"] = "10" },
    };

    private static JsonObject Variant(params string[] hides)
    {
        var variant = new JsonObject { ["elements"] = new JsonArray(Rect()) };

        if (hides.Length > 0)
        {
            variant["hides"] = new JsonArray(hides.Select(name => (JsonNode?)JsonValue.Create(name)).ToArray());
        }

        return variant;
    }

    private static JsonObject Component(params (string Name, JsonObject Variant)[] variants)
    {
        var map = new JsonObject();

        foreach (var (name, variant) in variants)
        {
            map[name] = variant;
        }

        return new JsonObject { ["width"] = 10, ["height"] = 10, ["variants"] = map };
    }

    private static JsonObject Alias(string source) => new() { ["extends"] = source };

    private static JsonObject Hat(params string[] hides) =>
        Component(("hood", Variant(hides)), ("none", Variant()));

    private static JsonObject Beard(params string[] variants) =>
        Component(variants.Select(name => (name, Variant())).ToArray());

    /// <summary>
    /// A definition whose canvas references every component, as the style
    /// suites of the other ports build it.
    /// </summary>
    private static JsonObject StyleWith(params (string Name, JsonObject Data)[] components)
    {
        var definition = Definition(components);
        var elements = definition["canvas"]!["elements"]!.AsArray();

        foreach (var (name, _) in components)
        {
            elements.Add(new JsonObject { ["type"] = "component", ["name"] = name });
        }

        return definition;
    }

    /// <summary>
    /// A definition with an empty canvas, as the resolver suites of the other
    /// ports build it.
    /// </summary>
    private static JsonObject Definition(params (string Name, JsonObject Data)[] components)
    {
        var map = new JsonObject();

        // Cloned, so one set of components can build several definitions.
        foreach (var (name, data) in components)
        {
            map[name] = data.DeepClone();
        }

        return new JsonObject
        {
            ["canvas"] = new JsonObject { ["width"] = 10, ["height"] = 10, ["elements"] = new JsonArray() },
            ["components"] = map,
        };
    }
}

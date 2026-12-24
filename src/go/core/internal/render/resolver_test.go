package render

import (
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"testing"

	"github.com/dicebear/dicebear-go/v11/internal/color"
	"github.com/dicebear/dicebear-go/v11/internal/errs"
	"github.com/dicebear/dicebear-go/v11/internal/style"
)

// The colorOrder tests mirror the describe('colorOrder', ...) block of the JS
// reference suite (src/js/core/tests/Resolver.test.js).

const minimalStyleJSON = `{"canvas":{"width":100,"height":100,"elements":[]}}`

const styleWithColorsJSON = `{
	"canvas": { "width": 100, "height": 100, "elements": [] },
	"colors": {
		"skin": { "values": ["#f0c8a0", "#d4a574", "#8d5524"] },
		"hair": { "values": ["#2c1b18", "#b55239", "#d6b370"], "notEqualTo": ["skin"] },
		"background": { "values": ["#ffffff", "#000000", "#cccccc"], "contrastTo": "skin" }
	}
}`

// makeResolver builds a resolver from a style definition and an options JSON
// string. The options pass through a JSON round-trip like in Generate, so
// numbers arrive as float64.
func makeResolver(t *testing.T, styleJSON, optionsJSON string) *resolver {
	t.Helper()

	s, err := style.New([]byte(styleJSON))
	if err != nil {
		t.Fatalf("style.New: %v", err)
	}

	var data map[string]any
	if err := json.Unmarshal([]byte(optionsJSON), &data); err != nil {
		t.Fatalf("parse options: %v", err)
	}

	return newResolver(s, newOptions(data))
}

func mustColor(t *testing.T, r *resolver, name string) []string {
	t.Helper()

	colors, err := r.color(name)
	if err != nil {
		t.Fatalf("color(%q): %v", name, err)
	}
	return colors
}

func TestColorOrderDefaultsToRandom(t *testing.T) {
	r := makeResolver(t, minimalStyleJSON, `{"seed":"order-default"}`)

	if got := r.colorOrder("skin"); got != "random" {
		t.Errorf(`colorOrder("skin") = %q, want "random"`, got)
	}
}

func TestColorOrderFixedKeepsGivenOrderForGradientFills(t *testing.T) {
	r := makeResolver(t, minimalStyleJSON, `{
		"seed": "order-fixed",
		"skinColor": ["#0055a4", "#ffffff", "#ef4135"],
		"skinColorFill": "linear",
		"skinColorOrder": "fixed"
	}`)

	want := []string{"#0055a4", "#ffffff", "#ef4135"}
	if got := mustColor(t, r, "skin"); !slices.Equal(got, want) {
		t.Errorf("color(skin) = %v, want %v", got, want)
	}
}

func TestColorOrderFixedKeepsOrderForEverySeed(t *testing.T) {
	want := []string{"#0055a4", "#ffffff", "#ef4135"}

	for i := 0; i < 20; i++ {
		r := makeResolver(t, minimalStyleJSON, fmt.Sprintf(`{
			"seed": "order-fixed-%d",
			"skinColor": ["#0055a4", "#ffffff", "#ef4135"],
			"skinColorFill": "linear",
			"skinColorOrder": "fixed"
		}`, i))

		if got := mustColor(t, r, "skin"); !slices.Equal(got, want) {
			t.Errorf("seed %d: color(skin) = %v, want %v", i, got, want)
		}
	}
}

func TestColorOrderFixedDefaultsStopCountToNumberOfColors(t *testing.T) {
	r := makeResolver(t, minimalStyleJSON, `{
		"seed": "order-stops",
		"skinColor": ["#ff0000", "#00ff00", "#0000ff", "#ffffff"],
		"skinColorFill": "linear",
		"skinColorOrder": "fixed"
	}`)

	if got := mustColor(t, r, "skin"); len(got) != 4 {
		t.Errorf("len(color(skin)) = %d, want 4", len(got))
	}
}

func TestColorOrderFixedRespectsExplicitStopCount(t *testing.T) {
	r := makeResolver(t, minimalStyleJSON, `{
		"seed": "order-explicit-stops",
		"skinColor": ["#0055a4", "#ffffff", "#ef4135"],
		"skinColorFill": "linear",
		"skinColorFillStops": 2,
		"skinColorOrder": "fixed"
	}`)

	want := []string{"#0055a4", "#ffffff"}
	if got := mustColor(t, r, "skin"); !slices.Equal(got, want) {
		t.Errorf("color(skin) = %v, want %v", got, want)
	}
}

func TestColorOrderFixedUsesFirstColorForSolidFills(t *testing.T) {
	r := makeResolver(t, minimalStyleJSON, `{
		"seed": "order-solid",
		"skinColor": ["#ef4135", "#0055a4"],
		"skinColorOrder": "fixed"
	}`)

	want := []string{"#ef4135"}
	if got := mustColor(t, r, "skin"); !slices.Equal(got, want) {
		t.Errorf("color(skin) = %v, want %v", got, want)
	}
}

func TestColorOrderFixedSkipsContrastSorting(t *testing.T) {
	// background.contrastTo = skin: by default the strongest-contrast candidate
	// comes first, with a fixed order the user's first color wins.
	const options = `{
		"seed": "order-contrast",
		"skinColor": "#000000",
		"backgroundColor": ["#111111", "#ffffff"]%s
	}`

	control := makeResolver(t, styleWithColorsJSON, fmt.Sprintf(options, ""))
	fixed := makeResolver(t, styleWithColorsJSON,
		fmt.Sprintf(options, `, "backgroundColorOrder": "fixed"`))

	if got := mustColor(t, control, "background"); !slices.Equal(got, []string{"#ffffff"}) {
		t.Errorf("control color(background) = %v, want [#ffffff]", got)
	}
	if got := mustColor(t, fixed, "background"); !slices.Equal(got, []string{"#111111"}) {
		t.Errorf("fixed color(background) = %v, want [#111111]", got)
	}
}

const minContrastPalette = `["#241d22", "#b48c50", "#f1d792", "#dfb868", "#9b3025"]`

// hairOver returns the colors of "hair" over several seeds, sorted and unique.
func hairOver(t *testing.T, colors string, options map[string]any) []string {
	t.Helper()

	var picked []string
	for i := 0; i < 60; i++ {
		data := map[string]any{"seed": fmt.Sprintf("min-contrast-%d", i)}
		for key, value := range options {
			data[key] = value
		}
		raw, err := json.Marshal(data)
		if err != nil {
			t.Fatalf("marshal options: %v", err)
		}

		styleJSON := `{"canvas":{"width":100,"height":100,"elements":[]},"colors":` + colors + `}`
		picked = append(picked, mustColor(t, makeResolver(t, styleJSON, string(raw)), "hair")...)
	}

	slices.Sort(picked)
	return slices.Compact(picked)
}

func TestMinContrast(t *testing.T) {
	onSkin := func(skin string) string {
		return `{"skin":{"values":` + skin + `},"hair":{"values":` + minContrastPalette + `,"minContrast":{"skin":1.4}}}`
	}
	hairOnly := func(minContrast string) string {
		return `{"hair":{"values":` + minContrastPalette + `,"minContrast":` + minContrast + `}}`
	}
	all := []string{"#241d22", "#9b3025", "#b48c50", "#dfb868", "#f1d792"}

	cases := []struct {
		name    string
		colors  string
		options map[string]any
		want    []string
	}{
		{
			"picks among the colors that pass",
			onSkin(`["#f4d7c3"]`),
			nil,
			[]string{"#241d22", "#9b3025", "#b48c50"},
		},
		{
			"compares against every stop of the reference",
			onSkin(`["#f4d7c3", "#3b2219"]`),
			map[string]any{"skinColorFill": "linear"},
			[]string{"#9b3025", "#b48c50"},
		},
		{
			"uses the closest color when none passes",
			onSkin(`["#f4d7c3"]`),
			map[string]any{"hairColor": []string{"#f8e0c8", "#ffe8d0"}},
			[]string{"#ffe8d0"},
		},
		{"no effect with an unset background", hairOnly(`{"background":21}`), nil, all},
		{"no effect with an unknown reference", hairOnly(`{"unknown":21}`), nil, all},
		{
			"applies to a background set by the user",
			hairOnly(`{"background":4.5}`),
			map[string]any{"backgroundColor": "#f4d7c3"},
			[]string{"#241d22", "#9b3025"},
		},
		{
			"requires the minimum of every reference",
			`{"skin":{"values":["#f4d7c3"]},"shirt":{"values":["#241d22"]},"hair":{"values":` +
				minContrastPalette + `,"minContrast":{"skin":1.4,"shirt":3}}}`,
			nil,
			[]string{"#b48c50"},
		},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := hairOver(t, c.colors, c.options); !slices.Equal(got, c.want) {
				t.Errorf("color(hair) = %v, want %v", got, c.want)
			}
		})
	}
}

func TestCircularMinContrastReportsTheNameThatSortsFirst(t *testing.T) {
	styleJSON := `{
		"canvas": { "width": 100, "height": 100, "elements": [] },
		"colors": {
			"a": { "values": ["#000000"], "minContrast": { "c": 2, "b": 2 } },
			"b": { "values": ["#ffffff"], "notEqualTo": ["a"] },
			"c": { "values": ["#ffffff"], "notEqualTo": ["a"] }
		}
	}`

	// Repeated, because Go iterates over a map in random order.
	for i := 0; i < 50; i++ {
		r := makeResolver(t, styleJSON, `{"seed":"circular-min-contrast-test"}`)

		// Both: the failed attempt must not leave names on the stack.
		for _, want := range [][]string{{"a", "b", "a"}, {"b", "a", "b"}} {
			_, err := r.color(want[0])
			var circular *errs.CircularColorReferenceError
			if !errors.As(err, &circular) || !slices.Equal(circular.Chain, want) {
				t.Fatalf("color(%s) error = %v, want the chain %v", want[0], err, want)
			}
		}
	}
}

// A light tone of icon that moves toward ground.
const derivedStyleJSON = `{
	"canvas": { "width": 100, "height": 100, "elements": [] },
	"colors": {
		"ground": { "values": ["#def8e8"] },
		"icon": { "values": ["#a43b38", "#1034b1", "#007956", "#ffd54f"] },
		"light": { "derivedFrom": "icon", "toward": "ground", "lightness": 0.5, "chroma": 0.75 }
	}
}`

func lighter(target string, colors ...string) []string {
	out := make([]string, len(colors))
	for i, c := range colors {
		out[i] = color.Derive(c, 0.5, 0.75, target)
	}
	return out
}

func expectColors(t *testing.T, r *resolver, name string, want []string) {
	t.Helper()

	if got := mustColor(t, r, name); !slices.Equal(got, want) {
		t.Errorf("color(%q) = %v, want %v", name, got, want)
	}
}

func TestDerivedColorFollowsItsSource(t *testing.T) {
	seen := map[string]bool{}

	for i := 0; i < 40; i++ {
		r := makeResolver(t, derivedStyleJSON, fmt.Sprintf(`{"seed":"derived-%d"}`, i))
		// Asked for first, so the derived color has to resolve its source.
		light := mustColor(t, r, "light")
		icon := mustColor(t, r, "icon")

		if want := lighter("#def8e8", icon...); !slices.Equal(light, want) {
			t.Errorf("light = %v, want %v", light, want)
		}
		seen[icon[0]] = true
	}

	if len(seen) != 4 {
		t.Errorf("saw %d colors, want 4", len(seen))
	}
}

func TestDerivedColorFollowsColorsTheUserSets(t *testing.T) {
	// Without a color for the target it moves toward white, and a gradient
	// counts with its first stop.
	for ground, target := range map[string]string{
		`"#111111"`:              "#111111",
		`[]`:                     "#ffffff",
		`["#1a1a2e", "#def8e8"]`: "#1a1a2e",
	} {
		r := makeResolver(t, derivedStyleJSON, `{
			"iconColor": "#61206f",
			"groundColor": `+ground+`,
			"groundColorFill": "linear",
			"groundColorOrder": "fixed"
		}`)

		expectColors(t, r, "light", lighter(target, "#61206f"))
	}

	expectColors(t, makeResolver(t, derivedStyleJSON, `{"iconColor":[]}`), "light", nil)
}

func TestDerivedColorTakesOverTheGradientOfItsSource(t *testing.T) {
	r := makeResolver(t, derivedStyleJSON, `{
		"seed": "gradient",
		"iconColorFill": "radial",
		"iconColorFillStops": 3,
		"iconColorAngle": [10, 80]
	}`)

	if got := len(mustColor(t, r, "light")); got != 3 {
		t.Errorf("light has %d stops, want 3", got)
	}
	expectColors(t, r, "light", lighter("#def8e8", mustColor(t, r, "icon")...))

	if got := r.colorFill("light"); got != "radial" {
		t.Errorf("colorFill = %q, want radial", got)
	}
	if got, want := r.colorAngle("light"), r.colorAngle("icon"); got != want || got == 0 {
		t.Errorf("colorAngle = %v, want %v", got, want)
	}
}

func TestDerivedColorPrefersItsOwnOptions(t *testing.T) {
	r := makeResolver(t, derivedStyleJSON, `{
		"iconColorFill": "linear",
		"iconColorFillStops": 4,
		"iconColorAngle": 45,
		"lightColorFill": "radial",
		"lightColorFillStops": 2,
		"lightColorAngle": 90
	}`)

	expectColors(t, r, "light", lighter("#def8e8", mustColor(t, r, "icon")[:2]...))
	if got := r.colorFill("light"); got != "radial" {
		t.Errorf("colorFill = %q, want radial", got)
	}
	if got := r.colorAngle("light"); got != 90 {
		t.Errorf("colorAngle = %v, want 90", got)
	}

	r = makeResolver(t, derivedStyleJSON, `{"iconColorFill":"linear","lightColorFill":"solid"}`)
	expectColors(t, r, "light", lighter("#def8e8", mustColor(t, r, "icon")[0]))
}

func TestDerivedColorWithOwnColorsBehavesLikeAnOrdinaryColor(t *testing.T) {
	own := `["#ff00ff", "#00ffff", "#ffff00", "#808080"]`
	plain := `{"canvas":{"width":100,"height":100,"elements":[]},"colors":{"light":{"values":` + own + `}}}`

	for i := 0; i < 40; i++ {
		seed := fmt.Sprintf(`"seed":"own-%d"`, i)
		want := mustColor(t, makeResolver(t, plain, `{`+seed+`}`), "light")

		expectColors(t, makeResolver(t, derivedStyleJSON, `{`+seed+`,"lightColor":`+own+`}`), "light", want)
	}

	// The order and the stop count still come from the source.
	r := makeResolver(t, derivedStyleJSON, `{
		"lightColor": `+own+`,
		"iconColorFill": "linear",
		"iconColorFillStops": 3,
		"iconColorOrder": "fixed"
	}`)
	expectColors(t, r, "light", []string{"#ff00ff", "#00ffff", "#ffff00"})
}

func TestCircularDerivedColorIsReported(t *testing.T) {
	r := makeResolver(t, `{
		"canvas": { "width": 100, "height": 100, "elements": [] },
		"colors": {
			"a": { "derivedFrom": "b", "lightness": 0.5 },
			"b": { "values": ["#ffffff", "#000000"], "minContrast": { "a": 2 } }
		}
	}`, `{}`)

	_, err := r.color("a")
	var circular *errs.CircularColorReferenceError
	if want := []string{"a", "b", "a"}; !errors.As(err, &circular) || !slices.Equal(circular.Chain, want) {
		t.Errorf("color(a) error = %v, want the chain %v", err, want)
	}
}

func TestColorOrderFixedStillAppliesNotEqualToFiltering(t *testing.T) {
	// hair.notEqualTo = skin
	r := makeResolver(t, styleWithColorsJSON, `{
		"seed": "order-not-equal",
		"skinColor": "#2c1b18",
		"hairColor": ["#2c1b18", "#b55239", "#d6b370"],
		"hairColorFill": "linear",
		"hairColorOrder": "fixed"
	}`)

	want := []string{"#b55239", "#d6b370"}
	if got := mustColor(t, r, "hair"); !slices.Equal(got, want) {
		t.Errorf("color(hair) = %v, want %v", got, want)
	}
}

func TestColorOrderFixedKeepsStylePaletteInDefinitionOrder(t *testing.T) {
	// Without user-supplied colors, "fixed" uses the palette as the style
	// lists it, for every seed.
	want := []string{"#f0c8a0", "#d4a574", "#8d5524"}

	for i := 0; i < 5; i++ {
		r := makeResolver(t, styleWithColorsJSON, fmt.Sprintf(`{
			"seed": "order-style-%d",
			"skinColorFill": "linear",
			"skinColorFillStops": 3,
			"skinColorOrder": "fixed"
		}`, i))

		if got := mustColor(t, r, "skin"); !slices.Equal(got, want) {
			t.Errorf("seed %d: color(skin) = %v, want %v", i, got, want)
		}
	}
}

func TestColorOrderFixedSkipsContrastSortingForStylePalette(t *testing.T) {
	// background.contrastTo = skin: the contrast sort would put black first
	// against a white skin, the fixed order keeps white first.
	r := makeResolver(t, styleWithColorsJSON, `{
		"seed": "order-style-contrast",
		"skinColor": "#ffffff",
		"backgroundColorOrder": "fixed"
	}`)

	want := []string{"#ffffff"}
	if got := mustColor(t, r, "background"); !slices.Equal(got, want) {
		t.Errorf("color(background) = %v, want %v", got, want)
	}
}

func TestColorOrderFixedDefaultsStopCountToPaletteSize(t *testing.T) {
	r := makeResolver(t, styleWithColorsJSON, `{
		"seed": "order-style-stops",
		"skinColorFill": "linear",
		"skinColorOrder": "fixed"
	}`)

	want := []string{"#f0c8a0", "#d4a574", "#8d5524"}
	if got := mustColor(t, r, "skin"); !slices.Equal(got, want) {
		t.Errorf("color(skin) = %v, want %v", got, want)
	}
}

// The per-name animation speed tests mirror the describe('animation options',
// ...) block of the JS reference suite (src/js/core/tests/Resolver.test.js).

func TestAnimationSpeedForLetsTheSpecificOptionWinOverTheGlobalOne(t *testing.T) {
	r := makeResolver(t, minimalStyleJSON, `{
		"animationSpeed": 0.5,
		"blinkAnimationSpeed": 2
	}`)

	if got := r.animationSpeedFor("blink"); got != 2 {
		t.Errorf(`animationSpeedFor("blink") = %v, want 2`, got)
	}
	if got := r.animationSpeedFor("sway"); got != 0.5 {
		t.Errorf(`animationSpeedFor("sway") = %v, want 0.5`, got)
	}
	if got := r.animationSpeedFor(""); got != 0.5 {
		t.Errorf(`animationSpeedFor("") = %v, want 0.5`, got)
	}

	resolved := r.resolved()
	if got := resolved["blinkAnimationSpeed"]; got != 2.0 {
		t.Errorf("resolved blinkAnimationSpeed = %v, want 2", got)
	}
	if _, ok := resolved["swayAnimationSpeed"]; ok {
		t.Error("swayAnimationSpeed should stay out of the resolved options")
	}
}

func TestAnimationSpeedForDrawsASpecificRangeUnderItsOwnKey(t *testing.T) {
	options := `{
		"seed": "x",
		"blinkAnimationSpeed": [0.5, 2],
		"swayAnimationSpeed": [0.5, 2]
	}`
	r := makeResolver(t, minimalStyleJSON, options)
	blink := r.animationSpeedFor("blink")

	if blink < 0.5 || blink > 2 {
		t.Errorf(`animationSpeedFor("blink") = %v, want a value within 0.5 to 2`, blink)
	}
	if sway := r.animationSpeedFor("sway"); sway == blink {
		t.Errorf("blink and sway both resolved to %v, want distinct draws", blink)
	}

	global := makeResolver(t, minimalStyleJSON, `{"seed": "x", "animationSpeed": [0.5, 2]}`).animationSpeed()
	if blink == global {
		t.Errorf("blink = %v equals the global draw, want a draw under its own key", blink)
	}

	if again := makeResolver(t, minimalStyleJSON, options).animationSpeedFor("blink"); again != blink {
		t.Errorf("second resolve = %v, want %v", again, blink)
	}
}

func TestAnimationPlaysLetsANamedSwitchWinOverTheGlobalOne(t *testing.T) {
	on := makeResolver(t, minimalStyleJSON, `{"animation": false, "blinkAnimation": true}`)

	if !on.animationPlays("blink") {
		t.Error(`animationPlays("blink") = false, want true`)
	}
	if on.animationPlays("sway") {
		t.Error(`animationPlays("sway") = true, want false`)
	}
	if on.animationPlays("") {
		t.Error(`animationPlays("") = true, want false`)
	}
	resolved := on.resolved()
	if got := resolved["blinkAnimation"]; got != true {
		t.Errorf("resolved blinkAnimation = %v, want true", got)
	}
	if _, ok := resolved["swayAnimation"]; ok {
		t.Error("swayAnimation should stay out of the resolved options")
	}

	off := makeResolver(t, minimalStyleJSON, `{"animation": true, "blinkAnimation": false}`)

	if off.animationPlays("blink") {
		t.Error(`animationPlays("blink") = true, want false`)
	}
	if !off.animationPlays("sway") {
		t.Error(`animationPlays("sway") = false, want true`)
	}
	if !off.animationPlays("") {
		t.Error(`animationPlays("") = false, want true`)
	}
}

func TestAnimationDelayForLetsANamedDelayWinOverTheGlobalOne(t *testing.T) {
	r := makeResolver(t, minimalStyleJSON, `{"animationDelay": 1, "blinkAnimationDelay": -2}`)

	if got := r.animationDelay(); got != 1 {
		t.Errorf("animationDelay() = %v, want 1", got)
	}
	if got := r.animationDelayFor("blink"); got != -2 {
		t.Errorf(`animationDelayFor("blink") = %v, want -2`, got)
	}
	if got := r.animationDelayFor("sway"); got != 1 {
		t.Errorf(`animationDelayFor("sway") = %v, want 1`, got)
	}
	if got := r.animationDelayFor(""); got != 1 {
		t.Errorf(`animationDelayFor("") = %v, want 1`, got)
	}
	if got := makeResolver(t, minimalStyleJSON, `{}`).animationDelayFor("blink"); got != 0 {
		t.Errorf(`animationDelayFor("blink") without options = %v, want 0`, got)
	}
}

func TestAnimationDelayForDrawsADelayRangeUnderItsOwnKeySeeded(t *testing.T) {
	options := `{"seed": "x", "animationDelay": [0, 3], "blinkAnimationDelay": [0, 3]}`
	r := makeResolver(t, minimalStyleJSON, options)
	global := r.animationDelay()
	blink := r.animationDelayFor("blink")

	if global < 0 || global > 3 {
		t.Errorf("animationDelay() = %v, want a value within 0 to 3", global)
	}
	if blink < 0 || blink > 3 {
		t.Errorf(`animationDelayFor("blink") = %v, want a value within 0 to 3`, blink)
	}
	if global == blink {
		t.Errorf("global and blink both resolved to %v, want distinct draws", global)
	}
	if again := makeResolver(t, minimalStyleJSON, options).animationDelayFor("blink"); again != blink {
		t.Errorf("second resolve = %v, want %v", again, blink)
	}
}

// The component hiding tests mirror the describe('component hiding', ...)
// block of the JS reference suite (src/js/core/tests/Resolver.test.js).

const hidingRectJSON = `{"type":"element","name":"rect","attributes":{"width":"10","height":"10"}}`

// hidingStyleJSON builds a style whose hat hides what hides names with its
// hood variant, next to a two-variant beard and the more components given as
// JSON members. An empty hides list leaves the hood without one.
func hidingStyleJSON(hides string, more string) string {
	hood := `{"elements":[` + hidingRectJSON + `]}`
	if hides != "" {
		hood = `{"elements":[` + hidingRectJSON + `],"hides":` + hides + `}`
	}

	return `{
		"canvas": {"width": 10, "height": 10, "elements": []},
		"components": {
			"hat": {"width": 10, "height": 10, "variants": {
				"hood": ` + hood + `,
				"none": {"elements": [` + hidingRectJSON + `]}
			}},
			"beard": {"width": 10, "height": 10, "variants": {
				"full": {"elements": [` + hidingRectJSON + `]},
				"short": {"elements": [` + hidingRectJSON + `]}
			}}` + more + `
		}
	}`
}

var (
	hidingJSON = hidingStyleJSON(`["beard"]`, "")
	plainJSON  = hidingStyleJSON("", "")
)

func hidingSeeds() []string {
	seeds := make([]string, 40)
	for i := range seeds {
		seeds[i] = fmt.Sprintf("hide-%d", i)
	}
	return seeds
}

func seedOptions(seed string) string {
	return fmt.Sprintf(`{"seed":%q}`, seed)
}

func TestHidingHidesAComponentWhileTheHidingVariantIsPicked(t *testing.T) {
	picks := map[string]bool{}

	for _, seed := range hidingSeeds() {
		r := makeResolver(t, hidingJSON, seedOptions(seed))
		hat, _ := r.variant("hat")
		_, hasBeard := r.variant("beard")

		picks[hat] = true
		if hasBeard == (hat == "hood") {
			t.Errorf("seed %s: hat = %q, beard drawn = %v", seed, hat, hasBeard)
		}
	}

	if !picks["hood"] || !picks["none"] || len(picks) != 2 {
		t.Errorf("hat picks = %v, want hood and none", picks)
	}
}

func TestHidingChangesNoOtherPick(t *testing.T) {
	for _, seed := range hidingSeeds() {
		a := makeResolver(t, hidingJSON, seedOptions(seed))
		b := makeResolver(t, plainJSON, seedOptions(seed))

		hatA, _ := a.variant("hat")
		hatB, _ := b.variant("hat")
		if hatA != hatB {
			t.Errorf("seed %s: hat = %q, want %q", seed, hatA, hatB)
		}

		if hatA != "hood" {
			beardA, okA := a.variant("beard")
			beardB, okB := b.variant("beard")
			if beardA != beardB || okA != okB {
				t.Errorf("seed %s: beard = %q (%v), want %q (%v)", seed, beardA, okA, beardB, okB)
			}
		}
	}
}

func TestHidingDoesNotDependOnWhichComponentIsResolvedFirst(t *testing.T) {
	for _, seed := range hidingSeeds() {
		first := makeResolver(t, hidingJSON, seedOptions(seed))
		second := makeResolver(t, hidingJSON, seedOptions(seed))
		beard, ok := first.variant("beard")

		second.variant("hat")
		if got, gotOK := second.variant("beard"); got != beard || gotOK != ok {
			t.Errorf("seed %s: beard = %q (%v), want %q (%v)", seed, got, gotOK, beard, ok)
		}
	}
}

func TestHidingWinsOverTheProbabilityAndVariantOptions(t *testing.T) {
	r := makeResolver(t, hidingJSON, `{
		"seed": "hide-options",
		"hatVariant": "hood",
		"beardProbability": 100,
		"beardVariant": "full"
	}`)

	if got, ok := r.variant("beard"); ok {
		t.Errorf("beard = %q, want none", got)
	}
}

func TestHidingHidesNothingWhileTheHidingComponentIsInvisible(t *testing.T) {
	r := makeResolver(t, hidingJSON, `{
		"seed": "hide-invisible",
		"hatVariant": "hood",
		"hatProbability": 0
	}`)

	if got, ok := r.variant("hat"); ok {
		t.Errorf("hat = %q, want none", got)
	}
	if _, ok := r.variant("beard"); !ok {
		t.Error("beard = none, want a variant")
	}
}

func TestHidingHidesTheAliasesOfABaseComponent(t *testing.T) {
	styleJSON := hidingStyleJSON(`["beard"]`, `, "beardEcho": {"extends": "beard"}`)
	r := makeResolver(t, styleJSON, `{"seed": "hide-alias", "hatVariant": "hood"}`)

	for _, name := range []string{"beard", "beardEcho"} {
		if got, ok := r.variant(name); ok {
			t.Errorf("%s = %q, want none", name, got)
		}
	}
}

func TestHidingHidesOnlyTheAliasAnAliasNameNames(t *testing.T) {
	styleJSON := hidingStyleJSON(`["beardEcho"]`, `, "beardEcho": {"extends": "beard"}`)
	r := makeResolver(t, styleJSON, `{"seed": "hide-alias", "hatVariant": "hood"}`)

	if _, ok := r.variant("beard"); !ok {
		t.Error("beard = none, want a variant")
	}
	if got, ok := r.variant("beardEcho"); ok {
		t.Errorf("beardEcho = %q, want none", got)
	}
}

func TestHidingHidesThroughAnAliasOfTheHidingComponent(t *testing.T) {
	styleJSON := hidingStyleJSON(`["beard"]`, `, "hatTwin": {"extends": "hat"}`)

	for _, seed := range hidingSeeds() {
		r := makeResolver(t, styleJSON, seedOptions(seed))
		hat, _ := r.variant("hat")
		twin, _ := r.variant("hatTwin")
		hidden := hat == "hood" || twin == "hood"

		if _, ok := r.variant("beard"); ok == hidden {
			t.Errorf("seed %s: hat = %q, hatTwin = %q, beard drawn = %v", seed, hat, twin, ok)
		}
	}
}

func TestHidingLeavesTheHiddenComponentOutOfTheResolvedSnapshot(t *testing.T) {
	r := makeResolver(t, hidingJSON, `{"seed": "hide-snapshot", "hatVariant": "hood"}`)

	r.variant("beard")
	if got, ok := r.resolved()["beardVariant"]; ok {
		t.Errorf("resolved beardVariant = %v, want it absent", got)
	}
}

// Validation rules the cycle out, so the guard is reached only through an
// unvalidated style, like the lite entry of the JS port.
func TestHidingEndsACycleAnUnvalidatedStyleLetsThrough(t *testing.T) {
	s, err := style.NewUnvalidated([]byte(`{
		"canvas": {"width": 10, "height": 10, "elements": []},
		"components": {
			"a": {"width": 10, "height": 10, "variants": {"on": {"elements": [` + hidingRectJSON + `], "hides": ["b"]}}},
			"b": {"width": 10, "height": 10, "variants": {"on": {"elements": [` + hidingRectJSON + `], "hides": ["a"]}}}
		}
	}`))
	if err != nil {
		t.Fatalf("style.NewUnvalidated: %v", err)
	}

	r := newResolver(s, newOptions(map[string]any{"seed": "hide-cycle"}))
	_, okA := r.variant("a")
	_, okB := r.variant("b")

	if okA == okB {
		t.Errorf("a drawn = %v, b drawn = %v, want exactly one", okA, okB)
	}
}

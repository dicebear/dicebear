package style

import (
	"encoding/json"
	"errors"
	"reflect"
	"slices"
	"testing"

	"github.com/dicebear/dicebear-go/v11/internal/errs"
)

// The component hiding tests mirror the describe('component hiding', ...)
// block of the JS reference suite (src/js/core/tests/Style.test.js).

var hidingRect = map[string]any{
	"type":       "element",
	"name":       "rect",
	"attributes": map[string]any{"width": "10", "height": "10"},
}

func hidingComponent(variants map[string]any) map[string]any {
	return map[string]any{"width": 10, "height": 10, "variants": variants}
}

// hidingHat is a component whose hood variant hides the given names.
func hidingHat(hides ...string) map[string]any {
	return hidingComponent(map[string]any{
		"hood": map[string]any{"elements": []any{hidingRect}, "hides": hides},
		"none": map[string]any{"elements": []any{hidingRect}},
	})
}

func hidingBeard() map[string]any {
	return hidingComponent(map[string]any{"full": map[string]any{"elements": []any{hidingRect}}})
}

func alias(source string) map[string]any {
	return map[string]any{"extends": source}
}

// hidingStyleJSON builds a definition that draws every component on the canvas.
func hidingStyleJSON(t *testing.T, components map[string]any) []byte {
	t.Helper()

	var elements []any
	for _, name := range sortedKeys(components) {
		elements = append(elements, map[string]any{"type": "component", "name": name})
	}

	raw, err := json.Marshal(map[string]any{
		"canvas":     map[string]any{"width": 10, "height": 10, "elements": elements},
		"components": components,
	})
	if err != nil {
		t.Fatalf("marshal definition: %v", err)
	}

	return raw
}

func newHidingStyle(t *testing.T, components map[string]any) *Style {
	t.Helper()

	s, err := New(hidingStyleJSON(t, components))
	if err != nil {
		t.Fatalf("New: %v", err)
	}

	return s
}

// hidingDetails returns the details of the validation error New reports.
func hidingDetails(t *testing.T, components map[string]any) []string {
	t.Helper()

	_, err := New(hidingStyleJSON(t, components))

	var ve *errs.ValidationError
	if !errors.As(err, &ve) {
		t.Fatalf("New: err = %v, want a *ValidationError", err)
	}

	return ve.Details
}

func assertRejects(t *testing.T, components map[string]any, detail string) {
	t.Helper()

	if details := hidingDetails(t, components); !slices.Contains(details, detail) {
		t.Errorf("details = %q, want them to contain %q", details, detail)
	}
}

func assertHiders(t *testing.T, s *Style, name string, want []Hider) {
	t.Helper()

	if got := s.HidersOf(name); !reflect.DeepEqual(got, want) {
		t.Errorf("HidersOf(%q) = %v, want %v", name, got, want)
	}
}

func TestHidingIndexesTheHidingVariantsOfEachComponent(t *testing.T) {
	s := newHidingStyle(t, map[string]any{"hat": hidingHat("beard"), "beard": hidingBeard()})

	assertHiders(t, s, "beard", []Hider{{Component: "hat", Variants: []string{"hood"}}})
	assertHiders(t, s, "hat", nil)
}

func TestHidingReachesTheAliasesOfABaseComponent(t *testing.T) {
	s := newHidingStyle(t, map[string]any{
		"hat":       hidingHat("beard"),
		"beard":     hidingBeard(),
		"beardEcho": alias("beard"),
	})

	assertHiders(t, s, "beardEcho", []Hider{{Component: "hat", Variants: []string{"hood"}}})
}

func TestHidingReachesOnlyTheAliasAnAliasNameNames(t *testing.T) {
	s := newHidingStyle(t, map[string]any{
		"hat":       hidingHat("beardEcho"),
		"beard":     hidingBeard(),
		"beardEcho": alias("beard"),
	})

	assertHiders(t, s, "beard", nil)
	assertHiders(t, s, "beardEcho", []Hider{{Component: "hat", Variants: []string{"hood"}}})
}

func TestHidingLetsAnAliasOfTheHidingComponentHideToo(t *testing.T) {
	s := newHidingStyle(t, map[string]any{
		"hat":     hidingHat("beard"),
		"hatTwin": alias("hat"),
		"beard":   hidingBeard(),
	})

	assertHiders(t, s, "beard", []Hider{
		{Component: "hat", Variants: []string{"hood"}},
		{Component: "hatTwin", Variants: []string{"hood"}},
	})
}

func TestHidingRejectsAnUnknownComponent(t *testing.T) {
	assertRejects(t,
		map[string]any{"hat": hidingHat("moustache"), "beard": hidingBeard()},
		`/components/hat/variants/hood/hides/0 references unknown component "moustache"`,
	)
}

// The JS port guards against names inherited from Object.prototype. Go maps
// inherit nothing, so the same name is simply unknown.
func TestHidingRejectsANameInheritedFromObjectPrototype(t *testing.T) {
	assertRejects(t,
		map[string]any{"hat": hidingHat("constructor"), "beard": hidingBeard()},
		`/components/hat/variants/hood/hides/0 references unknown component "constructor"`,
	)
}

func TestHidingRejectsHidingItsOwnComponent(t *testing.T) {
	assertRejects(t,
		map[string]any{"hat": hidingHat("hat"), "beard": hidingBeard()},
		`/components/hat/variants/hood/hides/0 hides "hat", a component of its own`,
	)
}

func TestHidingRejectsHidingItsOwnComponentThroughAnAlias(t *testing.T) {
	assertRejects(t,
		map[string]any{"hat": hidingHat("hatTwin"), "hatTwin": alias("hat"), "beard": hidingBeard()},
		`/components/hat/variants/hood/hides/0 hides "hatTwin", a component of its own`,
	)
}

func TestHidingRejectsAChainAtBothEnds(t *testing.T) {
	components := map[string]any{
		"hat": hidingHat("beard"),
		"beard": hidingComponent(map[string]any{
			"full": map[string]any{"elements": []any{hidingRect}, "hides": []string{"mouth"}},
		}),
		"mouth": hidingComponent(map[string]any{"open": map[string]any{"elements": []any{hidingRect}}}),
	}

	assertRejects(t, components,
		`/components/hat/variants/hood/hides/0 hides "beard", which hides components itself — chains are not allowed`,
	)
	assertRejects(t, components,
		`/components/beard/variants/full/hides/0 belongs to "beard", which is hidden itself — chains are not allowed`,
	)
}

func TestHidingRejectsAChainThroughAnAlias(t *testing.T) {
	assertRejects(t,
		map[string]any{
			"hat": hidingHat("beardEcho"),
			"beard": hidingComponent(map[string]any{
				"full": map[string]any{"elements": []any{hidingRect}, "hides": []string{"mouth"}},
			}),
			"beardEcho": alias("beard"),
			"mouth":     hidingComponent(map[string]any{"open": map[string]any{"elements": []any{hidingRect}}}),
		},
		`/components/hat/variants/hood/hides/0 hides "beardEcho", which hides components itself — chains are not allowed`,
	)
}

func TestHidingAcceptsSeveralComponentsHidingTheSameOne(t *testing.T) {
	s := newHidingStyle(t, map[string]any{
		"hat":   hidingHat("beard"),
		"scarf": hidingHat("beard"),
		"beard": hidingBeard(),
	})

	if got := len(s.HidersOf("beard")); got != 2 {
		t.Errorf("len(HidersOf(beard)) = %d, want 2", got)
	}
}

// Go maps iterate in random order, so the validator walks components and
// variants by sorted name and collects every error before it fails: the
// unknown names first, then the rest, each use in list order.
func TestHidingReportsEveryErrorInAStableOrder(t *testing.T) {
	components := map[string]any{
		"hat": hidingComponent(map[string]any{
			"hood": map[string]any{"elements": []any{hidingRect}, "hides": []string{"beard", "nose"}},
			"cap":  map[string]any{"elements": []any{hidingRect}, "hides": []string{"hat"}},
		}),
		"beard": hidingComponent(map[string]any{
			"full": map[string]any{"elements": []any{hidingRect}, "hides": []string{"mouth", "ear"}},
		}),
		"mouth": hidingComponent(map[string]any{"open": map[string]any{"elements": []any{hidingRect}}}),
	}

	want := []string{
		`/components/beard/variants/full/hides/1 references unknown component "ear"`,
		`/components/hat/variants/hood/hides/1 references unknown component "nose"`,
		`/components/beard/variants/full/hides/0 belongs to "beard", which is hidden itself — chains are not allowed`,
		`/components/hat/variants/cap/hides/0 hides "hat", a component of its own`,
		`/components/hat/variants/hood/hides/0 hides "beard", which hides components itself — chains are not allowed`,
	}

	for i := 0; i < 20; i++ {
		if got := hidingDetails(t, components); !slices.Equal(got, want) {
			t.Fatalf("details = %q\nwant %q", got, want)
		}
	}
}

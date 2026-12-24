package color

import (
	"math"
	"reflect"
	"testing"
)

func TestNormalizesHex(t *testing.T) {
	cases := []struct{ in, want string }{
		{"#ABC", "#aabbcc"},
		{"abcd", "#aabbccdd"},
		{"#A1B2C3", "#a1b2c3"},
	}
	for _, c := range cases {
		if got := ToHex(c.in); got != c.want {
			t.Errorf("ToHex(%q) = %q, want %q", c.in, got, c.want)
		}
	}
	if got := ToRGBHex("#aabbccdd"); got != "#aabbcc" {
		t.Errorf("ToRGBHex(#aabbccdd) = %q, want #aabbcc", got)
	}
}

func TestParsesChannels(t *testing.T) {
	if r, g, b := ParseHex("#ff8000"); r != 255 || g != 128 || b != 0 {
		t.Errorf("ParseHex(#ff8000) = %d,%d,%d", r, g, b)
	}
	if r, g, b := ParseHex("#fff"); r != 255 || g != 255 || b != 255 {
		t.Errorf("ParseHex(#fff) = %d,%d,%d", r, g, b)
	}
}

func TestLuminanceEndpoints(t *testing.T) {
	if got := Luminance("#000000"); got != 0.0 {
		t.Errorf("Luminance(#000000) = %v, want 0", got)
	}
	if got := Luminance("#ffffff"); math.Abs(got-1.0) > 1e-9 {
		t.Errorf("Luminance(#ffffff) = %v, want ~1", got)
	}
}

func TestSortsByContrastDescending(t *testing.T) {
	got := SortByContrast([]string{"#808080", "#ffffff", "#000000"}, "#000000")
	want := []string{"#ffffff", "#808080", "#000000"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("SortByContrast = %v, want %v", got, want)
	}
}

func TestFiltersExcludedAndFallsBack(t *testing.T) {
	candidates := []string{"#ff0000", "#00ff00"}

	if got := FilterNotEqualTo(candidates, []string{"#ff0000"}); !reflect.DeepEqual(got, []string{"#00ff00"}) {
		t.Errorf("FilterNotEqualTo = %v, want [#00ff00]", got)
	}
	// Excluding everything falls back to the original candidates.
	if got := FilterNotEqualTo(candidates, []string{"#ff0000", "#00ff00"}); !reflect.DeepEqual(got, candidates) {
		t.Errorf("FilterNotEqualTo (all excluded) = %v, want %v", got, candidates)
	}
}

func TestKeepsTheCandidatesThatReachEveryMinimum(t *testing.T) {
	candidates := []string{"#ffffff", "#808080", "#000000", "#808080"}
	references := []MinContrast{{"#ffffff", 3}, {"#000000", 3}}

	if got, want := FilterMinContrast(candidates, references), []string{"#808080", "#808080"}; !reflect.DeepEqual(got, want) {
		t.Errorf("FilterMinContrast = %v, want %v", got, want)
	}
	if got := FilterMinContrast(candidates, nil); !reflect.DeepEqual(got, candidates) {
		t.Errorf("FilterMinContrast (no references) = %v, want %v", got, candidates)
	}
	if got := FilterMinContrast(nil, references); len(got) != 0 {
		t.Errorf("FilterMinContrast (no candidates) = %v, want none", got)
	}
}

func TestKeepsTheClosestCandidatesWhenNonePasses(t *testing.T) {
	candidates := []string{"#333333", "#777777", "#cccccc", "777777"}
	references := []MinContrast{{"#ffffff", 10}, {"#000000", 10}}

	if got, want := FilterMinContrast(candidates, references), []string{"#777777", "777777"}; !reflect.DeepEqual(got, want) {
		t.Errorf("FilterMinContrast = %v, want %v", got, want)
	}
}

func TestDerive(t *testing.T) {
	tests := []struct {
		name, color       string
		lightness, chroma float64
		want              string
	}{
		{"no change", "#a43b38", 0, 1, "#a43b38"},
		{"toward white", "#a43b38", 0.5, 1, "#fa8880"},
		{"toward black", "#a43b38", -0.4, 1, "#5d0008"},
		{"pure white at the end", "#ffff00", 1, 2, "#ffffff"},
		{"pure black at the end", "#ffff00", -1, 2, "#000000"},
		// Clipping a channel would give #398cff, #ff6954 and #42ff3b.
		{"reduced chroma of blue", "#0000ff", 0.5, 1, "#79a4ff"},
		{"reduced chroma of red", "#ff0000", 0.5, 1, "#ffa89b"},
		{"reduced chroma of green", "#00ff00", 0.5, 1, "#b7ffb0"},
		{"alpha", "#a43b3880", 0.5, 1, "#fa888080"},
		{"alpha on white", "#a43b3880", 1, 1, "#ffffff80"},
		{"alpha on black", "#a43b3880", -1, 1, "#00000080"},
		{"short uppercase value without a prefix", "0AF8", 0, 1, "#00aaff88"},
	}

	for _, tt := range tests {
		if got := Derive(tt.color, tt.lightness, tt.chroma, ""); got != tt.want {
			t.Errorf("%s: Derive = %q, want %q", tt.name, got, tt.want)
		}
	}

	if got, want := Derive("#a43b38", 0.5, 1, "#1a1a2e00"), Derive("#a43b38", 0.5, 1, "#1a1a2e"); got != want {
		t.Errorf("the alpha channel of the target changed the result: %q, want %q", got, want)
	}
}

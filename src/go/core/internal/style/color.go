package style

// ColorDef is a read-only view over an entry in a style definition's colors
// block: the candidate values plus the contrast/exclusion constraints. The
// color math itself lives in the internal color package.
type ColorDef struct {
	Values     []string `json:"values"`
	NotEqualTo []string `json:"notEqualTo"`
	ContrastTo string   `json:"contrastTo"`

	// MinContrast holds the minimum contrast ratio to keep to other colors,
	// keyed by their names. A map has no order, so resolve the names sorted.
	MinContrast map[string]float64 `json:"minContrast"`

	// DerivedFrom names the color this one is calculated from. It is empty for
	// a color with a palette of its own, and a derived color has no Values.
	DerivedFrom string `json:"derivedFrom"`

	// Toward names the color whose lightness a derived color moves to. It is
	// empty when the target is white or black.
	Toward string `json:"toward"`

	// Lightness is how far the lightness of a derived color moves to its target.
	Lightness float64 `json:"lightness"`

	// Chroma is the factor for the chroma of a derived color, nil when unset.
	Chroma *float64 `json:"chroma"`
}

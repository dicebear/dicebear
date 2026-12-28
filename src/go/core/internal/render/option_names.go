package render

import (
	"fmt"
	"sort"
	"strings"

	"github.com/dicebear/dicebear-go/v11/internal/errs"
	"github.com/dicebear/dicebear-go/v11/internal/style"
)

var (
	componentSuffixes = []string{"Variant", "Probability"}
	colorSuffixes     = []string{"Color", "ColorFill", "ColorFillStops", "ColorAngle", "ColorOrder"}
)

// checkOptionNames checks every component, variant and color name in the
// options against the style and returns all unknown ones in one error. It
// expects options that passed validate.Options. It lives here and not in
// package validate because style imports that package.
//
// An alias shares the options of its source, so its own name is no option
// either. "background" is a color of every style. Animation names are not
// checked: ${name}Animation may address a name the style does not have.
func checkOptionNames(s *style.Style, opts map[string]any) error {
	var details []string

	for _, key := range sortedKeys(opts) {
		if name, suffix, ok := splitKey(key, componentSuffixes); ok {
			component := s.Components()[name]

			switch {
			case component == nil:
				details = append(details, fmt.Sprintf("/%s references unknown component %q", key, name))
			case component.IsAlias():
				details = append(details, fmt.Sprintf(
					"/%s references alias %q — use %q instead",
					key, name, component.SourceName()+suffix,
				))
			case suffix == "Variant":
				for _, v := range variantNames(opts[key]) {
					if _, known := component.Variants()[v.name]; !known {
						details = append(details, fmt.Sprintf("/%s%s references unknown variant %q", key, v.path, v.name))
					}
				}
			}

			continue
		}

		if name, _, ok := splitKey(key, colorSuffixes); ok && name != "background" {
			if _, known := s.Colors()[name]; !known {
				details = append(details, fmt.Sprintf("/%s references unknown color %q", key, name))
			}
		}
	}

	if len(details) > 0 {
		return &errs.ValidationError{Subject: "options", Details: details}
	}

	return nil
}

// splitKey splits key into the name and the suffix it ends with. ok is false
// when it ends with none of the suffixes.
func splitKey(key string, suffixes []string) (name, suffix string, ok bool) {
	for _, suffix := range suffixes {
		if name, ok := strings.CutSuffix(key, suffix); ok {
			return name, suffix, true
		}
	}

	return "", "", false
}

// variantRef is a variant name in a ${name}Variant value and its path below
// the option.
type variantRef struct {
	path string
	name string
}

// variantNames returns the variant names in a ${name}Variant value: a single
// name, a list of names, or a map from name to weight.
func variantNames(value any) []variantRef {
	switch value := value.(type) {
	case string:
		return []variantRef{{name: value}}
	case []any:
		refs := make([]variantRef, 0, len(value))
		for i, item := range value {
			if name, ok := item.(string); ok {
				refs = append(refs, variantRef{path: fmt.Sprintf("/%d", i), name: name})
			}
		}
		return refs
	case map[string]any:
		refs := make([]variantRef, 0, len(value))
		for _, name := range sortedKeys(value) {
			refs = append(refs, variantRef{path: "/" + name, name: name})
		}
		return refs
	}

	return nil
}

// sortedKeys returns a map's keys in sorted order.
func sortedKeys[V any](m map[string]V) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

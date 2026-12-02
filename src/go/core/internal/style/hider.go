package style

import (
	"slices"
	"sort"
)

// Hider is a component that can hide another one, with the sorted names of
// its variants that do. See Style.HidersOf.
type Hider struct {
	Component string
	Variants  []string
}

// HidesWith reports whether the given variant of the hiding component hides.
func (h Hider) HidesWith(variant string) bool {
	return slices.Contains(h.Variants, variant)
}

// computeHiders builds the index behind Style.HidersOf: for every component,
// the components and variants that can hide it. A variant hides what its
// hides list names. The name of a base component reaches its aliases too, the
// name of an alias reaches only that alias. Aliases of a hiding component hide
// as well, since they share its variants. Eager where the JS port is lazy, so
// Style stays free of mutable state. Components and variants are walked in
// sorted name order (deterministic order).
func computeHiders(components map[string]*Component) map[string][]Hider {
	index := map[string]map[string]map[string]struct{}{}

	for _, hider := range sortedKeys(components) {
		variants := components[hider].Variants()

		for _, variantName := range sortedKeys(variants) {
			for _, target := range variants[variantName].Hides {
				for _, reached := range reachedBy(components, target) {
					byHider, ok := index[reached]
					if !ok {
						byHider = map[string]map[string]struct{}{}
						index[reached] = byHider
					}

					names, ok := byHider[hider]
					if !ok {
						names = map[string]struct{}{}
						byHider[hider] = names
					}

					names[variantName] = struct{}{}
				}
			}
		}
	}

	hiders := make(map[string][]Hider, len(index))
	for name, byHider := range index {
		list := make([]Hider, 0, len(byHider))
		for _, hider := range sortedKeys(byHider) {
			list = append(list, Hider{Component: hider, Variants: sortedKeys(byHider[hider])})
		}
		hiders[name] = list
	}

	return hiders
}

// reachedBy returns the components a name in a hides list reaches, in sorted
// order: the component itself and, for a base component, its aliases. An
// unknown name reaches nothing.
func reachedBy(components map[string]*Component, target string) []string {
	component, ok := components[target]
	if !ok {
		return nil
	}

	if component.IsAlias() {
		return []string{target}
	}

	var reached []string
	for name, entry := range components {
		if entry.SourceName() == target {
			reached = append(reached, name)
		}
	}
	sort.Strings(reached)

	return reached
}

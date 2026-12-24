//! Derives every deterministic value for an avatar from the style, the user
//! options, and a seeded PRNG, exposing them as memoized named accessors.
//!
//! Like the other ports, every value the resolver picks is recorded in
//! a snapshot (`resolved`), which `Avatar::to_json` returns. The raw seed is
//! deliberately excluded. The PRNG is key-based and order-independent, so the
//! snapshot doubles as the only mutable state besides the `color_resolving`
//! stack that detects circular color references and the `hide_resolving`
//! stack that ends a hiding cycle.

use std::cell::{OnceCell, RefCell};
use std::collections::{HashMap, HashSet};

use serde_json::{Number, Value};

use crate::error::Error;
use crate::options::{Options, COLOR_ORDER_FIXED, COLOR_ORDER_RANDOM};
use crate::prng::{Prng, Range};
use crate::style::{Color, Component, Style};
use crate::utils::color;

/// The `tags` filter tokens grouped by role, as [`Resolver`] composes them.
/// Every field borrows from the memoized [`Options::tags`]. `bare_disallows` is
/// the subset of `disallows` carrying no value, kept as a lookup set for the
/// per-component narrowing.
struct TagFilter<'a> {
    allow_categories: Vec<&'a str>,
    allows: HashMap<&'a str, Vec<&'a str>>,
    bares: Vec<&'a str>,
    disallows: Vec<(&'a str, Option<&'a str>)>,
    bare_disallows: HashSet<&'a str>,
}

pub struct Resolver<'a> {
    style: &'a Style,
    options: &'a Options,
    prng: Prng,
    color_resolving: RefCell<Vec<String>>,
    hide_resolving: RefCell<Vec<String>>,
    result: RefCell<serde_json::Map<String, Value>>,
    tags: OnceCell<TagFilter<'a>>,
}

impl<'a> Resolver<'a> {
    pub fn new(style: &'a Style, options: &'a Options) -> Self {
        let prng = Prng::new(options.seed().unwrap_or_default());

        Self {
            style,
            options,
            prng,
            color_resolving: RefCell::new(Vec::new()),
            hide_resolving: RefCell::new(Vec::new()),
            result: RefCell::new(serde_json::Map::new()),
            tags: OnceCell::new(),
        }
    }

    pub fn seed(&self) -> String {
        // Deliberately not recorded — the seed is the one input kept out of the
        // resolved() snapshot, so a serialized avatar never leaks it.
        self.options.seed().unwrap_or_default()
    }

    pub fn size(&self) -> Option<f64> {
        let value = self.options.size();
        self.record("size", value.map_or(Value::Null, num_value));
        value
    }

    pub fn id_randomization(&self) -> bool {
        let value = self.options.id_randomization().unwrap_or(false);
        self.record("idRandomization", Value::from(value));
        value
    }

    pub fn animation(&self) -> bool {
        // Deliberately without PRNG involvement: whether an avatar animates
        // must not depend on the seed.
        let value = self.options.animation().unwrap_or(false);
        self.record("animation", Value::from(value));
        value
    }

    /// Whether one timeline plays. A named timeline follows its
    /// `${name}Animation` switch when the user set one, recorded under that
    /// key, and the global `animation` switch otherwise. Unnamed timelines
    /// always follow the global switch. No PRNG is involved.
    pub fn animation_plays(&self, name: Option<&str>) -> bool {
        let named = name.and_then(|name| self.options.animation_for(name).map(|flag| (name, flag)));

        match named {
            Some((name, flag)) => {
                self.record(&format!("{name}Animation"), Value::from(flag));
                flag
            }
            None => self.animation(),
        }
    }

    pub fn animation_speed(&self) -> f64 {
        self.float("animationSpeed", self.options.animation_speed(), 1.0)
    }

    /// Returns the speed factor of one timeline. A named timeline plays at
    /// its `${name}AnimationSpeed` option when the user set one, drawn under
    /// that key, and at the global factor otherwise. Unnamed timelines always
    /// follow the global factor. The option is drawn only when asked for, so
    /// a static render leaves nothing in the resolved snapshot.
    pub fn animation_speed_for(&self, name: Option<&str>) -> f64 {
        let named = name.and_then(|name| {
            self.options
                .animation_speed_for(name)
                .map(|range| (name, range))
        });

        match named {
            Some((name, range)) => self.float(&format!("{name}AnimationSpeed"), Some(range), 1.0),
            None => self.animation_speed(),
        }
    }

    /// The start offset in seconds shared by every timeline, default `0`.
    pub fn animation_delay(&self) -> f64 {
        self.float("animationDelay", self.options.animation_delay(), 0.0)
    }

    /// Returns the start offset of one timeline in seconds. A named timeline
    /// uses its `${name}AnimationDelay` option when the user set one, drawn
    /// under that key, and the global offset otherwise. Unnamed timelines
    /// always follow the global offset.
    pub fn animation_delay_for(&self, name: Option<&str>) -> f64 {
        let named = name.and_then(|name| {
            self.options
                .animation_delay_for(name)
                .map(|range| (name, range))
        });

        match named {
            Some((name, range)) => self.float(&format!("{name}AnimationDelay"), Some(range), 0.0),
            None => self.animation_delay(),
        }
    }

    /// Whether the animation CSS sits inside a `prefers-reduced-motion` media
    /// query. On by default. Renderers that ignore media queries need it off,
    /// and the app then decides about `animation` from the system setting.
    pub fn animation_respect_reduced_motion(&self) -> bool {
        let value = self
            .options
            .animation_respect_reduced_motion()
            .unwrap_or(true);
        self.record("animationRespectReducedMotion", Value::from(value));
        value
    }

    pub fn title(&self) -> Option<String> {
        let value = self.options.title();
        self.record("title", value.clone().map_or(Value::Null, Value::from));
        value
    }

    pub fn flip(&self) -> String {
        let value = self
            .prng
            .pick("flip", &self.options.flip())
            .cloned()
            .unwrap_or_else(|| "none".to_string());
        self.record("flip", Value::from(value.clone()));
        value
    }

    pub fn font_family(&self) -> String {
        let value = self
            .prng
            .pick("fontFamily", &self.options.font_family())
            .cloned()
            .unwrap_or_else(|| "system-ui".to_string());
        self.record("fontFamily", Value::from(value.clone()));
        value
    }

    pub fn font_weight(&self) -> f64 {
        let value = self
            .prng
            .pick("fontWeight", &self.options.font_weight())
            .copied()
            .unwrap_or(400.0);
        self.record("fontWeight", num_value(value));
        value
    }

    pub fn scale(&self) -> f64 {
        self.float("scale", self.options.scale(), 1.0)
    }

    pub fn border_radius(&self) -> f64 {
        self.float("borderRadius", self.options.border_radius(), 0.0)
    }

    pub fn rotate(&self) -> f64 {
        self.float("rotate", self.options.rotate(), 0.0)
    }

    pub fn translate_x(&self) -> f64 {
        self.float("translateX", self.options.translate_x(), 0.0)
    }

    pub fn translate_y(&self) -> f64 {
        self.float("translateY", self.options.translate_y(), 0.0)
    }

    /// Selects a variant for the given component, or `None` when the component
    /// is unknown, hidden by another component's variant, or rolled invisible.
    /// The pick is read back from the snapshot once made, as in the other
    /// ports, so a hiding check that resolves another component first cannot
    /// make the two calls disagree.
    pub fn variant(&self, name: &str) -> Option<String> {
        let key = format!("{name}Variant");

        if let Some(cached) = self.result.borrow().get(&key) {
            return cached.as_str().map(str::to_string);
        }

        let value = self.resolve_variant(name);
        self.record(&key, value.clone().map_or(Value::Null, Value::from));
        value
    }

    fn resolve_variant(&self, name: &str) -> Option<String> {
        let component = self.style.components().get(name)?;

        if self.is_hidden(name) || !self.is_visible(name, component) {
            return None;
        }

        let weights = self.variant_weights(component);

        self.prng.weighted_pick(&format!("{name}Variant"), &weights)
    }

    /// Builds the name -> weight map the PRNG draws a variant from. The
    /// per-component `${name}Variant` option is more specific than the global
    /// `tags` filter, so it takes precedence: when set, it fully governs the
    /// component's pool (its named variants, weighted by the option) and the
    /// tags filter is ignored for that component. The tags filter applies only
    /// where the user gave no explicit `${name}Variant` (see
    /// [`Self::tag_filtered_names`]), and falls back to every variant when
    /// neither is set. Names the style does not define are dropped, and an empty
    /// `${name}Variant` (or an empty tag result) yields no variant.
    fn variant_weights(&self, component: &Component) -> HashMap<String, f64> {
        let variants = component.variants();
        let named = self.options.component_variant(component.source_name());
        let mut weights: HashMap<String, f64> = HashMap::new();

        match named {
            Some(named) => {
                for (v, w) in named {
                    if variants.contains_key(&v) {
                        weights.insert(v, w);
                    }
                }
            }
            None if !self.options.tags().is_empty() => {
                for name in self.tag_filtered_names(component) {
                    if let Some(variant) = variants.get(&name) {
                        weights.insert(name, variant.weight());
                    }
                }
            }
            None => {
                for (v, variant) in variants {
                    weights.insert(v.clone(), variant.weight());
                }
            }
        }

        weights
    }

    /// Classifies the parsed [`Options::tags`] tokens into the allow groups,
    /// bare requirements and disallows the filter is composed from. The result
    /// depends only on the options, never on a component, so it is computed
    /// once per avatar rather than rebuilt for each of a style's components.
    /// The tokens are borrowed from the memoized [`Options::tags`], so the
    /// classification itself allocates no strings.
    fn tag_filter(&self) -> &TagFilter<'a> {
        self.tags.get_or_init(|| {
            // Insertion-ordered allow groups: category -> allowed values.
            let mut allow_categories: Vec<&'a str> = Vec::new();
            let mut allows: HashMap<&'a str, Vec<&'a str>> = HashMap::new();
            let mut bares: Vec<&'a str> = Vec::new();
            let mut disallows: Vec<(&'a str, Option<&'a str>)> = Vec::new();
            let mut bare_disallows: HashSet<&'a str> = HashSet::new();

            for token in self.options.tags() {
                let category = token.category.as_str();

                if token.negated {
                    disallows.push((category, token.value.as_deref()));

                    if token.value.is_none() {
                        bare_disallows.insert(category);
                    }
                } else if let Some(value) = token.value.as_deref() {
                    allows
                        .entry(category)
                        .or_insert_with(|| {
                            allow_categories.push(category);
                            Vec::new()
                        })
                        .push(value);
                } else if !bares.contains(&category) {
                    bares.push(category);
                }
            }

            TagFilter {
                allow_categories,
                allows,
                bares,
                disallows,
                bare_disallows,
            }
        })
    }

    /// Narrows a component's variants to the names satisfying the global `tags`
    /// filter, applying the parsed [`Options::tags`] tokens in one pass over the
    /// pool:
    ///
    /// - A positive `cat:value` token is an axis-scoped allow. Within each
    ///   category some allow mentions, a variant is kept only if it carries no
    ///   tag in that category (untouched) or matches one of the allowed values
    ///   (OR within the category). Distinct allowed categories combine with
    ///   AND, and a category no allow mentions is left unconstrained.
    /// - A bare positive `cat` token requires the category: it drops variants
    ///   that carry no tag in `cat`. It only binds where the category is in
    ///   use — a component with no `cat` tag on any variant is left untouched,
    ///   so `animation` turns on a style's opt-in animation without erasing
    ///   the components that know nothing about it.
    /// - A negative `!cat`/`!cat:value` token disallows, dropping every variant
    ///   carrying any tag in `cat` (bare) or the exact `cat:value` tag. Disallows
    ///   are checked alongside allows but always win.
    ///
    /// Returns the surviving variant names in definition order.
    fn tag_filtered_names(&self, component: &Component) -> Vec<String> {
        let TagFilter {
            allow_categories,
            allows,
            bares,
            disallows,
            bare_disallows,
        } = self.tag_filter();

        // A bare token only binds where its category is in use, so this
        // narrowing — unlike the classification — is genuinely per-component.
        let required: Vec<&str> = bares
            .iter()
            .copied()
            .filter(|category| {
                !bare_disallows.contains(category)
                    && component
                        .variants()
                        .values()
                        .any(|variant| variant.has_tag(category, None))
            })
            .collect();

        let mut names: Vec<String> = Vec::new();

        for (name, variant) in component.variants() {
            let allowed = allow_categories.iter().all(|category| {
                let values = &allows[category];
                !variant.has_tag(category, None)
                    || values
                        .iter()
                        .any(|value| variant.has_tag(category, Some(value)))
            }) && required
                .iter()
                .all(|category| variant.has_tag(category, None));
            let disallowed = disallows
                .iter()
                .any(|(category, value)| variant.has_tag(category, *value));

            if allowed && !disallowed {
                names.push(name.clone());
            }
        }

        names
    }

    pub fn color(&self, name: &str) -> Result<Vec<String>, Error> {
        let key = format!("{name}Color");

        // Memoize like the JS `#memo`: a color already resolved this pass is
        // returned from the snapshot instead of being recomputed. Without it, a
        // graph where each color references the next via both `contrastTo` and
        // `notEqualTo` re-resolves exponentially (a schema-valid DoS).
        if let Some(cached) = self.cached_color(&key) {
            return Ok(cached);
        }

        let value = self.resolve_color(name)?;
        self.record(&key, Value::from(value.clone()));
        Ok(value)
    }

    /// Reads an already-resolved color list back out of the snapshot, or `None`
    /// if this color has not been resolved yet this pass.
    fn cached_color(&self, key: &str) -> Option<Vec<String>> {
        self.result.borrow().get(key).map(|value| {
            value
                .as_array()
                .map(|items| {
                    items
                        .iter()
                        .filter_map(|item| item.as_str().map(str::to_string))
                        .collect()
                })
                .unwrap_or_default()
        })
    }

    pub fn color_fill(&self, name: &str) -> String {
        let fills = self.options.color_fill(name);
        let value = match self.derived_from(name) {
            Some(source) if fills.is_empty() => self.color_fill(source),
            _ => self
                .prng
                .pick(&format!("{name}ColorFill"), &fills)
                .cloned()
                .unwrap_or_else(|| "solid".to_string()),
        };
        self.record(&format!("{name}ColorFill"), Value::from(value.clone()));
        value
    }

    pub fn color_angle(&self, name: &str) -> f64 {
        let key = format!("{name}ColorAngle");
        let range = self.options.color_angle(name);

        match self.derived_from(name) {
            Some(source) if range.is_none() => {
                let value = self.color_angle(source);
                self.record(&key, num_value(value));
                value
            }
            _ => self.float(&key, range, 0.0),
        }
    }

    pub fn color_order(&self, name: &str) -> String {
        // Deliberately not recorded: unlike colorFill this is no PRNG pick, so
        // it stays out of the resolved() snapshot.
        self.options.color_order(name).unwrap_or_else(|| {
            self.derived_from(name).map_or_else(
                || COLOR_ORDER_RANDOM.to_string(),
                |source| self.color_order(source),
            )
        })
    }

    /// Returns `(rotate, translate_x, translate_y, scale)` for a component, each
    /// recorded as `{name}Rotate` / `{name}TranslateX` / … in the snapshot.
    pub fn component_transform(&self, name: &str) -> (f64, f64, f64, f64) {
        let component = self.style.components().get(name);

        (
            self.float(
                &format!("{name}Rotate"),
                component.and_then(Component::rotate),
                0.0,
            ),
            self.float(
                &format!("{name}TranslateX"),
                component.and_then(|c| c.translate().x()),
                0.0,
            ),
            self.float(
                &format!("{name}TranslateY"),
                component.and_then(|c| c.translate().y()),
                0.0,
            ),
            self.float(
                &format!("{name}Scale"),
                component.and_then(Component::scale),
                1.0,
            ),
        )
    }

    /// An informational snapshot of every value the resolver picked. Unset
    /// (`null`) entries are filtered out; the raw seed is excluded.
    pub fn resolved(&self) -> Value {
        let map: serde_json::Map<String, Value> = self
            .result
            .borrow()
            .iter()
            .filter(|(_, value)| !value.is_null())
            .map(|(key, value)| (key.clone(), value.clone()))
            .collect();

        Value::Object(map)
    }

    fn probability(&self, component: &Component) -> f64 {
        self.options
            .component_probability(component.source_name())
            .unwrap_or(component.probability())
    }

    /// Whether a variant picked for another component hides this one. It wins
    /// over the `${name}Probability` and `${name}Variant` options. The PRNG
    /// draws by key, so resolving the hiding component early changes none of
    /// its picks, and a hidden component draws nothing.
    ///
    /// The validator rules out chains, so for a valid style this looks one
    /// step ahead. Should a cycle slip through anyway, a component met again
    /// on the way counts as not hidden, so the cycle ends instead of
    /// recursing.
    fn is_hidden(&self, name: &str) -> bool {
        if self.hide_resolving.borrow().iter().any(|n| n == name) {
            return false;
        }

        self.hide_resolving.borrow_mut().push(name.to_string());

        let hidden = self.style.hiders_of(name).iter().any(|hider| {
            self.variant(hider.component())
                .is_some_and(|variant| hider.variants().contains(&variant))
        });

        self.hide_resolving.borrow_mut().pop();

        hidden
    }

    fn is_visible(&self, name: &str, component: &Component) -> bool {
        self.prng
            .bool(&format!("{name}Probability"), self.probability(component))
    }

    /// Resolves a named color to its final stop list, applying contrast sorting
    /// and the `notEqualTo` and `minContrast` filters from the style definition.
    /// Returns [`Error::CircularColorReference`] when colors reference each other
    /// in a cycle.
    ///
    /// A user-set `${name}ColorOrder: 'fixed'` pins the candidates to their
    /// given order, whether they come from the option or from the style's
    /// palette: the shuffle and the contrast sort are skipped (the
    /// `notEqualTo` and `minContrast` filters still apply), and the gradient stop
    /// count defaults to the number of candidates instead of 2.
    ///
    /// A derived color takes whatever the user did not set for it from its
    /// source: the colors, which are calculated then, but also the fill, the
    /// number of stops, the angle and the order. Colors of its own turn it into
    /// an ordinary color without constraints.
    fn resolve_color(&self, name: &str) -> Result<Vec<String>, Error> {
        let style_color = self.style.colors().get(name);
        let user_colors = self.options.color(name);
        let fixed = self.color_order(name) == COLOR_ORDER_FIXED;
        let derived_from = style_color
            .and_then(Color::derived_from)
            .filter(|_| user_colors.is_none());
        let source: Vec<String> = user_colors
            .or_else(|| style_color.map(|c| c.values().to_vec()))
            .unwrap_or_default();

        let candidates: Vec<String> = source.iter().map(|c| color::to_hex(c)).collect();
        let fill = self.color_fill(name);
        let stops = if fill == "solid" {
            1
        } else {
            self.color_fill_stops(name, if fixed { candidates.len() } else { 2 })
        };

        let Some(style_color) = style_color else {
            let ordered = self.order(name, candidates, fixed);
            return Ok(ordered.into_iter().take(stops).collect());
        };

        if self.color_resolving.borrow().iter().any(|n| n == name) {
            let mut chain = self.color_resolving.borrow().clone();
            chain.push(name.to_string());
            return Err(Error::CircularColorReference(chain));
        }

        self.color_resolving.borrow_mut().push(name.to_string());
        // Derive the color or apply its constraints, then always pop the stack
        // (even on error).
        let outcome = match derived_from {
            Some(source) => self.derive_colors(name, style_color, source),
            None => self
                .apply_color_constraints(name, style_color, candidates, fixed)
                .map(|colors| colors.into_iter().take(stops).collect()),
        };
        self.color_resolving.borrow_mut().pop();

        outcome
    }

    /// The source of a derived color, `None` for any other color.
    fn derived_from(&self, name: &str) -> Option<&'a str> {
        self.style.colors().get(name).and_then(Color::derived_from)
    }

    /// Calculates the stops of a derived color, one for every stop of its source
    /// and in the same order. Draws nothing from the PRNG for the colors, so a
    /// derived color never changes another pick. A fill or a stop count set for
    /// the derived color itself can only take stops away.
    fn derive_colors(
        &self,
        name: &str,
        style_color: &Color,
        derived_from: &str,
    ) -> Result<Vec<String>, Error> {
        let source = self.color(derived_from)?;
        // Without a color to move to, `derive` falls back to white.
        let target = match style_color.toward() {
            Some(toward) => self.color(toward)?.into_iter().next(),
            None => None,
        };
        let stops = if self.color_fill(name) == "solid" {
            1
        } else {
            match self.options.color_fill_stops(name) {
                Some(_) => self.color_fill_stops(name, source.len()),
                None => source.len(),
            }
        };

        Ok(source
            .iter()
            .take(stops)
            .map(|c| {
                color::derive(
                    c,
                    style_color.lightness(),
                    style_color.chroma(),
                    target.as_deref(),
                )
            })
            .collect())
    }

    fn apply_color_constraints(
        &self,
        name: &str,
        style_color: &Color,
        mut candidates: Vec<String>,
        fixed: bool,
    ) -> Result<Vec<String>, Error> {
        if let Some(reference) = style_color.contrast_to() {
            if !fixed {
                if let Some(ref_color) = self.color(reference)?.into_iter().next() {
                    candidates = color::sort_by_contrast(&candidates, &ref_color);
                }
            }
        }

        if !style_color.not_equal_to().is_empty() {
            let mut excluded: Vec<String> = Vec::new();
            for reference in style_color.not_equal_to() {
                excluded.extend(self.color(reference)?);
            }
            candidates = color::filter_not_equal_to(&candidates, &excluded);
        }

        // Skip the shuffle when sorted by contrast, to preserve that ordering.
        let ordered = if style_color.contrast_to().is_some() {
            candidates
        } else {
            self.order(name, candidates, fixed)
        };

        // Filtered after the shuffle, so that a color only changes where it
        // broke the rule: a shorter list would be shuffled differently.
        let references = self.min_contrast_references(style_color)?;

        Ok(color::filter_min_contrast(&ordered, &references))
    }

    /// Resolves the colors a `minContrast` object refers to and pairs every stop
    /// with the minimum of its group. The names are resolved in sorted order, so
    /// the order of the keys never decides which circular reference is reported.
    fn min_contrast_references(&self, style_color: &Color) -> Result<Vec<(String, f64)>, Error> {
        let mut minimums: Vec<(&String, &Number)> = style_color.min_contrast().iter().collect();
        minimums.sort_by_key(|&(name, _)| name);

        let mut references = Vec::new();
        for (name, minimum) in minimums {
            // `as_f64` only fails for numbers the schema rejects.
            let ratio = minimum.as_f64().unwrap_or(1.0);
            for color in self.color(name)? {
                references.push((color, ratio));
            }
        }

        Ok(references)
    }

    /// Applies `${name}ColorOrder` to the candidate list. `random` shuffles via
    /// the PRNG, `fixed` keeps the candidates as given, duplicates included.
    fn order(&self, name: &str, candidates: Vec<String>, fixed: bool) -> Vec<String> {
        if fixed {
            candidates
        } else {
            self.prng.shuffle(&format!("{name}Color"), &candidates)
        }
    }

    fn color_fill_stops(&self, name: &str, fallback: usize) -> usize {
        match (self.options.color_fill_stops(name), self.derived_from(name)) {
            (Some(range), _) => self
                .prng
                .integer(&format!("{name}ColorFillStops"), &range)
                .max(0) as usize,
            (None, Some(source)) => self.color_fill_stops(source, fallback),
            (None, None) => fallback,
        }
    }

    fn float(&self, key: &str, range: Option<Range>, fallback: f64) -> f64 {
        let value = match range {
            Some(range) => self.prng.float(key, &range),
            None => fallback,
        };
        self.record(key, num_value(value));
        value
    }

    fn record(&self, key: &str, value: Value) {
        let mut result = self.result.borrow_mut();
        if !result.contains_key(key) {
            result.insert(key.to_string(), value);
        }
    }
}

/// Serializes a numeric pick the way the JS port does: a whole number becomes a
/// JSON integer (`256`), not a float (`256.0`), so `Avatar::to_json` matches the
/// other ports byte-for-byte. Fractional and out-of-range values stay `f64`.
fn num_value(value: f64) -> Value {
    if value.fract() == 0.0 && value.abs() < 9_007_199_254_740_992.0 {
        Value::from(value as i64)
    } else {
        Value::from(value)
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{json, Value};

    use super::Resolver;
    use crate::error::Error;
    use crate::options::Options;
    use crate::style::Style;
    use crate::utils::color::derive;

    const MINIMAL_STYLE: &str = r#"{"canvas":{"width":100,"height":100,"elements":[]}}"#;

    /// Mirrors the JS test fixture: `hair.notEqualTo = skin` and
    /// `background.contrastTo = skin`.
    fn style_with_colors() -> Style {
        Style::from_str(
            r##"{
                "canvas": { "width": 100, "height": 100, "elements": [] },
                "colors": {
                    "skin": { "values": ["#f0c8a0", "#d4a574", "#8d5524"] },
                    "hair": { "values": ["#2c1b18", "#b55239", "#d6b370"], "notEqualTo": ["skin"] },
                    "background": { "values": ["#ffffff", "#000000", "#cccccc"], "contrastTo": "skin" }
                }
            }"##,
        )
        .unwrap()
    }

    fn resolve(style: &Style, options: Value, name: &str) -> Vec<String> {
        let options = Options::new(options);
        let resolver = Resolver::new(style, &options);

        resolver.color(name).unwrap()
    }

    #[test]
    fn color_order_defaults_to_random() {
        let style = Style::from_str(MINIMAL_STYLE).unwrap();
        let options = Options::new(json!({ "seed": "order-default" }));
        let resolver = Resolver::new(&style, &options);

        assert_eq!(resolver.color_order("skin"), "random");
    }

    #[test]
    fn fixed_order_keeps_the_given_order_for_gradient_fills() {
        let style = Style::from_str(MINIMAL_STYLE).unwrap();
        let colors = resolve(
            &style,
            json!({
                "seed": "order-fixed",
                "skinColor": ["#0055a4", "#ffffff", "#ef4135"],
                "skinColorFill": "linear",
                "skinColorOrder": "fixed",
            }),
            "skin",
        );

        assert_eq!(colors, vec!["#0055a4", "#ffffff", "#ef4135"]);
    }

    #[test]
    fn fixed_order_keeps_the_order_for_every_seed() {
        let style = Style::from_str(MINIMAL_STYLE).unwrap();

        for i in 0..20 {
            let colors = resolve(
                &style,
                json!({
                    "seed": format!("order-fixed-{i}"),
                    "skinColor": ["#0055a4", "#ffffff", "#ef4135"],
                    "skinColorFill": "linear",
                    "skinColorOrder": "fixed",
                }),
                "skin",
            );

            assert_eq!(colors, vec!["#0055a4", "#ffffff", "#ef4135"]);
        }
    }

    #[test]
    fn fixed_order_defaults_the_stop_count_to_the_number_of_colors() {
        let style = Style::from_str(MINIMAL_STYLE).unwrap();
        let colors = resolve(
            &style,
            json!({
                "seed": "order-stops",
                "skinColor": ["#ff0000", "#00ff00", "#0000ff", "#ffffff"],
                "skinColorFill": "linear",
                "skinColorOrder": "fixed",
            }),
            "skin",
        );

        assert_eq!(colors.len(), 4);
    }

    #[test]
    fn fixed_order_respects_an_explicit_stop_count() {
        let style = Style::from_str(MINIMAL_STYLE).unwrap();
        let colors = resolve(
            &style,
            json!({
                "seed": "order-explicit-stops",
                "skinColor": ["#0055a4", "#ffffff", "#ef4135"],
                "skinColorFill": "linear",
                "skinColorFillStops": 2,
                "skinColorOrder": "fixed",
            }),
            "skin",
        );

        assert_eq!(colors, vec!["#0055a4", "#ffffff"]);
    }

    #[test]
    fn fixed_order_always_uses_the_first_color_for_solid_fills() {
        let style = Style::from_str(MINIMAL_STYLE).unwrap();
        let colors = resolve(
            &style,
            json!({
                "seed": "order-solid",
                "skinColor": ["#ef4135", "#0055a4"],
                "skinColorOrder": "fixed",
            }),
            "skin",
        );

        assert_eq!(colors, vec!["#ef4135"]);
    }

    #[test]
    fn fixed_order_skips_contrast_sorting() {
        // background.contrastTo = skin: by default the strongest-contrast
        // candidate comes first, with a fixed order the user's first color wins.
        let style = style_with_colors();
        let options = json!({
            "seed": "order-contrast",
            "skinColor": "#000000",
            "backgroundColor": ["#111111", "#ffffff"],
        });

        let mut fixed = options.clone();
        fixed["backgroundColorOrder"] = json!("fixed");

        assert_eq!(resolve(&style, options, "background"), vec!["#ffffff"]);
        assert_eq!(resolve(&style, fixed, "background"), vec!["#111111"]);
    }

    /// A light tone of `icon` that moves toward `ground`.
    fn derived_style() -> Style {
        colored(json!({
            "ground": { "values": ["#def8e8"] },
            "icon": { "values": ["#a43b38", "#1034b1", "#007956", "#ffd54f"] },
            "light": { "derivedFrom": "icon", "toward": "ground", "lightness": 0.5, "chroma": 0.75 },
        }))
    }

    fn colored(colors: Value) -> Style {
        let definition = json!({
            "canvas": { "width": 100, "height": 100, "elements": [] },
            "colors": colors,
        });

        Style::from_str(&definition.to_string()).unwrap()
    }

    fn lighter(color: &str, target: &str) -> String {
        derive(color, 0.5, 0.75, Some(target))
    }

    #[test]
    fn derived_color_follows_its_source() {
        let style = derived_style();
        let mut seen = std::collections::BTreeSet::new();

        for i in 0..40 {
            let options = Options::new(json!({ "seed": format!("derived-{i}") }));
            let resolver = Resolver::new(&style, &options);
            // Asked for first, so the derived color has to resolve its source.
            let light = resolver.color("light").unwrap();
            let icon = resolver.color("icon").unwrap();

            assert_eq!(light, vec![lighter(&icon[0], "#def8e8")]);
            seen.extend(icon);
        }

        assert_eq!(seen.len(), 4);
    }

    #[test]
    fn derived_color_follows_colors_the_user_sets() {
        let style = derived_style();
        // Without a color for the target it moves toward white, and a gradient
        // counts with its first stop.
        for (ground, target) in [
            (json!("#111111"), "#111111"),
            (json!([]), "#ffffff"),
            (json!(["#1a1a2e", "#def8e8"]), "#1a1a2e"),
        ] {
            let options = json!({
                "iconColor": "#61206f",
                "groundColor": ground,
                "groundColorFill": "linear",
                "groundColorOrder": "fixed",
            });

            assert_eq!(
                resolve(&style, options, "light"),
                vec![lighter("#61206f", target)]
            );
        }

        assert!(resolve(&style, json!({ "iconColor": [] }), "light").is_empty());
    }

    #[test]
    fn derived_color_takes_over_the_gradient_of_its_source() {
        let style = derived_style();
        let options = Options::new(json!({
            "seed": "gradient",
            "iconColorFill": "radial",
            "iconColorFillStops": 3,
            "iconColorAngle": [10, 80],
        }));
        let resolver = Resolver::new(&style, &options);
        let light = resolver.color("light").unwrap();
        let expected: Vec<String> = resolver
            .color("icon")
            .unwrap()
            .iter()
            .map(|c| lighter(c, "#def8e8"))
            .collect();

        assert_eq!(light.len(), 3);
        assert_eq!(light, expected);
        assert_eq!(resolver.color_fill("light"), "radial");
        assert_eq!(resolver.color_angle("light"), resolver.color_angle("icon"));
        assert_ne!(resolver.color_angle("light"), 0.0);
    }

    #[test]
    fn derived_color_prefers_its_own_options() {
        let style = derived_style();
        let options = Options::new(json!({
            "iconColorFill": "linear",
            "iconColorFillStops": 4,
            "iconColorAngle": 45,
            "lightColorFill": "radial",
            "lightColorFillStops": 2,
            "lightColorAngle": 90,
        }));
        let resolver = Resolver::new(&style, &options);
        let expected: Vec<String> = resolver.color("icon").unwrap()[..2]
            .iter()
            .map(|c| lighter(c, "#def8e8"))
            .collect();

        assert_eq!(resolver.color("light").unwrap(), expected);
        assert_eq!(resolver.color_fill("light"), "radial");
        assert_eq!(resolver.color_angle("light"), 90.0);

        let options = json!({ "iconColorFill": "linear", "lightColorFill": "solid" });
        let first = resolve(&style, options.clone(), "icon").remove(0);

        assert_eq!(
            resolve(&style, options, "light"),
            vec![lighter(&first, "#def8e8")]
        );
    }

    #[test]
    fn derived_color_with_own_colors_behaves_like_an_ordinary_color() {
        let own = json!(["#ff00ff", "#00ffff", "#ffff00", "#808080"]);
        let style = derived_style();
        let plain = colored(json!({ "light": { "values": own } }));

        for i in 0..40 {
            let seed = format!("own-{i}");

            assert_eq!(
                resolve(&style, json!({ "seed": seed, "lightColor": own }), "light"),
                resolve(&plain, json!({ "seed": seed }), "light")
            );
        }

        // The order and the stop count still come from the source.
        let options = json!({
            "lightColor": own,
            "iconColorFill": "linear",
            "iconColorFillStops": 3,
            "iconColorOrder": "fixed",
        });

        assert_eq!(
            resolve(&style, options, "light"),
            vec!["#ff00ff", "#00ffff", "#ffff00"]
        );
    }

    #[test]
    fn circular_derived_color_is_reported() {
        let style = colored(json!({
            "a": { "derivedFrom": "b", "lightness": 0.5 },
            "b": { "values": ["#ffffff", "#000000"], "minContrast": { "a": 2 } },
        }));
        let options = Options::new(json!({}));

        match Resolver::new(&style, &options).color("a") {
            Err(Error::CircularColorReference(chain)) => assert_eq!(chain, vec!["a", "b", "a"]),
            _ => panic!("expected a circular color reference error"),
        }
    }

    const PALETTE: [&str; 5] = ["#241d22", "#b48c50", "#f1d792", "#dfb868", "#9b3025"];

    /// Colors of `hair` over several seeds, as a sorted list of unique values.
    fn hair_over(colors: Value, options: Value) -> Vec<String> {
        let definition = json!({
            "canvas": { "width": 100, "height": 100, "elements": [] },
            "colors": colors,
        });
        let style = Style::from_str(&definition.to_string()).unwrap();
        let mut picked = std::collections::BTreeSet::new();

        for i in 0..60 {
            let mut options = options.clone();
            options["seed"] = json!(format!("min-contrast-{i}"));
            picked.extend(resolve(&style, options, "hair"));
        }

        picked.into_iter().collect()
    }

    fn hair_on_skin(skin: Value) -> Value {
        json!({
            "skin": { "values": skin },
            "hair": { "values": PALETTE, "minContrast": { "skin": 1.4 } },
        })
    }

    #[test]
    fn min_contrast_picks_among_the_colors_that_pass() {
        assert_eq!(
            hair_over(hair_on_skin(json!(["#f4d7c3"])), json!({})),
            vec!["#241d22", "#9b3025", "#b48c50"]
        );
    }

    #[test]
    fn min_contrast_compares_against_every_stop_of_the_reference() {
        assert_eq!(
            hair_over(
                hair_on_skin(json!(["#f4d7c3", "#3b2219"])),
                json!({ "skinColorFill": "linear" })
            ),
            vec!["#9b3025", "#b48c50"]
        );
    }

    #[test]
    fn min_contrast_uses_the_closest_color_when_none_passes() {
        assert_eq!(
            hair_over(
                hair_on_skin(json!(["#f4d7c3"])),
                json!({ "hairColor": ["#f8e0c8", "#ffe8d0"] })
            ),
            vec!["#ffe8d0"]
        );
    }

    #[test]
    fn min_contrast_has_no_effect_when_the_reference_has_no_colors() {
        let mut all = PALETTE;
        all.sort_unstable();

        for reference in ["background", "unknown"] {
            let colors =
                json!({ "hair": { "values": PALETTE, "minContrast": { (reference): 21 } } });

            assert_eq!(hair_over(colors, json!({})), all);
        }
    }

    #[test]
    fn min_contrast_applies_to_a_background_set_by_the_user() {
        assert_eq!(
            hair_over(
                json!({ "hair": { "values": PALETTE, "minContrast": { "background": 4.5 } } }),
                json!({ "backgroundColor": "#f4d7c3" })
            ),
            vec!["#241d22", "#9b3025"]
        );
    }

    #[test]
    fn min_contrast_requires_the_minimum_of_every_reference() {
        for minimums in [
            json!({ "skin": 1.4, "shirt": 3 }),
            json!({ "shirt": 3, "skin": 1.4 }),
        ] {
            let colors = json!({
                "skin": { "values": ["#f4d7c3"] },
                "shirt": { "values": ["#241d22"] },
                "hair": { "values": PALETTE, "minContrast": minimums },
            });

            assert_eq!(hair_over(colors, json!({})), vec!["#b48c50"]);
        }
    }

    #[test]
    fn circular_min_contrast_reports_the_name_that_sorts_first() {
        let style = Style::from_str(
            r##"{
                "canvas": { "width": 100, "height": 100, "elements": [] },
                "colors": {
                    "a": { "values": ["#000000"], "minContrast": { "c": 2, "b": 2 } },
                    "b": { "values": ["#ffffff"], "notEqualTo": ["a"] },
                    "c": { "values": ["#ffffff"], "notEqualTo": ["a"] }
                }
            }"##,
        )
        .unwrap();
        let options = Options::new(json!({ "seed": "circular-min-contrast-test" }));
        let resolver = Resolver::new(&style, &options);

        // Both: the failed attempt must not leave names on the stack.
        for (name, expected) in [("a", ["a", "b", "a"]), ("b", ["b", "a", "b"])] {
            match resolver.color(name) {
                Err(Error::CircularColorReference(chain)) => {
                    assert_eq!(chain, expected);
                }
                _ => panic!("expected a circular color reference error"),
            }
        }
    }

    #[test]
    fn fixed_order_still_applies_not_equal_to_filtering() {
        // hair.notEqualTo = skin
        let style = style_with_colors();
        let colors = resolve(
            &style,
            json!({
                "seed": "order-not-equal",
                "skinColor": "#2c1b18",
                "hairColor": ["#2c1b18", "#b55239", "#d6b370"],
                "hairColorFill": "linear",
                "hairColorOrder": "fixed",
            }),
            "hair",
        );

        assert_eq!(colors, vec!["#b55239", "#d6b370"]);
    }

    #[test]
    fn fixed_order_keeps_a_style_palette_in_definition_order() {
        // Without user-supplied colors, 'fixed' uses the palette as the style
        // lists it, for every seed.
        let style = style_with_colors();

        for i in 0..5 {
            let colors = resolve(
                &style,
                json!({
                    "seed": format!("order-style-{i}"),
                    "skinColorFill": "linear",
                    "skinColorFillStops": 3,
                    "skinColorOrder": "fixed",
                }),
                "skin",
            );

            assert_eq!(colors, vec!["#f0c8a0", "#d4a574", "#8d5524"]);
        }
    }

    #[test]
    fn fixed_order_skips_contrast_sorting_for_a_style_palette() {
        // background.contrastTo = skin: the contrast sort would put black
        // first against a white skin, the fixed order keeps white first.
        let style = style_with_colors();
        let colors = resolve(
            &style,
            json!({
                "seed": "order-style-contrast",
                "skinColor": "#ffffff",
                "backgroundColorOrder": "fixed",
            }),
            "background",
        );

        assert_eq!(colors, vec!["#ffffff"]);
    }

    #[test]
    fn fixed_order_defaults_the_stop_count_to_the_palette_size() {
        let style = style_with_colors();
        let colors = resolve(
            &style,
            json!({
                "seed": "order-style-stops",
                "skinColorFill": "linear",
                "skinColorOrder": "fixed",
            }),
            "skin",
        );

        assert_eq!(colors, vec!["#f0c8a0", "#d4a574", "#8d5524"]);
    }

    #[test]
    fn animation_speed_lets_the_specific_option_win_over_the_global_one() {
        let style = Style::from_str(MINIMAL_STYLE).unwrap();
        let options = Options::new(json!({
            "animationSpeed": 0.5,
            "blinkAnimationSpeed": 2
        }));
        let resolver = Resolver::new(&style, &options);

        assert_eq!(resolver.animation_speed_for(Some("blink")), 2.0);
        assert_eq!(resolver.animation_speed_for(Some("sway")), 0.5);
        assert_eq!(resolver.animation_speed_for(None), 0.5);

        let resolved = resolver.resolved();

        assert_eq!(resolved["blinkAnimationSpeed"], json!(2));
        assert!(resolved.get("swayAnimationSpeed").is_none());
    }

    #[test]
    fn animation_speed_draws_a_specific_range_under_its_own_key() {
        let style = Style::from_str(MINIMAL_STYLE).unwrap();
        let options = json!({
            "seed": "x",
            "blinkAnimationSpeed": [0.5, 2],
            "swayAnimationSpeed": [0.5, 2]
        });
        let named = Options::new(options.clone());
        let resolver = Resolver::new(&style, &named);
        let blink = resolver.animation_speed_for(Some("blink"));

        assert!((0.5..=2.0).contains(&blink));
        assert_ne!(blink, resolver.animation_speed_for(Some("sway")));

        // The named key is not the global key, so the same seed and range
        // yield a different draw.
        let global = Options::new(json!({ "seed": "x", "animationSpeed": [0.5, 2] }));

        assert_ne!(blink, Resolver::new(&style, &global).animation_speed());

        let again = Options::new(options);

        assert_eq!(
            Resolver::new(&style, &again).animation_speed_for(Some("blink")),
            blink
        );
    }

    #[test]
    fn animation_plays_lets_a_named_switch_win_over_the_global_one() {
        let style = Style::from_str(MINIMAL_STYLE).unwrap();
        let on = Options::new(json!({ "animation": false, "blinkAnimation": true }));
        let resolver = Resolver::new(&style, &on);

        assert!(resolver.animation_plays(Some("blink")));
        assert!(!resolver.animation_plays(Some("sway")));
        assert!(!resolver.animation_plays(None));

        let resolved = resolver.resolved();

        assert_eq!(resolved["blinkAnimation"], json!(true));
        assert!(resolved.get("swayAnimation").is_none());

        let off = Options::new(json!({ "animation": true, "blinkAnimation": false }));
        let resolver = Resolver::new(&style, &off);

        assert!(!resolver.animation_plays(Some("blink")));
        assert!(resolver.animation_plays(Some("sway")));
        assert!(resolver.animation_plays(None));
    }

    #[test]
    fn animation_delay_lets_a_named_delay_win_over_the_global_one() {
        let style = Style::from_str(MINIMAL_STYLE).unwrap();
        let options = Options::new(json!({ "animationDelay": 1, "blinkAnimationDelay": -2 }));
        let resolver = Resolver::new(&style, &options);

        assert_eq!(resolver.animation_delay(), 1.0);
        assert_eq!(resolver.animation_delay_for(Some("blink")), -2.0);
        assert_eq!(resolver.animation_delay_for(Some("sway")), 1.0);
        assert_eq!(resolver.animation_delay_for(None), 1.0);

        let unset = Options::new(json!({}));

        assert_eq!(
            Resolver::new(&style, &unset).animation_delay_for(Some("blink")),
            0.0
        );
    }

    #[test]
    fn animation_delay_draws_a_range_under_its_own_key_seeded() {
        let style = Style::from_str(MINIMAL_STYLE).unwrap();
        let options = json!({
            "seed": "x",
            "animationDelay": [0, 3],
            "blinkAnimationDelay": [0, 3]
        });
        let first = Options::new(options.clone());
        let resolver = Resolver::new(&style, &first);
        let global = resolver.animation_delay();
        let blink = resolver.animation_delay_for(Some("blink"));

        assert!((0.0..=3.0).contains(&global));
        assert!((0.0..=3.0).contains(&blink));
        assert_ne!(global, blink);

        let again = Options::new(options);

        assert_eq!(
            Resolver::new(&style, &again).animation_delay_for(Some("blink")),
            blink
        );
    }

    mod hiding {
        use serde_json::{json, Map, Value};

        use super::super::Resolver;
        use crate::options::Options;
        use crate::style::Style;

        fn rect() -> Value {
            json!({ "type": "element", "name": "rect", "attributes": { "width": "10", "height": "10" } })
        }

        fn component(variants: Value) -> Value {
            json!({ "width": 10, "height": 10, "variants": variants })
        }

        /// A hat whose `hood` hides `hides`, a beard, and `more` components.
        fn definition(hides: &[&str], more: Value) -> Value {
            let mut components = Map::new();

            components.insert(
                "hat".into(),
                component(json!({
                    "hood": { "elements": [rect()], "hides": hides },
                    "none": { "elements": [rect()] },
                })),
            );
            components.insert(
                "beard".into(),
                component(json!({
                    "full": { "elements": [rect()] },
                    "short": { "elements": [rect()] },
                })),
            );

            if let Value::Object(more) = more {
                components.extend(more);
            }

            json!({
                "canvas": { "width": 10, "height": 10, "elements": [] },
                "components": components,
            })
        }

        fn hiding() -> Style {
            Style::from_value(definition(&["beard"], json!({}))).unwrap()
        }

        /// The same style without `hides`.
        fn plain() -> Style {
            let mut definition = definition(&["beard"], json!({}));

            definition["components"]["hat"]["variants"]["hood"]
                .as_object_mut()
                .unwrap()
                .remove("hides");

            Style::from_value(definition).unwrap()
        }

        fn seeds() -> impl Iterator<Item = String> {
            (0..40).map(|i| format!("hide-{i}"))
        }

        fn variant(style: &Style, options: Value, name: &str) -> Option<String> {
            let options = Options::new(options);

            Resolver::new(style, &options).variant(name)
        }

        #[test]
        fn hides_a_component_while_the_hiding_variant_is_picked() {
            let style = hiding();
            let mut picks = Vec::new();

            for seed in seeds() {
                let options = Options::new(json!({ "seed": seed }));
                let resolver = Resolver::new(&style, &options);
                let hat = resolver.variant("hat");

                assert_eq!(
                    resolver.variant("beard").is_none(),
                    hat.as_deref() == Some("hood"),
                    "{seed}"
                );
                picks.push(hat.unwrap());
            }

            picks.sort();
            picks.dedup();
            assert_eq!(picks, ["hood", "none"]);
        }

        #[test]
        fn changes_no_other_pick() {
            let (hiding, plain) = (hiding(), plain());

            for seed in seeds() {
                let options = json!({ "seed": seed });
                let hat = variant(&hiding, options.clone(), "hat");

                assert_eq!(hat, variant(&plain, options.clone(), "hat"), "{seed}");

                if hat.as_deref() != Some("hood") {
                    assert_eq!(
                        variant(&hiding, options.clone(), "beard"),
                        variant(&plain, options, "beard"),
                        "{seed}"
                    );
                }
            }
        }

        #[test]
        fn does_not_depend_on_which_component_is_resolved_first() {
            let style = hiding();

            for seed in seeds() {
                let options = Options::new(json!({ "seed": seed }));
                let first = Resolver::new(&style, &options);
                let second = Resolver::new(&style, &options);
                let beard = first.variant("beard");

                second.variant("hat");
                assert_eq!(second.variant("beard"), beard, "{seed}");
            }
        }

        #[test]
        fn wins_over_the_probability_and_variant_options() {
            let options = json!({
                "seed": "hide-options",
                "hatVariant": "hood",
                "beardProbability": 100,
                "beardVariant": "full",
            });

            assert_eq!(variant(&hiding(), options, "beard"), None);
        }

        #[test]
        fn hides_nothing_while_the_hiding_component_is_invisible() {
            let style = hiding();
            let options = Options::new(json!({
                "seed": "hide-invisible",
                "hatVariant": "hood",
                "hatProbability": 0,
            }));
            let resolver = Resolver::new(&style, &options);

            assert_eq!(resolver.variant("hat"), None);
            assert!(resolver.variant("beard").is_some());
        }

        #[test]
        fn hides_the_aliases_of_a_base_component() {
            let style = Style::from_value(definition(
                &["beard"],
                json!({ "beardEcho": { "extends": "beard" } }),
            ))
            .unwrap();
            let options = Options::new(json!({ "seed": "hide-alias", "hatVariant": "hood" }));
            let resolver = Resolver::new(&style, &options);

            assert_eq!(resolver.variant("beard"), None);
            assert_eq!(resolver.variant("beardEcho"), None);
        }

        #[test]
        fn hides_only_the_alias_an_alias_name_names() {
            let style = Style::from_value(definition(
                &["beardEcho"],
                json!({ "beardEcho": { "extends": "beard" } }),
            ))
            .unwrap();
            let options = Options::new(json!({ "seed": "hide-alias", "hatVariant": "hood" }));
            let resolver = Resolver::new(&style, &options);

            assert!(resolver.variant("beard").is_some());
            assert_eq!(resolver.variant("beardEcho"), None);
        }

        #[test]
        fn hides_through_an_alias_of_the_hiding_component() {
            let style = Style::from_value(definition(
                &["beard"],
                json!({ "hatTwin": { "extends": "hat" } }),
            ))
            .unwrap();

            for seed in seeds() {
                let options = Options::new(json!({ "seed": seed }));
                let resolver = Resolver::new(&style, &options);
                let hidden = resolver.variant("hat").as_deref() == Some("hood")
                    || resolver.variant("hatTwin").as_deref() == Some("hood");

                assert_eq!(resolver.variant("beard").is_none(), hidden, "{seed}");
            }
        }

        #[test]
        fn leaves_the_hidden_component_out_of_the_resolved_snapshot() {
            let style = hiding();
            let options = Options::new(json!({ "seed": "hide-snapshot", "hatVariant": "hood" }));
            let resolver = Resolver::new(&style, &options);

            resolver.variant("beard");
            assert!(resolver.resolved().get("beardVariant").is_none());
            assert_eq!(resolver.resolved()["hatVariant"], json!("hood"));
        }

        #[test]
        fn ends_a_cycle_that_skipped_validation() {
            // The validator rejects this cycle, so build the style without it.
            let style = Style::from_value_unchecked(json!({
                "canvas": { "width": 10, "height": 10, "elements": [] },
                "components": {
                    "a": component(json!({ "on": { "elements": [rect()], "hides": ["b"] } })),
                    "b": component(json!({ "on": { "elements": [rect()], "hides": ["a"] } })),
                },
            }))
            .unwrap();
            let options = Options::new(json!({ "seed": "hide-cycle" }));
            let resolver = Resolver::new(&style, &options);
            let picks = [resolver.variant("a"), resolver.variant("b")];

            assert_eq!(picks.iter().filter(|pick| pick.is_some()).count(), 1);
        }
    }
}

//! Validated, decomposed wrapper around a style definition.
//!
//! The per-concept views (canvas, element, component, color, meta) live in the
//! `style/` submodules, mirroring the original's `Style/` directory.

mod canvas;
mod color;
mod component;
mod component_translate;
mod component_variant;
mod element;
mod meta;
mod meta_creator;
mod meta_license;
mod meta_source;

pub(crate) use canvas::Canvas;
pub(crate) use color::Color;
pub(crate) use component::Component;
pub(crate) use element::{Animation, AnimationKeyframe, DynValue, Easing, Element};
pub(crate) use meta::Meta;

use std::collections::BTreeSet;

use indexmap::{IndexMap, IndexSet};
use serde::Deserialize;
use serde_json::Value;

use crate::error::Error;
use crate::validate;
use component::RawComponent;

/// The raw, deserialized style definition.
#[derive(Deserialize)]
struct Definition {
    #[serde(rename = "$id")]
    id: Option<String>,
    #[serde(rename = "$schema")]
    schema: Option<String>,
    #[serde(rename = "$comment")]
    comment: Option<String>,
    meta: Option<Meta>,
    attributes: Option<IndexMap<String, DynValue>>,
    canvas: Canvas,
    components: Option<IndexMap<String, RawComponent>>,
    colors: Option<IndexMap<String, Color>>,
}

/// A component that can hide another one, with the names of its variants that
/// do. See [`Style::hiders_of`].
pub(crate) struct Hider {
    component: String,
    variants: IndexSet<String>,
}

impl Hider {
    /// The name of the hiding component.
    pub(crate) fn component(&self) -> &str {
        &self.component
    }

    /// The names of the hiding component's variants that hide, in definition
    /// order.
    pub(crate) fn variants(&self) -> &IndexSet<String> {
        &self.variants
    }
}

/// A parsed, validated style definition with its component aliases flattened.
pub struct Style {
    id: Option<String>,
    schema: Option<String>,
    comment: Option<String>,
    meta: Option<Meta>,
    attributes: Option<IndexMap<String, DynValue>>,
    canvas: Canvas,
    components: IndexMap<String, Component>,
    hiders: IndexMap<String, Vec<Hider>>,
    colors: IndexMap<String, Color>,
    has_animations: bool,
    animation_names: Vec<String>,
}

impl Style {
    /// Parses and validates a style definition from a JSON string.
    #[allow(clippy::should_implement_trait)]
    pub fn from_str(json: &str) -> Result<Self, Error> {
        Self::from_value(serde_json::from_str(json)?)
    }

    /// Validates and builds a style from an already-parsed JSON value.
    pub fn from_value(value: Value) -> Result<Self, Error> {
        validate::style(&value)?;

        Self::build(value)
    }

    /// Builds a style without validating it, the way a definition that skipped
    /// validation would arrive. Lets the tests reach the guards that only
    /// invalid input can trigger.
    #[cfg(test)]
    pub(crate) fn from_value_unchecked(value: Value) -> Result<Self, Error> {
        Self::build(value)
    }

    fn build(value: Value) -> Result<Self, Error> {
        let def: Definition = serde_json::from_value(value)?;

        let has_animations = has_animations(&def);
        let animation_names = animation_names(&def);
        let components = component::build(def.components);
        let hiders = build_hiders(&components);

        Ok(Self {
            id: def.id,
            schema: def.schema,
            comment: def.comment,
            meta: def.meta,
            attributes: def.attributes,
            canvas: def.canvas,
            components,
            hiders,
            colors: def.colors.unwrap_or_default(),
            has_animations,
            animation_names,
        })
    }

    /// Returns the definition's `$id`, or `None` when not set.
    pub fn id(&self) -> Option<&str> {
        self.id.as_deref()
    }

    /// Returns the definition's `$schema` URI, or `None` when not set.
    pub fn schema(&self) -> Option<&str> {
        self.schema.as_deref()
    }

    /// Returns the definition's `$comment`, or `None` when not set.
    pub fn comment(&self) -> Option<&str> {
        self.comment.as_deref()
    }

    pub(crate) fn canvas(&self) -> &Canvas {
        &self.canvas
    }

    pub(crate) fn root_attributes(&self) -> Option<&IndexMap<String, DynValue>> {
        self.attributes.as_ref()
    }

    pub(crate) fn meta(&self) -> Option<&Meta> {
        self.meta.as_ref()
    }

    pub(crate) fn components(&self) -> &IndexMap<String, Component> {
        &self.components
    }

    /// The components that can hide the given one, each with the names of its
    /// variants that do. A variant hides what its `hides` list names. The name
    /// of a base component reaches its aliases too, the name of an alias
    /// reaches only that alias. Aliases of a hiding component hide as well,
    /// since they share its variants. The index is built at construction.
    pub(crate) fn hiders_of(&self, name: &str) -> &[Hider] {
        self.hiders.get(name).map(Vec::as_slice).unwrap_or(&[])
    }

    pub(crate) fn colors(&self) -> &IndexMap<String, Color> {
        &self.colors
    }

    /// Whether any element in the definition carries declarative animations.
    /// Computed at construction. Consumed by the options descriptor to
    /// advertise the `animation` options only where they have an effect.
    pub(crate) fn has_animations(&self) -> bool {
        self.has_animations
    }

    /// The sorted distinct names of the definition's animation timelines.
    /// Computed at construction. Consumed by the options descriptor, which
    /// advertises a switch, a speed, and a delay field per name, and by the
    /// animation hash. Sorted so every implementation reports the same order
    /// regardless of how it walks the definition.
    pub(crate) fn animation_names(&self) -> &[String] {
        &self.animation_names
    }
}

/// Builds the index behind [`Style::hiders_of`]: for every component a `hides`
/// list reaches, the hiding components in definition order, each with its
/// hiding variants.
fn build_hiders(components: &IndexMap<String, Component>) -> IndexMap<String, Vec<Hider>> {
    let mut index: IndexMap<String, IndexMap<String, IndexSet<String>>> = IndexMap::new();

    for (hider, component) in components {
        for (variant_name, variant) in component.variants() {
            for target in variant.hides() {
                for reached in reached_by(components, target) {
                    index
                        .entry(reached.to_string())
                        .or_default()
                        .entry(hider.clone())
                        .or_default()
                        .insert(variant_name.clone());
                }
            }
        }
    }

    index
        .into_iter()
        .map(|(name, by_hider)| {
            let hiders = by_hider
                .into_iter()
                .map(|(component, variants)| Hider {
                    component,
                    variants,
                })
                .collect();

            (name, hiders)
        })
        .collect()
}

/// The components a name in a `hides` list reaches: the component itself and,
/// for a base component, its aliases. An unknown name reaches nothing.
fn reached_by<'a>(components: &'a IndexMap<String, Component>, target: &str) -> Vec<&'a str> {
    match components.get(target) {
        None => Vec::new(),
        Some(component) if component.is_alias() => vec![component.name()],
        Some(_) => components
            .iter()
            .filter(|(name, entry)| *name == target || entry.source_name() == target)
            .map(|(name, _)| name.as_str())
            .collect(),
    }
}

/// Whether any element in the definition carries declarative animations.
fn has_animations(def: &Definition) -> bool {
    let mut found = false;

    visit_elements(def, &mut |element, _| {
        if !element.animations().is_empty() {
            found = true;
        }
    });

    found
}

/// The sorted distinct names across the definition's animation timelines.
fn animation_names(def: &Definition) -> Vec<String> {
    let mut names: BTreeSet<String> = BTreeSet::new();

    visit_elements(def, &mut |element, _| {
        for animation in element.animations() {
            if let Some(name) = animation.name() {
                names.insert(name.to_string());
            }
        }
    });

    names.into_iter().collect()
}

/// Walks every element in the definition — the canvas tree and every non-alias
/// component variant tree — and invokes `visit` with the element and its JSON
/// pointer path.
fn visit_elements(def: &Definition, visit: &mut dyn FnMut(&Element, &str)) {
    fn walk(elements: &[Element], path: &str, visit: &mut dyn FnMut(&Element, &str)) {
        for (index, element) in elements.iter().enumerate() {
            let element_path = format!("{path}/{index}");

            visit(element, &element_path);
            walk(
                element.children(),
                &format!("{element_path}/children"),
                visit,
            );
        }
    }

    walk(def.canvas.elements(), "/canvas/elements", visit);

    let Some(components) = def.components.as_ref() else {
        return;
    };

    for (name, component) in components {
        let RawComponent::Base(data) = component else {
            continue;
        };

        for (variant_name, variant) in data.variants() {
            walk(
                variant.elements(),
                &format!("/components/{name}/variants/{variant_name}/elements"),
                visit,
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{json, Map, Value};

    use super::Style;

    fn rect() -> Value {
        json!({ "type": "element", "name": "rect", "attributes": { "width": "10", "height": "10" } })
    }

    fn component(variants: Value) -> Value {
        json!({ "width": 10, "height": 10, "variants": variants })
    }

    fn hat(hides: &[&str]) -> Value {
        component(json!({
            "hood": { "elements": [rect()], "hides": hides },
            "none": { "elements": [rect()] },
        }))
    }

    fn beard() -> Value {
        component(json!({ "full": { "elements": [rect()] } }))
    }

    fn alias(source: &str) -> Value {
        json!({ "extends": source })
    }

    /// A style that places every component in the canvas, in the given order.
    fn style_with(components: &[(&str, Value)]) -> Style {
        let elements: Vec<Value> = components
            .iter()
            .map(|(name, _)| json!({ "type": "component", "name": name }))
            .collect();
        let components: Map<String, Value> = components
            .iter()
            .map(|(name, data)| (name.to_string(), data.clone()))
            .collect();

        Style::from_value(json!({
            "canvas": { "width": 10, "height": 10, "elements": elements },
            "components": components,
        }))
        .unwrap()
    }

    fn hiders(style: &Style, name: &str) -> Vec<(String, Vec<String>)> {
        style
            .hiders_of(name)
            .iter()
            .map(|hider| {
                (
                    hider.component().to_string(),
                    hider.variants().iter().cloned().collect(),
                )
            })
            .collect()
    }

    fn pair(component: &str, variants: &[&str]) -> (String, Vec<String>) {
        (
            component.to_string(),
            variants.iter().map(|v| v.to_string()).collect(),
        )
    }

    #[test]
    fn hiding_indexes_the_hiding_variants_of_each_component() {
        let style = style_with(&[("hat", hat(&["beard"])), ("beard", beard())]);

        assert_eq!(hiders(&style, "beard"), vec![pair("hat", &["hood"])]);
        assert!(hiders(&style, "hat").is_empty());
    }

    #[test]
    fn hiding_reaches_the_aliases_of_a_base_component() {
        let style = style_with(&[
            ("hat", hat(&["beard"])),
            ("beard", beard()),
            ("beardEcho", alias("beard")),
        ]);

        assert_eq!(hiders(&style, "beardEcho"), vec![pair("hat", &["hood"])]);
    }

    #[test]
    fn hiding_reaches_only_the_alias_an_alias_name_names() {
        let style = style_with(&[
            ("hat", hat(&["beardEcho"])),
            ("beard", beard()),
            ("beardEcho", alias("beard")),
        ]);

        assert!(hiders(&style, "beard").is_empty());
        assert_eq!(hiders(&style, "beardEcho"), vec![pair("hat", &["hood"])]);
    }

    #[test]
    fn hiding_lets_an_alias_of_the_hiding_component_hide_too() {
        let style = style_with(&[
            ("hat", hat(&["beard"])),
            ("hatTwin", alias("hat")),
            ("beard", beard()),
        ]);

        assert_eq!(
            hiders(&style, "beard"),
            vec![pair("hat", &["hood"]), pair("hatTwin", &["hood"])]
        );
    }

    #[test]
    fn hiding_accepts_several_components_hiding_the_same_one() {
        let style = style_with(&[
            ("hat", hat(&["beard"])),
            ("scarf", hat(&["beard"])),
            ("beard", beard()),
        ]);

        assert_eq!(style.hiders_of("beard").len(), 2);
    }
}

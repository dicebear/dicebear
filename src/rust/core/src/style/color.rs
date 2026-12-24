//! Read-only view over an entry in a style definition's `colors` block.

use indexmap::IndexMap;
use serde::Deserialize;
use serde_json::Number;

#[derive(Deserialize)]
pub(crate) struct Color {
    // Missing for a color that is calculated from another one.
    #[serde(default)]
    values: Vec<String>,
    #[serde(rename = "notEqualTo", default)]
    not_equal_to: Vec<String>,
    #[serde(rename = "contrastTo")]
    contrast_to: Option<String>,
    // Kept as `Number`, so that the descriptor repeats a minimum the way the
    // definition writes it (`2` stays `2`).
    #[serde(rename = "minContrast", default)]
    min_contrast: IndexMap<String, Number>,
    #[serde(rename = "derivedFrom")]
    derived_from: Option<String>,
    toward: Option<String>,
    #[serde(default)]
    lightness: f64,
    #[serde(default = "full_chroma")]
    chroma: f64,
}

fn full_chroma() -> f64 {
    1.0
}

impl Color {
    /// The candidate color values, in definition order. Empty for a color that
    /// is calculated from another one.
    pub(crate) fn values(&self) -> &[String] {
        &self.values
    }

    pub(crate) fn not_equal_to(&self) -> &[String] {
        &self.not_equal_to
    }

    pub(crate) fn contrast_to(&self) -> Option<&str> {
        self.contrast_to.as_deref()
    }

    /// The minimum contrast ratio this color should keep to other colors, keyed
    /// by their names. Empty when the field is unset.
    pub(crate) fn min_contrast(&self) -> &IndexMap<String, Number> {
        &self.min_contrast
    }

    /// The name of the color this one is calculated from, `None` when it has a
    /// palette of its own.
    pub(crate) fn derived_from(&self) -> Option<&str> {
        self.derived_from.as_deref()
    }

    /// The name of the color whose lightness a derived color moves to, `None`
    /// when the target is white or black.
    pub(crate) fn toward(&self) -> Option<&str> {
        self.toward.as_deref()
    }

    /// How far the lightness of a derived color moves to its target, 0 for a
    /// color with a palette.
    pub(crate) fn lightness(&self) -> f64 {
        self.lightness
    }

    /// The factor for the chroma of a derived color, 1 when unset.
    pub(crate) fn chroma(&self) -> f64 {
        self.chroma
    }
}

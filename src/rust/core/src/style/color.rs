//! Read-only view over an entry in a style definition's `colors` block.

use indexmap::IndexMap;
use serde::Deserialize;
use serde_json::Number;

#[derive(Deserialize)]
pub(crate) struct Color {
    values: Vec<String>,
    #[serde(rename = "notEqualTo", default)]
    not_equal_to: Vec<String>,
    #[serde(rename = "contrastTo")]
    contrast_to: Option<String>,
    // Kept as `Number`, so that the descriptor repeats a minimum the way the
    // definition writes it (`2` stays `2`).
    #[serde(rename = "minContrast", default)]
    min_contrast: IndexMap<String, Number>,
}

impl Color {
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
}

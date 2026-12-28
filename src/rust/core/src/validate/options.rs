//! Validation of an options object.

use serde_json::Value;

use super::{check, collected, options_schema};
use crate::error::Error;
use crate::style::Style;

/// Validates an options object against `options.json`.
pub(crate) fn options(instance: &Value) -> Result<(), Error> {
    check(&options_schema::VALIDATOR, instance)
}

const COMPONENT_SUFFIXES: &[&str] = &["Variant", "Probability"];
const COLOR_SUFFIXES: &[&str] = &[
    "Color",
    "ColorFill",
    "ColorFillStops",
    "ColorAngle",
    "ColorOrder",
];

/// Checks every component, variant and color name in the options against the
/// style and returns all unknown ones in one error. Expects options that passed
/// [`options`].
///
/// An alias shares the options of its source, so its own name is no option
/// either. `background` is a color of every style. Animation names are not
/// checked: `${name}Animation` may address a name the style does not have.
pub(crate) fn option_names(instance: &Value, style: &Style) -> Result<(), Error> {
    let mut errors: Vec<String> = Vec::new();

    for (key, value) in instance.as_object().into_iter().flatten() {
        if let Some((name, suffix)) = split_key(key, COMPONENT_SUFFIXES) {
            match style.components().get(name) {
                None => errors.push(format!("/{key} references unknown component \"{name}\"")),
                Some(component) if component.is_alias() => errors.push(format!(
                    "/{key} references alias \"{name}\" — use \"{}{suffix}\" instead",
                    component.source_name()
                )),
                Some(component) if suffix == "Variant" => {
                    for (below, variant) in variant_names(value) {
                        if !component.variants().contains_key(variant) {
                            errors.push(format!(
                                "/{key}{below} references unknown variant \"{variant}\""
                            ));
                        }
                    }
                }
                Some(_) => {}
            }
        } else if let Some((name, _)) = split_key(key, COLOR_SUFFIXES) {
            if name != "background" && !style.colors().contains_key(name) {
                errors.push(format!("/{key} references unknown color \"{name}\""));
            }
        }
    }

    collected(errors)
}

/// Splits `key` into the name and the suffix it ends with, or returns `None`
/// when it ends with none of `suffixes`.
fn split_key<'a>(key: &'a str, suffixes: &[&'static str]) -> Option<(&'a str, &'static str)> {
    suffixes
        .iter()
        .find_map(|suffix| Some((key.strip_suffix(suffix)?, *suffix)))
}

/// Returns the variant names in a `${name}Variant` value, each with its path
/// below the option: a single name, a list of names, or a map from name to
/// weight.
fn variant_names(value: &Value) -> Vec<(String, &str)> {
    match value {
        Value::String(name) => vec![(String::new(), name)],
        Value::Array(names) => names
            .iter()
            .enumerate()
            .filter_map(|(index, name)| Some((format!("/{index}"), name.as_str()?)))
            .collect(),
        Value::Object(weights) => weights
            .keys()
            .map(|name| (format!("/{name}"), name.as_str()))
            .collect(),
        _ => Vec::new(),
    }
}

//! Public-API behavior: resolved-options JSON, the options descriptor, gradient
//! stop order, and the circular-color-reference error.

use dicebear_core::{Avatar, Error, OptionsDescriptor, Style};
use serde_json::{json, Value};

#[test]
fn to_json_exposes_svg_and_resolved_options() {
    let style = Style::from_str(r#"{"canvas":{"width":100,"height":100,"elements":[]}}"#).unwrap();
    let avatar = Avatar::new(&style, json!({ "seed": "x" })).unwrap();
    let json = avatar.to_json();

    assert_eq!(json["svg"].as_str(), Some(avatar.to_svg()));
    // The resolved options carry the picked values but never the raw seed.
    assert_eq!(json["options"]["flip"], json!("none"));
    assert!(json["options"].get("seed").is_none());
}

#[test]
fn options_descriptor_describes_components_and_colors() {
    // `r##` delimiters: the JSON contains `"#` sequences (hex colors elsewhere)
    // and the `[]` etc., which a bare `r#"…"#` could terminate early.
    let style = Style::from_str(
        r##"{
            "canvas": { "width": 100, "height": 100, "elements": [] },
            "components": {
                "shape": { "width": 100, "height": 100, "variants": { "a": { "elements": [] }, "b": { "elements": [] } } }
            },
            "colors": {
                "fill": { "values": ["#000000"] },
                "outline": { "values": ["#111111", "#eeeeee"], "contrastTo": "fill", "notEqualTo": ["fill"] },
                "brows": { "values": ["#111111", "#eeeeee"], "minContrast": { "fill": 1.4, "outline": 2 } },
                "light": { "derivedFrom": "fill", "toward": "background", "lightness": 0.5 },
                "dark": { "derivedFrom": "outline", "lightness": -0.5 }
            }
        }"##,
    )
    .unwrap();

    let descriptor = OptionsDescriptor::new(&style).to_json();

    // Fixed top-level fields.
    assert_eq!(descriptor["seed"], json!({ "type": "string" }));
    // Per-component fields (variants sorted).
    assert_eq!(descriptor["shapeVariant"]["values"], json!(["a", "b"]));
    assert_eq!(descriptor["shapeProbability"]["type"], json!("number"));
    // Per-color fields, plus the implicit `background` color.
    assert_eq!(descriptor["fillColor"]["type"], json!("color"));
    assert_eq!(descriptor["backgroundColor"]["type"], json!("color"));
    assert_eq!(
        descriptor["fillColorOrder"],
        json!({ "type": "enum", "values": ["random", "fixed"] })
    );
    assert_eq!(
        descriptor["backgroundColorOrder"],
        json!({ "type": "enum", "values": ["random", "fixed"] })
    );
    // A color group repeats the constraints of its definition, so tooling that
    // picks colors itself can apply them.
    assert_eq!(
        descriptor["outlineColor"],
        json!({ "type": "color", "list": true, "contrastTo": "fill", "notEqualTo": ["fill"] })
    );
    assert!(descriptor["fillColor"].get("contrastTo").is_none());
    assert!(descriptor["fillColor"].get("notEqualTo").is_none());
    // A minimum keeps the notation of the definition: `2` does not become `2.0`.
    assert_eq!(
        descriptor["browsColor"],
        json!({ "type": "color", "list": true, "minContrast": { "fill": 1.4, "outline": 2 } })
    );
    assert!(descriptor["fillColor"].get("minContrast").is_none());
    assert!(descriptor["backgroundColor"].get("minContrast").is_none());
    // A derived color names its source and target.
    assert_eq!(
        descriptor["lightColor"],
        json!({ "type": "color", "list": true, "derivedFrom": "fill", "toward": "background" })
    );
    assert_eq!(
        descriptor["darkColor"],
        json!({ "type": "color", "list": true, "derivedFrom": "outline" })
    );
    assert!(descriptor["fillColor"].get("derivedFrom").is_none());
}

#[test]
fn circular_color_reference_is_reported() {
    let style = Style::from_str(
        r##"{
            "canvas": {
                "width": 100, "height": 100,
                "elements": [{ "type": "element", "name": "rect", "attributes": { "fill": { "type": "color", "name": "a" } } }]
            },
            "colors": {
                "a": { "values": ["#000000"], "contrastTo": "b" },
                "b": { "values": ["#ffffff"], "contrastTo": "a" }
            }
        }"##,
    )
    .unwrap();

    match Avatar::new(&style, json!({ "seed": "x" })) {
        Ok(_) => panic!("expected a circular color reference error"),
        Err(err) => assert!(err.to_string().contains("Circular color reference")),
    }
}

#[test]
fn fixed_color_order_keeps_the_stop_order() {
    let style = Style::from_str(
        r##"{
            "canvas": {
                "width": 100, "height": 100,
                "elements": [{ "type": "element", "name": "rect", "attributes": { "fill": { "type": "color", "name": "bg" } } }]
            },
            "colors": { "bg": { "values": ["#ff0000", "#0000ff"] } }
        }"##,
    )
    .unwrap();

    let avatar = Avatar::new(
        &style,
        json!({
            "seed": "test",
            "bgColor": ["#0055a4", "#ffffff", "#ef4135"],
            "bgColorFill": "linear",
            "bgColorOrder": "fixed",
        }),
    )
    .unwrap();

    assert!(avatar.to_svg().contains(
        "<stop offset=\"0%\" stop-color=\"#0055a4\"/>\
         <stop offset=\"50%\" stop-color=\"#ffffff\"/>\
         <stop offset=\"100%\" stop-color=\"#ef4135\"/>"
    ));
}

#[test]
fn to_json_serializes_whole_number_options_as_integers() {
    // The other ports emit integers (`"size":128`), not floats (`128.0`); the
    // resolved-options snapshot must match byte-for-byte.
    let style =
        Style::from_str(r##"{"canvas":{"width":100,"height":100,"elements":[]}}"##).unwrap();
    let avatar = Avatar::new(&style, json!({ "seed": "x", "size": 128 })).unwrap();

    // `json!(128)` is an integer Number; a float `128.0` would not compare equal.
    assert_eq!(avatar.to_json()["options"]["size"], json!(128));
}

#[test]
fn to_json_emits_options_in_resolution_order() {
    // The envelope must match the JS port byte-for-byte, including the key
    // order (size before title — both resolved before the root attributes).
    // The expected string is the verbatim output of the JS core for the same
    // style and options.
    let style =
        Style::from_str(r##"{"canvas":{"width":100,"height":100,"elements":[]}}"##).unwrap();
    let avatar = Avatar::new(&style, json!({ "seed": "x", "size": 128, "title": "t" })).unwrap();

    assert_eq!(
        avatar.to_json()["options"].to_string(),
        r#"{"backgroundColorFill":"solid","backgroundColor":[],"scale":1,"flip":"none","rotate":0,"translateX":0,"translateY":0,"borderRadius":0,"size":128,"title":"t","idRandomization":false}"#
    );
}

#[test]
fn deeply_nested_colors_resolve_without_exponential_blowup() {
    // Each color references the next via BOTH `contrastTo` and `notEqualTo`,
    // which without memoization fans out to 2^depth color resolutions — a
    // schema-valid hang. With the resolver's memo it is linear; a regression
    // would make this test never finish.
    const DEPTH: usize = 40;

    let mut colors = String::new();
    for i in 0..DEPTH {
        colors.push_str(&format!(
            r##""c{i}":{{"values":["#000000"],"contrastTo":"c{next}","notEqualTo":["c{next}"]}},"##,
            next = i + 1
        ));
    }
    colors.push_str(&format!(r##""c{DEPTH}":{{"values":["#ffffff"]}}"##));

    let style_json = format!(
        r##"{{"canvas":{{"width":100,"height":100,"elements":[{{"type":"element","name":"rect","attributes":{{"fill":{{"type":"color","name":"c0"}}}}}}]}},"colors":{{{colors}}}}}"##
    );

    let style = Style::from_str(&style_json).unwrap();
    assert!(Avatar::new(&style, json!({ "seed": "x" })).is_ok());
}

/// Id randomization collects declarations with an ASCII word boundary, the way
/// JavaScript's `\b` works. An `id="` behind a non-ASCII letter therefore counts
/// as a declaration, and the malformed markup the reference produces from that
/// is reproduced here as well.
#[test]
fn id_randomization_uses_an_ascii_word_boundary() {
    let style = Style::from_str(
        r#"{"canvas":{"width":100,"height":100,"elements":[{"type":"element","name":"rect","attributes":{"class":"caféid=","width":"100","height":"100","id":"r1"}}]}}"#,
    )
    .unwrap();

    let svg = Avatar::new(&style, json!({ "seed": "Alice", "idRandomization": true }))
        .unwrap()
        .to_string();

    // The suffix is process randomness, so it is normalized before comparing.
    let suffix = svg
        .split_once(r#"<clipPath id=""#)
        .and_then(|(_, rest)| rest.split_once('"'))
        .and_then(|(id, _)| id.rsplit_once('-').map(|(_, suffix)| suffix.to_owned()))
        .expect("the clip path carries the random suffix");

    let normalized = svg
        .replace(&format!("-{suffix}\""), "-SUFFIX\"")
        .replace(&format!("-{suffix})"), "-SUFFIX)");

    assert_eq!(
        normalized,
        r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true"><!-- Generated by DiceBear (https://www.dicebear.com) --><defs><clipPath id="clip-197828df-SUFFIX"><rect width="100" height="100" rx="0" ry="0"/></clipPath></defs><g clip-path="url(#clip-197828df-SUFFIX)"><rect class="caféid=" width=-SUFFIX"100" height="100" id="r1-SUFFIX"/></g></svg>"##
    );
}

fn nest(levels: usize) -> Value {
    let mut value = json!("x");

    for _ in 0..levels {
        value = Value::Array(vec![value]);
    }

    value
}

#[test]
fn options_nested_too_deep_are_invalid_options() {
    let style = Style::from_str(r#"{"canvas":{"width":100,"height":100,"elements":[]}}"#).unwrap();

    // The options object is level 1, so 63 arrays reach level 64.
    let at_limit = Avatar::new(&style, json!({ "seed": nest(63) }));
    assert!(matches!(at_limit, Err(Error::Validation(message)) if !message.contains("nesting")));

    // Run on a thread with the default 2 MiB stack. Without the depth check, a
    // few thousand levels overflow the validator there and abort the process.
    std::thread::Builder::new()
        .stack_size(2 * 1024 * 1024)
        .spawn(move || {
            for key in ["seed", "backgroundColor", "zzz"] {
                for levels in [64, 5000] {
                    let mut options = serde_json::Map::new();
                    options.insert(key.into(), nest(levels));

                    let result = Avatar::new(&style, Value::Object(options));

                    assert!(
                        matches!(&result, Err(Error::Validation(message)) if message.contains("nesting")),
                        "{key}, {levels} levels"
                    );
                }
            }
        })
        .unwrap()
        .join()
        .unwrap();
}

#[test]
fn style_definitions_nested_too_deep_are_invalid() {
    // Run on a thread with the default 2 MiB stack, as above.
    std::thread::Builder::new()
        .stack_size(2 * 1024 * 1024)
        .spawn(|| {
            for key in ["width", "elements"] {
                let mut definition = json!({ "canvas": { "width": 100, "height": 100, "elements": [] } });
                definition["canvas"][key] = nest(5000);

                let result = Style::from_value(definition);

                assert!(
                    matches!(&result, Err(Error::Validation(message)) if message.contains("nesting")),
                    "{key}"
                );
            }
        })
        .unwrap()
        .join()
        .unwrap();
}

//! Raw-answer → [`FieldValue`] coercion for GUI renderers.
//!
//! The platform renderers (macOS `osascript`, Windows PowerShell) parse their
//! own stdout and return the entered text verbatim — both parsers document
//! that the dispatcher re-types the answer using the original spec. This
//! module is that re-typing: [`crate::render::dispatch`] calls
//! [`FieldSpec::coerce_answer`] on every `Answered(Text(..))` response.

use super::types::{FieldSpec, DateTimeKind, FieldValue};

impl FieldSpec {
    /// Coerce a renderer's raw text answer into this field's value kind.
    ///
    /// # Errors
    ///
    /// Returns the validation message when the text cannot be re-typed
    /// (non-integer text, out-of-range integer, unknown choice, malformed
    /// date/time). Callers that must never lose an answer should keep the
    /// raw text on `Err` — see `render::retype_answer`.
    pub fn coerce_answer(&self, raw: &str) -> Result<FieldValue, String> {
        match self {
            FieldSpec::Text { .. } => Ok(FieldValue::Text(raw.to_string())),
            FieldSpec::LongText { .. } => Ok(FieldValue::LongText(raw.to_string())),
            FieldSpec::Integer { min, max, .. } => {
                let v: i64 = raw
                    .trim()
                    .parse()
                    .map_err(|_| format!("not an integer: {raw:?}"))?;
                if let Some(min) = min {
                    if v < *min {
                        return Err(format!("value {v} < min {min}"));
                    }
                }
                if let Some(max) = max {
                    if v > *max {
                        return Err(format!("value {v} > max {max}"));
                    }
                }
                Ok(FieldValue::Integer(v))
            }
            FieldSpec::Choice { options, .. } => {
                let lower = raw.to_lowercase();
                for (i, o) in options.iter().enumerate() {
                    if o.label.to_lowercase() == lower || o.value.to_lowercase() == lower {
                        return Ok(FieldValue::Choice {
                            value: o.value.clone(),
                            index: i,
                        });
                    }
                }
                Err(format!("value {raw:?} not in choice options"))
            }
            FieldSpec::Boolean { default, .. } => match raw.to_lowercase().as_str() {
                "yes" | "true" | "ok" | "1" => Ok(FieldValue::Boolean(true)),
                "no" | "false" | "cancel" | "0" => Ok(FieldValue::Boolean(false)),
                // Boolean dialogs render buttons, not a text field: an empty
                // text means the confirm button was clicked. The field's
                // default (true when unspecified) carries that intent.
                "" => Ok(FieldValue::Boolean(default.unwrap_or(true))),
                _ => Err(format!("not a boolean: {raw:?}")),
            },
            FieldSpec::DateTime { picker_kind, .. } => match picker_kind {
                DateTimeKind::Date if raw.len() != 10 => {
                    Err(format!("date must be YYYY-MM-DD, got {raw:?}"))
                }
                DateTimeKind::Time if raw.len() != 5 => {
                    Err(format!("time must be HH:MM, got {raw:?}"))
                }
                _ => Ok(FieldValue::DateTime(raw.to_string())),
            },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::spec::ChoiceOption;

    fn boolean(default: Option<bool>) -> FieldSpec {
        FieldSpec::Boolean {
            label: "b".into(),
            default,
        }
    }

    #[test]
    fn boolean_empty_uses_default_for_confirm_click() {
        assert_eq!(
            boolean(Some(true)).coerce_answer("").unwrap(),
            FieldValue::Boolean(true)
        );
        assert_eq!(
            boolean(Some(false)).coerce_answer("").unwrap(),
            FieldValue::Boolean(false)
        );
        // No default specified: confirm click means yes.
        assert_eq!(
            boolean(None).coerce_answer("").unwrap(),
            FieldValue::Boolean(true)
        );
    }

    #[test]
    fn boolean_words() {
        assert_eq!(
            boolean(None).coerce_answer("Yes").unwrap(),
            FieldValue::Boolean(true)
        );
        assert_eq!(
            boolean(None).coerce_answer("false").unwrap(),
            FieldValue::Boolean(false)
        );
        assert!(boolean(None).coerce_answer("maybe").is_err());
    }

    #[test]
    fn integer_range_checked() {
        let spec = FieldSpec::Integer {
            label: "n".into(),
            min: Some(0),
            max: Some(10),
            default: None,
        };
        assert_eq!(
            spec.coerce_answer(" 5 ").unwrap(),
            FieldValue::Integer(5)
        );
        assert!(spec.coerce_answer("x").is_err());
        assert!(spec.coerce_answer("11").is_err());
    }

    #[test]
    fn choice_matches_label_case_insensitively() {
        let spec = FieldSpec::Choice {
            label: "c".into(),
            options: vec![ChoiceOption {
                value: "prod".into(),
                label: "Production".into(),
                description: None,
            }],
            default_index: None,
        };
        assert_eq!(
            spec.coerce_answer("production").unwrap(),
            FieldValue::Choice {
                value: "prod".into(),
                index: 0
            }
        );
        assert!(spec.coerce_answer("staging").is_err());
    }

    #[test]
    fn text_fields_pass_through() {
        let spec = FieldSpec::Text {
            label: "t".into(),
            default: None,
            placeholder: None,
            max_length: None,
            secret: false,
            pattern: None,
        };
        assert_eq!(
            spec.coerce_answer("hello").unwrap(),
            FieldValue::Text("hello".into())
        );
    }
}

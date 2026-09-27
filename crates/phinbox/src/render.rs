//! Render dispatcher — chooses the right platform renderer.

use crate::error::ElicitError;
use crate::options::ElicitOptions;
use crate::platform;
use crate::spec::ElicitResponse;
use crate::spec::FieldValue;
use crate::spec::PromptSpec;
use crate::tracing_setup;

/// Render a popup and return the response. This is the synchronous
/// internal entry point.
pub fn dispatch(spec: &PromptSpec, opts: &ElicitOptions) -> Result<ElicitResponse, ElicitError> {
    spec.validate().map_err(ElicitError::InvalidSpec)?;

    let request_id = spec
        .request_id
        .clone()
        .unwrap_or_else(|| uuid::Uuid::new_v4().to_string());

    tracing_setup::trace_request_start(&request_id, spec);

    let result = platform::render_on_platform(spec, opts);

    // The TUI renderer uses a sentinel error string for user cancellation;
    // translate it to a proper Cancelled response.
    let result = result.map_err(|e| match e {
        ElicitError::InvalidSpec(msg) if msg == platform::tty::CANCELLED_SENTINEL => {
            ElicitError::InvalidSpec(platform::tty::CANCELLED_SENTINEL.into())
        }
        other => other,
    });

    let final_response = match result {
        Ok(response) => response,
        Err(ElicitError::InvalidSpec(msg)) if msg == platform::tty::CANCELLED_SENTINEL => {
            ElicitResponse::Cancelled { notes: None }
        }
        Err(e) => return Err(e),
    };

    let final_response = retype_answer(spec, final_response);

    tracing_setup::trace_request_end(&request_id, &final_response);

    Ok(final_response)
}

/// Re-type a renderer's raw text answer using the prompt's field spec.
///
/// The GUI parsers (macOS `osascript`, Windows PowerShell) return
/// `FieldValue::Text` for every answer because they parse their own stdout
/// without the spec in hand — both parsers document that this dispatcher is
/// where the coercion happens. Answers that don't fit the field kind keep
/// their raw text so an operator's input is never discarded.
fn retype_answer(spec: &PromptSpec, response: ElicitResponse) -> ElicitResponse {
    match response {
        ElicitResponse::Answered {
            value: FieldValue::Text(raw),
            notes,
        } => match spec.field.coerce_answer(&raw) {
            Ok(value) => ElicitResponse::Answered { value, notes },
            Err(_) => ElicitResponse::Answered {
                value: FieldValue::Text(raw),
                notes,
            },
        },
        other => other,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::spec::{FieldSpec, Urgency};

    fn spec_with(field: FieldSpec) -> PromptSpec {
        PromptSpec {
            title: "t".into(),
            question: "q".into(),
            field,
            notes: None,
            buttons: None,
            urgency: Urgency::Info,
            timeout_secs: 30,
            request_id: None,
        }
    }

    #[test]
    fn retype_coerces_boolean_confirm_click() {
        let spec = spec_with(FieldSpec::Boolean {
            label: "b".into(),
            default: Some(true),
        });
        let out = retype_answer(
            &spec,
            ElicitResponse::Answered {
                value: FieldValue::Text(String::new()),
                notes: None,
            },
        );
        assert!(matches!(
            out,
            ElicitResponse::Answered {
                value: FieldValue::Boolean(true),
                ..
            }
        ));
    }

    #[test]
    fn retype_coerces_integer() {
        let spec = spec_with(FieldSpec::Integer {
            label: "n".into(),
            min: None,
            max: None,
            default: None,
        });
        let out = retype_answer(
            &spec,
            ElicitResponse::Answered {
                value: FieldValue::Text("42".into()),
                notes: None,
            },
        );
        assert!(matches!(
            out,
            ElicitResponse::Answered {
                value: FieldValue::Integer(42),
                ..
            }
        ));
    }

    #[test]
    fn retype_keeps_raw_text_when_kind_mismatches() {
        let spec = spec_with(FieldSpec::Integer {
            label: "n".into(),
            min: None,
            max: None,
            default: None,
        });
        let out = retype_answer(
            &spec,
            ElicitResponse::Answered {
                value: FieldValue::Text("not-a-number".into()),
                notes: None,
            },
        );
        assert!(matches!(
            out,
            ElicitResponse::Answered {
                value: FieldValue::Text(ref v),
                ..
            } if v == "not-a-number"
        ));
    }

    #[test]
    fn retype_leaves_non_answered_responses_alone() {
        let spec = spec_with(FieldSpec::Boolean {
            label: "b".into(),
            default: None,
        });
        let out = retype_answer(&spec, ElicitResponse::TimedOut { elapsed_secs: 1.0 });
        assert!(matches!(out, ElicitResponse::TimedOut { .. }));
    }
}
use std::time::Duration;

use crate::error::ElicitError;
use crate::spec::{ElicitResponse, FieldSpec, FieldValue};

/// Parse `osascript`'s stdout/stderr into an [`ElicitResponse`].
pub(super) fn parse_output(
    stdout: &[u8],
    stderr: &[u8],
    elapsed: Duration,
) -> Result<ElicitResponse, ElicitError> {
    let text = std::str::from_utf8(stdout)
        .map_err(|e| ElicitError::RendererFailed(format!("non-utf8 stdout: {e}")))?
        .trim();

    if text.is_empty() {
        let err = std::str::from_utf8(stderr).unwrap_or("(non-utf8 stderr)");
        return Ok(ElicitResponse::Failed {
            reason: format!("osascript produced no stdout; stderr: {err}"),
        });
    }

    let parts: Vec<&str> = text.splitn(4, '|').collect();
    if parts.len() < 3 {
        return Ok(ElicitResponse::Failed {
            reason: format!("unexpected osascript output: {text:?}"),
        });
    }

    let status = parts[0];
    let entered = parts[2];
    let notes_raw = parts.get(3).map(|s| (*s).to_string());

    match status {
        "answered" => {
            let value = FieldValue::Text(entered.to_string());
            Ok(ElicitResponse::Answered {
                value,
                notes: notes_raw.filter(|s| !s.is_empty()),
            })
        }
        "cancelled" => Ok(ElicitResponse::Cancelled {
            notes: notes_raw.filter(|s| !s.is_empty()),
        }),
        "timed_out" => Ok(ElicitResponse::TimedOut {
            elapsed_secs: elapsed.as_secs_f64(),
        }),
        "failed" => Ok(ElicitResponse::Failed {
            reason: entered.to_string(),
        }),
        other => Ok(ElicitResponse::Failed {
            reason: format!("unknown status '{other}' in osascript output"),
        }),
    }
}

/// Parse the user's raw text into the correct `FieldValue` variant.
///
/// Thin wrapper over
/// [`FieldSpec::coerce_answer`](crate::spec::FieldSpec::coerce_answer),
/// kept for the macOS renderer's public surface; the dispatcher performs the
/// same re-typing on every answer it returns.
#[allow(dead_code)]
pub fn coerce_value(spec: &FieldSpec, raw: &str) -> Result<FieldValue, ElicitError> {
    spec.coerce_answer(raw).map_err(ElicitError::RendererFailed)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::spec::{FieldSpec, FieldValue};

    #[test]
    fn coerce_value_integer() {
        let spec = FieldSpec::Integer {
            label: "n".into(),
            min: Some(0),
            max: Some(10),
            default: None,
        };
        let v = coerce_value(&spec, "5").unwrap();
        assert!(matches!(v, FieldValue::Integer(5)));
    }

    #[test]
    fn coerce_value_boolean() {
        let spec = FieldSpec::Boolean {
            label: "?".into(),
            default: None,
        };
        assert!(matches!(
            coerce_value(&spec, "yes").unwrap(),
            FieldValue::Boolean(true)
        ));
        assert!(matches!(
            coerce_value(&spec, "no").unwrap(),
            FieldValue::Boolean(false)
        ));
    }

    #[test]
    fn parse_output_answered() {
        let r = parse_output(b"answered|OK|hello|", b"", Duration::from_secs(1)).unwrap();
        assert!(r.is_answered());
    }

    #[test]
    fn parse_output_cancelled() {
        let r = parse_output(b"cancelled|Cancel|||", b"", Duration::from_secs(1)).unwrap();
        assert!(r.is_cancelled());
    }

    #[test]
    fn parse_output_failed() {
        let r = parse_output(b"failed|Error|something bad|", b"", Duration::from_secs(1)).unwrap();
        assert!(r.is_failed());
    }
}

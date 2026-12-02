use eserde::_serde::de::Error;
use eserde::_serde::{Deserialize, Deserializer};
use serde_json::Value;

const TASK_KEYS: [&str; 4] = ["description", "task", "text", "prompt"];
const TASKS_ERROR: &str = concat!(
    "tasks must be a non-empty string, an array of strings or objects, or a single object; ",
    "accepted shapes: \"a task\", [\"a task\"], [{\"description\": \"a task\"}], ",
    "{\"prompt\": \"a task\"}"
);

/// Deserializes the `tasks` field from the shapes models actually emit.
pub(super) fn deserialize_tasks<'de, D>(deserializer: D) -> Result<Vec<String>, D::Error>
where
    D: Deserializer<'de>,
{
    let value = Value::deserialize(deserializer)?;
    let entries = match value {
        Value::String(task) => vec![Value::String(task)],
        Value::Array(entries) => entries,
        value @ Value::Object(_) => vec![value],
        _ => return Err(D::Error::custom(TASKS_ERROR)),
    };

    let mut tasks = Vec::with_capacity(entries.len());
    for entry in &entries {
        let task = task_from_value(entry).ok_or_else(|| D::Error::custom(TASKS_ERROR))?;
        if !task.trim().is_empty() {
            tasks.push(task);
        }
    }

    if tasks.is_empty() {
        return Err(D::Error::custom(format!(
            "{TASKS_ERROR}; at least one non-empty task is required"
        )));
    }

    Ok(tasks)
}

fn task_from_value(value: &Value) -> Option<String> {
    match value {
        Value::String(task) => Some(task.clone()),
        Value::Object(map) => {
            for key in TASK_KEYS {
                if let Some(Value::String(task)) = map.get(key) {
                    return Some(task.clone());
                }
            }

            let mut strings = map
                .iter()
                .filter_map(|(key, value)| match value {
                    Value::String(value) => Some((key, value)),
                    _ => None,
                })
                .collect::<Vec<_>>();
            strings.sort_by(|(left, _), (right, _)| left.cmp(right));
            Some(
                strings
                    .into_iter()
                    .map(|(_, value)| value.as_str())
                    .collect::<Vec<_>>()
                    .join(" "),
            )
        }
        _ => None,
    }
}

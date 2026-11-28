//! Tier 0 rule loading and per-window profile resolution.
//!
//! Rules are data, never code: an actuator reports the process name and window
//! title, and the brain maps them to the two-axis profile used by the solver.
//! Unknown applications fall back to a conservative profile so that layout
//! remains legible without user configuration.

use std::fs;
use std::path::Path;

use regex::Regex;
use serde::de::Error as _;
use serde::{Deserialize, Deserializer};
use thiserror::Error;

use crate::types::AxisProfile;

/// Errors while loading or validating a rule set.
#[derive(Debug, Error)]
pub enum RuleError {
    #[error("failed to read rules file {path}: {source}")]
    Io {
        path: String,
        #[source]
        source: std::io::Error,
    },
    #[error("invalid rules JSON: {0}")]
    Json(#[from] serde_json::Error),
    #[error("invalid title regex in rule {index}: {source}")]
    Regex {
        index: usize,
        #[source]
        source: regex::Error,
    },
}

/// A single application rule from `rules_schema.json`.
#[derive(Deserialize, Debug, Clone)]
pub struct AppRule {
    /// Process name, compared case-insensitively.
    pub app: String,
    /// Optional regular expression matched against the window title.
    #[serde(default, deserialize_with = "deserialize_optional_regex")]
    pub title_regex: Option<Regex>,
    pub min_w: u32,
    pub min_h: u32,
    pub weight_x: f64,
    pub weight_y: f64,
    pub allow_outer_tab: bool,
    pub default_float: bool,
}

impl AppRule {
    /// True when this rule matches the reported process and title.
    pub fn matches(&self, process: &str, title: &str) -> bool {
        if !self.app.eq_ignore_ascii_case(process) {
            return false;
        }
        self.title_regex
            .as_ref()
            .is_none_or(|pattern| pattern.is_match(title))
    }

    /// Axis profile used by the solver.
    pub fn profile(&self) -> (AxisProfile, AxisProfile) {
        (
            AxisProfile::new(self.min_w, positive_weight(self.weight_x)),
            AxisProfile::new(self.min_h, positive_weight(self.weight_y)),
        )
    }
}

/// Two-axis profile plus the non-geometry hint carried by a rule.
#[derive(Debug, Clone, PartialEq)]
pub struct WindowProfile {
    pub horizontal: AxisProfile,
    pub vertical: AxisProfile,
    pub allow_outer_tab: bool,
    pub default_float: bool,
}

/// Ordered set of application rules with a fallback profile.
#[derive(Deserialize, Debug, Clone)]
#[serde(deny_unknown_fields)]
pub struct RuleSet {
    pub rules: Vec<AppRule>,
    #[serde(default = "default_min_w")]
    pub default_min_w: u32,
    #[serde(default = "default_min_h")]
    pub default_min_h: u32,
    #[serde(default = "default_weight")]
    pub default_weight_x: f64,
    #[serde(default = "default_weight")]
    pub default_weight_y: f64,
}

fn default_min_w() -> u32 {
    320
}

fn default_min_h() -> u32 {
    200
}

fn default_weight() -> f64 {
    1.0
}

fn positive_weight(weight: f64) -> f64 {
    if weight.is_finite() && weight > 0.0 {
        weight
    } else {
        default_weight()
    }
}

fn deserialize_optional_regex<'de, D>(deserializer: D) -> Result<Option<Regex>, D::Error>
where
    D: Deserializer<'de>,
{
    let pattern = Option::<String>::deserialize(deserializer)?;
    pattern
        .map(|value| Regex::new(&value).map_err(D::Error::custom))
        .transpose()
}

impl Default for RuleSet {
    fn default() -> Self {
        Self::defaults()
    }
}

impl RuleSet {
    /// Built-in rules for common terminals, editors and browsers.
    ///
    /// Terminals favour height rigidity for readable output; IDEs favour width
    /// for side-by-side code and panels. Unknown apps use a neutral profile.
    pub fn defaults() -> Self {
        Self {
            rules: vec![
                AppRule {
                    app: "alacritty".into(),
                    title_regex: None,
                    min_w: 480,
                    min_h: 240,
                    weight_x: 0.75,
                    weight_y: 4.0,
                    allow_outer_tab: true,
                    default_float: false,
                },
                AppRule {
                    app: "WindowsTerminal".into(),
                    title_regex: None,
                    min_w: 480,
                    min_h: 240,
                    weight_x: 0.75,
                    weight_y: 4.0,
                    allow_outer_tab: true,
                    default_float: false,
                },
                AppRule {
                    app: "code".into(),
                    title_regex: None,
                    min_w: 720,
                    min_h: 420,
                    weight_x: 3.0,
                    weight_y: 1.0,
                    allow_outer_tab: true,
                    default_float: false,
                },
                AppRule {
                    app: "chrome".into(),
                    title_regex: None,
                    min_w: 600,
                    min_h: 360,
                    weight_x: 2.0,
                    weight_y: 1.25,
                    allow_outer_tab: true,
                    default_float: false,
                },
            ],
            default_min_w: default_min_w(),
            default_min_h: default_min_h(),
            default_weight_x: default_weight(),
            default_weight_y: default_weight(),
        }
    }

    /// Parse a JSON document shaped like `rules_schema.json`.
    pub fn from_json(input: &str) -> Result<Self, RuleError> {
        let rules = serde_json::from_str::<Self>(input)?;
        for (index, rule) in rules.rules.iter().enumerate() {
            if !rule.weight_x.is_finite() || !rule.weight_y.is_finite() {
                return Err(RuleError::Json(serde_json::Error::custom(format!(
                    "rule {index} has a non-finite weight"
                ))));
            }
        }
        Ok(rules)
    }

    /// Load rules from a JSON file.
    pub fn from_file(path: &Path) -> Result<Self, RuleError> {
        let contents = fs::read_to_string(path).map_err(|source| RuleError::Io {
            path: path.display().to_string(),
            source,
        })?;
        Self::from_json(&contents)
    }

    /// Resolve the first matching rule, or the neutral fallback profile.
    pub fn resolve(&self, process: &str, title: &str) -> WindowProfile {
        if let Some(rule) = self
            .rules
            .iter()
            .find(|rule| rule.matches(process, title))
        {
            let (horizontal, vertical) = rule.profile();
            return WindowProfile {
                horizontal,
                vertical,
                allow_outer_tab: rule.allow_outer_tab,
                default_float: rule.default_float,
            };
        }
        WindowProfile {
            horizontal: AxisProfile::new(self.default_min_w, positive_weight(self.default_weight_x)),
            vertical: AxisProfile::new(self.default_min_h, positive_weight(self.default_weight_y)),
            allow_outer_tab: false,
            default_float: false,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE_JSON: &str = r#"{
        "rules": [
            {
                "app": "term",
                "title_regex": "build",
                "min_w": 500,
                "min_h": 260,
                "weight_x": 0.5,
                "weight_y": 5.0,
                "allow_outer_tab": true,
                "default_float": false
            },
            {
                "app": "ide",
                "min_w": 700,
                "min_h": 400,
                "weight_x": 4.0,
                "weight_y": 0.5,
                "allow_outer_tab": false,
                "default_float": false
            }
        ],
        "default_min_w": 300,
        "default_min_h": 180,
        "default_weight_x": 1.0,
        "default_weight_y": 1.0
    }"#;

    #[test]
    fn defaults_resolve_terminal_ide_and_unknown_app() {
        let rules = RuleSet::defaults();

        let terminal = rules.resolve("Alacritty", "zsh");
        assert_eq!(terminal.horizontal.min_size, 480);
        assert_eq!(terminal.vertical.min_size, 240);
        assert!(terminal.vertical.weight > terminal.horizontal.weight);

        let ide = rules.resolve("code", "main.rs");
        assert_eq!(ide.horizontal.min_size, 720);
        assert_eq!(ide.vertical.min_size, 420);
        assert!(ide.horizontal.weight > ide.vertical.weight);

        let unknown = rules.resolve("mystery-app", "anything");
        assert_eq!(unknown.horizontal.min_size, 320);
        assert_eq!(unknown.vertical.min_size, 200);
        assert_eq!(unknown.horizontal.weight, 1.0);
        assert_eq!(unknown.vertical.weight, 1.0);
    }

    #[test]
    fn json_rules_resolve_expected_axis_profiles() {
        let rules = RuleSet::from_json(SAMPLE_JSON).expect("parse rules");
        let terminal = rules.resolve("TERM", "build output");
        assert_eq!(terminal.horizontal, AxisProfile::new(500, 0.5));
        assert_eq!(terminal.vertical, AxisProfile::new(260, 5.0));

        let ide = rules.resolve("ide", "main.rs");
        assert_eq!(ide.horizontal, AxisProfile::new(700, 4.0));
        assert_eq!(ide.vertical, AxisProfile::new(400, 0.5));

        let unknown = rules.resolve("finder", "build");
        assert_eq!(unknown.horizontal, AxisProfile::new(300, 1.0));
        assert_eq!(unknown.vertical, AxisProfile::new(180, 1.0));
    }

    #[test]
    fn title_regex_filters_rules() {
        let rules = RuleSet::from_json(SAMPLE_JSON).expect("parse rules");
        let unmatched = rules.resolve("term", "interactive shell");
        assert_eq!(unmatched.horizontal, AxisProfile::new(300, 1.0));
    }
}

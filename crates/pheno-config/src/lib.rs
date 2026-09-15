//! Minimal env-driven configuration for pheno-* fleet binaries.
//!
//! Provides [`Config`] and [`ConfigBuilder`] for typed config loading
//! from environment variables with a configurable prefix.

use std::fmt;

/// Loaded runtime configuration.
#[derive(Debug, Clone, PartialEq)]
pub struct Config {
    /// Service URL (e.g. `http://localhost:9090`).
    pub url: String,
    /// Listening port.
    pub port: u16,
    /// Log level string (`trace`, `debug`, `info`, `warn`, `error`).
    pub log_level: String,
    /// Path to the on-disk database file.
    pub db_path: String,
    /// Comma-separated feature flags materialised as a Vec.
    pub feature_flags: Vec<String>,
}

/// Builder for constructing a [`Config`] programmatically.
#[derive(Debug, Clone)]
pub struct ConfigBuilder {
    url: String,
    port: u16,
    log_level: String,
    db_path: String,
    feature_flags: Vec<String>,
}

impl ConfigBuilder {
    /// Create a new builder with sensible defaults.
    pub fn new() -> Self {
        Self {
            url: "http://localhost:8080".into(),
            port: 8080,
            log_level: "info".into(),
            db_path: "/tmp/playcua.db".into(),
            feature_flags: Vec::new(),
        }
    }

    pub fn url(mut self, url: impl Into<String>) -> Self {
        self.url = url.into();
        self
    }

    pub fn port(mut self, port: u16) -> Self {
        self.port = port;
        self
    }

    pub fn log_level(mut self, level: impl Into<String>) -> Self {
        self.log_level = level.into();
        self
    }

    pub fn db_path(mut self, path: impl Into<String>) -> Self {
        self.db_path = path.into();
        self
    }

    pub fn feature_flag(mut self, flag: impl Into<String>) -> Self {
        self.feature_flags.push(flag.into());
        self
    }

    pub fn build(self) -> Result<Config, ConfigError> {
        Ok(Config {
            url: self.url,
            port: self.port,
            log_level: self.log_level,
            db_path: self.db_path,
            feature_flags: self.feature_flags,
        })
    }
}

impl Default for ConfigBuilder {
    fn default() -> Self {
        Self::new()
    }
}

/// Errors during config loading.
#[derive(Debug)]
pub enum ConfigError {
    /// A required env var was missing or unparseable.
    MissingField(String),
}

impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ConfigError::MissingField(field) => write!(f, "missing or invalid config field: {field}"),
        }
    }
}

impl std::error::Error for ConfigError {}

/// Load a [`Config`] from environment variables with the given prefix.
///
/// Expected env vars: `{PREFIX}_URL`, `{PREFIX}_PORT`, `{PREFIX}_LOG_LEVEL`,
/// `{PREFIX}_DB_PATH`, `{PREFIX}_FEATURE_FLAGS` (comma-separated).
pub fn load_from_env(prefix: &str) -> Result<Config, ConfigError> {
    let url = std::env::var(format!("{prefix}_URL")).unwrap_or_else(|_| "http://localhost:8080".into());
    let port: u16 = std::env::var(format!("{prefix}_PORT"))
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(8080);
    let log_level = std::env::var(format!("{prefix}_LOG_LEVEL")).unwrap_or_else(|_| "info".into());
    let db_path = std::env::var(format!("{prefix}_DB_PATH")).unwrap_or_else(|_| "/tmp/playcua.db".into());
    let feature_flags: Vec<String> = std::env::var(format!("{prefix}_FEATURE_FLAGS"))
        .ok()
        .map(|s| s.split(',').map(String::from).collect())
        .unwrap_or_default();

    Ok(Config {
        url,
        port,
        log_level,
        db_path,
        feature_flags,
    })
}

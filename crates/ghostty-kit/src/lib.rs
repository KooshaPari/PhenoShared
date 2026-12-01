//! `ghostty-kit` — a minimal, zero-dependency parser for Ghostty's
//! INI-style configuration files.
//!
//! Ghostty's config format is documented at
//! <https://ghostty.org/docs/config>. This crate implements the subset
//! the forgecode integration needs:
//!
//! * `key = value` lines, with type inference (`bool`, `integer`,
//!   `color`, `string`, comma-separated `list`).
//! * `#` comments (full-line and trailing).
//! * `[section name]` headers.
//! * `config-file = path` includes (with cycle detection).
//! * `$name` and `${name}` variable substitution.
//! * `\` line-continuation for multi-line values.
//!
//! The parser never panics on malformed input — every error is reported
//! with a `PathBuf` and a 1-based line number via [`ConfigError`].

// Byte-offset indexing is this parser's core idiom: each index is either a loop
// cursor over the same slice or a position located by a preceding scan, and every
// site is guarded by the bounds that put it there (the doc invariant above). The
// workspace denies `indexing_slicing` / `string_slice` for code that indexes
// unvalidated input; that is not what happens here, and rewriting the scanners to
// `get()` chains would obscure the offsets the format is defined in terms of.
// Precedent for the scoped allow: forge_semantic, forge_sharecli, forge_paste.
#![allow(clippy::indexing_slicing, clippy::string_slice)]

mod config;
mod error;
mod serialize;
mod value;

pub use config::{
    ConfigEntry, ConfigValue, GhosttyConfig, get, get_section, parse, parse_file, resolve_includes,
    substitute_variables,
};
pub use error::{ConfigError, Result};

#[doc(hidden)]
pub use config::to_json;

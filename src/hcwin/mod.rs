// SPDX-FileCopyrightText: 2026 Su Kang Yin <paradyse@gmail.com>
// SPDX-License-Identifier: Apache-2.0

//! The native Windows Herdr Core host.
//!
//! Herdr Core (`hc`) serves its API on a Win32 named pipe, not a Unix socket,
//! and it reports terminals rather than panes. This module is the only place a
//! Windows build talks to it: `paths` finds the pipe, `rpc` speaks JSON-RPC
//! over it, and `host` maps terminals onto revive's `Host` trait.
//!
//! It is a client only. Nothing here starts, restarts, or stops a core, and
//! nothing writes outside the terminals revive is asked to restore.

pub mod host;
pub mod paths;
pub mod rpc;

pub use host::WindowsCoreHost;

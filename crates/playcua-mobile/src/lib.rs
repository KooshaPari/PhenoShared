//! # playcua-mobile
//!
//! Mobile device automation traits and backends for PlayCua.
//!
//! This crate bridges Eidolon's `MobileAutomator` trait into PlayCua's
//! modality system. It provides:
//!
//! - **`MobileDevice` trait** — the core abstraction for mobile device operations
//!   (screenshot, tap, swipe, type, etc.)
//! - **`DeviceInfo`** — metadata about a connected mobile device
//! - **Device backend stubs** — `ios.rs` and `android.rs` with placeholder
//!   implementations for XCTest/WebDriverAgent (iOS) and ADB (Android)
//!
//! ## License
//!
//! This crate's own code is MIT-licensed (matching the PlayCua workspace).
//! When device backend implementations are added from external sources,
//! their license notices will be partitioned in `NOTICES/` at the workspace root.

pub mod traits;
pub mod devices;

pub use traits::{MobileDevice, DeviceInfo, DeviceBackend, TouchPoint, SwipeGesture};
pub use devices::DeviceRegistry;

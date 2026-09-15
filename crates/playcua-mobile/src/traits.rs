//! Core mobile device automation traits.
//!
//! These traits bridge Eidolon's `MobileAutomator` concept into PlayCua's
//! modality system. The `MobileDevice` trait is the primary interface;
//! `DeviceBackend` is the transport-level abstraction (ADB, XCTest, etc.).

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use std::fmt;

/// Operating system of a mobile device.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum DeviceBackend {
    /// Android Debug Bridge (ADB)
    Android,
    /// Apple XCTest / WebDriverAgent
    Ios,
}

impl fmt::Display for DeviceBackend {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            DeviceBackend::Android => write!(f, "android"),
            DeviceBackend::Ios => write!(f, "ios"),
        }
    }
}

/// Metadata about a connected mobile device.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceInfo {
    /// Unique device identifier (serial number for Android, UDID for iOS).
    pub id: String,
    /// Human-readable device name.
    pub name: String,
    /// Device backend type.
    pub backend: DeviceBackend,
    /// Screen width in logical pixels.
    pub screen_width: u32,
    /// Screen height in logical pixels.
    pub screen_height: u32,
    /// Device pixel ratio (e.g., 2.0 for Retina).
    pub pixel_ratio: f32,
    /// OS version string (e.g., "14.5", "13").
    pub os_version: String,
}

/// A point on a touch screen.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct TouchPoint {
    /// X coordinate in logical pixels.
    pub x: i32,
    /// Y coordinate in logical pixels.
    pub y: i32,
}

/// A swipe gesture from one point to another.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct SwipeGesture {
    /// Start point.
    pub from: TouchPoint,
    /// End point.
    pub to: TouchPoint,
    /// Duration of the swipe in milliseconds.
    pub duration_ms: u64,
}

/// Core trait for mobile device automation.
///
/// This trait mirrors Eidolon's `MobileAutomator` but uses PlayCua's
/// naming conventions and async patterns. Each method returns `anyhow::Result`
/// for flexibility (matching PlayCua's error convention in non-critical paths).
#[async_trait]
pub trait MobileDevice: Send + Sync {
    /// Returns device metadata.
    fn info(&self) -> &DeviceInfo;

    /// Capture a screenshot of the device screen.
    ///
    /// Returns raw PNG bytes.
    async fn screenshot(&self) -> anyhow::Result<Vec<u8>>;

    /// Tap at a specific coordinate.
    async fn tap(&self, point: TouchPoint) -> anyhow::Result<()>;

    /// Long press at a specific coordinate.
    async fn long_press(&self, point: TouchPoint, duration_ms: u64) -> anyhow::Result<()>;

    /// Perform a swipe gesture.
    async fn swipe(&self, gesture: SwipeGesture) -> anyhow::Result<()>;

    /// Type text into the currently focused input field.
    async fn type_text(&self, text: &str) -> anyhow::Result<()>;

    /// Press a hardware key (e.g., home, back, power).
    async fn press_key(&self, key: &str) -> anyhow::Result<()>;

    /// List installed application package names.
    async fn list_packages(&self) -> anyhow::Result<Vec<String>>;

    /// Launch an application by package name.
    async fn launch_app(&self, package: &str) -> anyhow::Result<()>;

    /// Kill an application by package name.
    async fn kill_app(&self, package: &str) -> anyhow::Result<()>;

    /// Get the current foreground activity / view controller.
    async fn current_activity(&self) -> anyhow::Result<String>;

    /// Scroll in a direction.
    async fn scroll(&self, direction: ScrollDirection, amount: i32) -> anyhow::Result<()>;
}

/// Scroll direction for mobile devices.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ScrollDirection {
    Up,
    Down,
    Left,
    Right,
}

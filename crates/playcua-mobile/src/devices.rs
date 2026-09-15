//! Device registry and backend stub implementations.
//!
//! The `DeviceRegistry` manages connected mobile devices and provides
//! a single entry point for the modality system to obtain a `MobileDevice`.

use crate::traits::{DeviceBackend, MobileDevice};

/// Registry that discovers and manages connected mobile devices.
///
/// Currently a stub. When real backends (ADB, XCTest) are integrated,
/// this will scan for connected devices and return `MobileDevice` trait objects.
pub struct DeviceRegistry {
    devices: Vec<Box<dyn MobileDevice>>,
}

impl DeviceRegistry {
    /// Create an empty registry.
    pub fn new() -> Self {
        Self {
            devices: Vec::new(),
        }
    }

    /// Scan for connected devices and populate the registry.
    ///
    /// # Platform behavior
    /// - **Android**: Runs `adb devices` and creates ADB backends
    /// - **iOS**: Uses `idevice_id -l` or Xcode device registry
    /// - **Cross-platform**: Returns empty if no device tools are installed
    pub async fn discover(&mut self) -> anyhow::Result<()> {
        tracing::info!("mobile: device discovery not yet implemented");
        // TODO: Implement device discovery per backend
        Ok(())
    }

    /// Get all connected devices.
    pub fn devices(&self) -> &[Box<dyn MobileDevice>] {
        &self.devices
    }

    /// Get a device by ID.
    pub fn get(&self, id: &str) -> Option<&dyn MobileDevice> {
        self.devices
            .iter()
            .find(|d| d.info().id == id)
            .map(|d| d.as_ref())
    }

    /// Get a device by backend type.
    pub fn get_by_backend(&self, backend: DeviceBackend) -> Option<&dyn MobileDevice> {
        self.devices
            .iter()
            .find(|d| d.info().backend == backend)
            .map(|d| d.as_ref())
    }
}

impl Default for DeviceRegistry {
    fn default() -> Self {
        Self::new()
    }
}

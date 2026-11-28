//! Platform-neutral actuator contract.
//!
//! Each operating system provides a thin implementation of [`WmActuator`].
//! Window managers are event sources only; they must not be trusted with
//! geometry that the brain has already solved.

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use thiserror::Error;

use crate::types::{MonitorId, Rect, WindowId, WindowNode, WorkspaceId};

/// Errors returned by platform actuators.
#[derive(Debug, Error)]
pub enum ActuatorError {
    #[error("window not found: {0}")]
    WindowNotFound(WindowId),
    #[error("operation unsupported by this actuator: {0}")]
    Unsupported(&'static str),
    #[error("platform call failed: {0}")]
    Platform(String),
    #[error("serialisation failed: {0}")]
    Serialization(#[from] serde_json::Error),
}

/// What an actuator can do natively.
#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq)]
pub struct Capabilities {
    pub supports_arbitrary_geometry: bool,
    pub supports_workspace_creation: bool,
    pub supports_outer_tabs: bool,
}

impl Capabilities {
    /// Profile for a policy window manager such as GlazeWM or Rift.
    ///
    /// These WMs own layout and cannot accept arbitrary rectangles, nor can
    /// they be relied upon to create native workspaces. They can still host
    /// outer tab stacks.
    pub fn policy_wm() -> Self {
        Self {
            supports_arbitrary_geometry: false,
            supports_workspace_creation: false,
            supports_outer_tabs: true,
        }
    }
}

/// Thin platform adapter between the brain and the windowing system.
#[async_trait]
pub trait WmActuator {
    /// Enumerate currently managed windows.
    async fn list_windows(&self) -> Result<Vec<WindowNode>, ActuatorError>;

    /// Physical pixel rectangle for a monitor.
    async fn monitor_rect(&self, monitor: &MonitorId) -> Result<Rect, ActuatorError>;

    /// Apply exact rectangles to windows.
    ///
    /// Policy window managers (GlazeWM, Rift) cannot honour arbitrary rects:
    /// they own layout and will overwrite or refuse brain-set geometry.
    /// Platform actuators must bypass them with `SetWindowPos` on Windows or
    /// the Accessibility API (`AXPosition`/`AXSize`) on macOS, and configure
    /// the WM to exclude brain-managed windows from its own layout passes.
    async fn apply_geometries(
        &self,
        geometries: &[(WindowId, Rect)],
    ) -> Result<(), ActuatorError>;

    /// Mark a window as floating, excluding it from solver layout.
    async fn set_floating(&self, window: &WindowId, floating: bool)
        -> Result<(), ActuatorError>;

    /// Collapse windows into a shared outer tab stack without disturbing any
    /// tabs that the application owns internally.
    async fn group_into_tabs(&self, windows: &[WindowId]) -> Result<(), ActuatorError>;

    /// Create a workspace on a monitor.
    ///
    /// Returns `true` when a native workspace was created and `false` when the
    /// actuator had to fall back to a virtual workspace. macOS cannot create
    /// Spaces without disabling SIP, so callers must treat a `false` result
    /// as a normal outcome and keep SIP enabled.
    async fn create_workspace(
        &self,
        monitor: &MonitorId,
        workspace: &WorkspaceId,
    ) -> Result<bool, ActuatorError>;

    /// Move a window to a workspace, native or virtual.
    async fn move_to_workspace(
        &self,
        window: &WindowId,
        workspace: &WorkspaceId,
    ) -> Result<(), ActuatorError>;

    /// Statically reported capabilities for this actuator.
    fn capabilities(&self) -> Capabilities;
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Minimal actuator used to prove the trait is implementable off-platform.
    struct DummyActuator;

    #[async_trait]
    impl WmActuator for DummyActuator {
        async fn list_windows(&self) -> Result<Vec<WindowNode>, ActuatorError> {
            Ok(Vec::new())
        }

        async fn monitor_rect(&self, _monitor: &MonitorId) -> Result<Rect, ActuatorError> {
            Ok(Rect {
                x: 0,
                y: 0,
                width: 1920,
                height: 1080,
            })
        }

        async fn apply_geometries(
            &self,
            _geometries: &[(WindowId, Rect)],
        ) -> Result<(), ActuatorError> {
            Ok(())
        }

        async fn set_floating(
            &self,
            _window: &WindowId,
            _floating: bool,
        ) -> Result<(), ActuatorError> {
            Ok(())
        }

        async fn group_into_tabs(&self, _windows: &[WindowId]) -> Result<(), ActuatorError> {
            Ok(())
        }

        async fn create_workspace(
            &self,
            _monitor: &MonitorId,
            _workspace: &WorkspaceId,
        ) -> Result<bool, ActuatorError> {
            Ok(false)
        }

        async fn move_to_workspace(
            &self,
            _window: &WindowId,
            _workspace: &WorkspaceId,
        ) -> Result<(), ActuatorError> {
            Ok(())
        }

        fn capabilities(&self) -> Capabilities {
            Capabilities::policy_wm()
        }
    }

    #[test]
    fn policy_wm_capabilities_are_reported() {
        let actuator = DummyActuator;
        let caps = actuator.capabilities();
        assert!(!caps.supports_arbitrary_geometry);
        assert!(!caps.supports_workspace_creation);
        assert!(caps.supports_outer_tabs);
    }

    #[test]
    fn capability_roundtrip() {
        let json = serde_json::to_string(&Capabilities::policy_wm()).expect("serialise");
        let back: Capabilities = serde_json::from_str(&json).expect("deserialise");
        assert_eq!(back, Capabilities::policy_wm());
    }
}

//! Shared window-layout brain: anisotropic solver with thin per-OS actuators.
//!
//! Phase 1 provides the stable vocabulary and the platform contract. Later
//! phases add the solver, telemetry, GUI, ML tiers, and the Windows/macOS/
//! KWin actuator implementations.

pub mod actuator;
pub mod types;

pub use actuator::{ActuatorError, Capabilities, WmActuator};
pub use types::{
    AxisProfile, MitosisPlan, MonitorId, Rect, SteerOverride, WmEvent, WindowId, WindowNode,
    WorkspaceId,
};

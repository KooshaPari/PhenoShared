//! Shared domain types for the window-layout brain.
//!
//! These types are deliberately actuator agnostic: every platform adapter
//! serialises the same state into these shapes before the solver sees it.

use serde::{Deserialize, Serialize};

/// Opaque identifier for a window, assigned by the platform actuator.
pub type WindowId = String;
/// Identifier for a workspace. May be a native workspace or a virtual one.
pub type WorkspaceId = String;
/// Identifier for a physical monitor.
pub type MonitorId = String;

/// Rectangle in physical screen coordinates, in pixels.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

impl Rect {
    /// True when the rectangle has a positive area.
    pub fn has_area(&self) -> bool {
        self.width > 0 && self.height > 0
    }
}

/// Per-axis layout preferences used by the anisotropic solver.
///
/// `min_size` is a hard readability floor in pixels. `weight` controls how
/// strongly this axis resists compression relative to the other axis.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub struct AxisProfile {
    pub min_size: u32,
    pub weight: f64,
}

impl AxisProfile {
    /// Neutral profile with no floor and equal pressure on both axes.
    pub fn new(min_size: u32, weight: f64) -> Self {
        Self { min_size, weight }
    }
}

/// A managed window as seen by the brain.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub struct WindowNode {
    pub id: WindowId,
    pub title: String,
    pub app: String,
    pub rect: Rect,
    pub workspace: WorkspaceId,
    pub monitor: MonitorId,
    pub floating: bool,
    pub horizontal: AxisProfile,
    pub vertical: AxisProfile,
}

/// Events reported by actuators into the brain's telemetry and event bus.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub enum WmEvent {
    WindowOpened(WindowNode),
    WindowClosed(WindowId),
    WindowFocused(WindowId),
    WindowGeometryChanged {
        id: WindowId,
        rect: Rect,
        user_initiated: bool,
    },
    SteerTriggered {
        window: WindowId,
        steer: SteerOverride,
        at_epoch_ms: u64,
    },
}

/// A user-issued Steer preference with a bounded lifetime.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub struct SteerOverride {
    pub window: WindowId,
    /// Desired width share, in the range 0.0..=1.0, when overriding width.
    pub width_share: Option<f64>,
    /// Desired height share, in the range 0.0..=1.0, when overriding height.
    pub height_share: Option<f64>,
    /// Lifetime of this override in milliseconds.
    pub ttl_ms: u64,
}

/// Actuator-agnostic mitosis instruction: split an overflowing workspace.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq)]
pub struct MitosisPlan {
    pub source_workspace: WorkspaceId,
    pub target_workspace: WorkspaceId,
    pub monitor: MonitorId,
    /// Windows that keep their place in the source workspace.
    pub stay_windows: Vec<WindowId>,
    /// Windows that move to the newly created (or virtual) workspace.
    pub move_windows: Vec<WindowId>,
    /// True when the target workspace must be simulated because the platform
    /// cannot create native workspaces (notably macOS Spaces with SIP on).
    pub virtual_workspace: bool,
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_rect() -> Rect {
        Rect {
            x: 10,
            y: 20,
            width: 1280,
            height: 720,
        }
    }

    fn sample_profile() -> AxisProfile {
        AxisProfile::new(320, 1.5)
    }

    fn sample_window() -> WindowNode {
        WindowNode {
            id: "win-1".into(),
            title: "Editor".into(),
            app: "code".into(),
            rect: sample_rect(),
            workspace: "ws-1".into(),
            monitor: "monitor-1".into(),
            floating: false,
            horizontal: sample_profile(),
            vertical: AxisProfile::new(200, 0.75),
        }
    }

    fn sample_steer() -> SteerOverride {
        SteerOverride {
            window: "win-1".into(),
            width_share: Some(0.7),
            height_share: None,
            ttl_ms: 15_000,
        }
    }

    fn assert_roundtrip<T>(value: &T)
    where
        T: Serialize + for<'de> Deserialize<'de> + PartialEq + std::fmt::Debug,
    {
        let json = serde_json::to_string(value).expect("serialise");
        let back: T = serde_json::from_str(&json).expect("deserialise");
        assert_eq!(&back, value);
    }

    #[test]
    fn rect_roundtrip() {
        assert_roundtrip(&sample_rect());
    }

    #[test]
    fn axis_profile_roundtrip() {
        assert_roundtrip(&sample_profile());
    }

    #[test]
    fn window_node_roundtrip() {
        assert_roundtrip(&sample_window());
    }

    #[test]
    fn wm_event_roundtrip() {
        assert_roundtrip(&WmEvent::WindowOpened(sample_window()));
        assert_roundtrip(&WmEvent::WindowClosed("win-1".into()));
        assert_roundtrip(&WmEvent::WindowFocused("win-1".into()));
        assert_roundtrip(&WmEvent::WindowGeometryChanged {
            id: "win-1".into(),
            rect: sample_rect(),
            user_initiated: true,
        });
        assert_roundtrip(&WmEvent::SteerTriggered {
            window: "win-1".into(),
            steer: sample_steer(),
            at_epoch_ms: 1_700_000_000_000,
        });
    }

    #[test]
    fn steer_override_roundtrip() {
        assert_roundtrip(&sample_steer());
    }

    #[test]
    fn mitosis_plan_roundtrip() {
        assert_roundtrip(&MitosisPlan {
            source_workspace: "ws-1".into(),
            target_workspace: "ws-2".into(),
            monitor: "monitor-1".into(),
            stay_windows: vec!["win-1".into(), "win-2".into()],
            move_windows: vec!["win-3".into()],
            virtual_workspace: true,
        });
    }
}

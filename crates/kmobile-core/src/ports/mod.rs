//! Hexagonal port traits for KMobile.
//!
//! Every adapter — CLI, API, MCP, TUI — works through these traits.

pub mod device;
pub mod project;
pub mod simulator;
pub mod testing;

pub use device::{DevicePort, DeviceInfo};
pub use project::{ProjectPort, ProjectStatus};
pub use simulator::{SimulatorPort, SimulatorInfo};
pub use testing::{TestingPort, TestResult};

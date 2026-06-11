//! Hexagonal port traits for KMobile.
//!
//! Every adapter — CLI, API, MCP, TUI — works through these traits.

pub mod device;
pub mod material;
pub mod project;
pub mod serialization;
pub mod simulator;
pub mod testing;

pub use device::{DevicePort, DeviceInfo};
pub use material::{
    AssetInfo, AssetKind, InMemoryMaterialPort, MaterialPort, MockMaterialCall, MockMaterialPort,
    MutableInMemoryMaterialPort,
};
pub use project::{ProjectPort, ProjectStatus};
pub use serialization::{JsonFileSerializer, MockSerializationPort, SerializationPort};
pub use simulator::{SimulatorPort, SimulatorInfo};
pub use testing::{TestingPort, TestResult};

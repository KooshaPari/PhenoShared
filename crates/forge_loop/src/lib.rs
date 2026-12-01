//! # Forge Loop
//!
//! Native loop and monitor functionality for ForgeCode.
//!
//! This crate provides:
//! - `$loop` command: Periodic autonomous execution
//! - `$monitor` command: Conditional/event-driven execution
//!
//! ## Usage
//!
//! ```rust,no_run
//! use std::sync::Arc;
//! use std::time::Duration;
//! use forge_loop::{LoopExecutor, LoopId, LoopScheduler, Result};
//!
//! struct PrintExecutor;
//!
//! #[async_trait::async_trait]
//! impl LoopExecutor for PrintExecutor {
//!     async fn execute(&self, loop_id: &LoopId, conversation_id: &str, prompt: &str) -> Result<()> {
//!         println!("loop {loop_id} on {conversation_id}: {prompt}");
//!         Ok(())
//!     }
//! }
//!
//! # async fn example() -> Result<()> {
//! let mut scheduler = LoopScheduler::new(Arc::new(PrintExecutor));
//!
//! let loop_id = scheduler
//!     .start_loop(
//!         Duration::from_secs(300), // must be at least 60s
//!         "continue working".to_string(),
//!         "conversation-id".to_string(),
//!     )
//!     .await?;
//!
//! println!("Started loop: {loop_id}");
//! # Ok(())
//! # }
//! ```

mod executor;
mod scheduler;
mod state;

pub use executor::{ForgeLoopExecutor, LoopExecutor};
pub use scheduler::{LoopConfig, LoopId, LoopScheduler, LoopStatus};
pub use state::{Condition, LoopEntry, LoopState, MonitorEntry};
pub use thiserror::Error;

#[derive(Debug, Error)]
pub enum LoopError {
    #[error("Loop not found: {0}")]
    NotFound(LoopId),

    #[error("Invalid interval: {0}")]
    InvalidInterval(String),

    #[error("Execution failed: {0}")]
    ExecutionFailed(String),

    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),

    #[error("JSON error: {0}")]
    Json(#[from] serde_json::Error),
}

pub type Result<T> = std::result::Result<T, LoopError>;

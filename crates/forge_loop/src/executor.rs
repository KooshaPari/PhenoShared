//! Loop executor - trait and basic implementation for executing prompts

use crate::{LoopError, LoopId, Result};

/// Trait for executing loop prompts
///
/// Implement this trait to integrate with Forge's conversation system.
#[async_trait::async_trait]
pub trait LoopExecutor: Send + Sync {
    /// Execute a prompt in the given conversation
    async fn execute(&self, loop_id: &LoopId, conversation_id: &str, prompt: &str) -> Result<()>;
}

/// Simple executor that spawns forge with the prompt
pub struct ForgeLoopExecutor {
    forge_bin: String,
}

impl ForgeLoopExecutor {
    /// Create a new Forge loop executor
    pub fn new(forge_bin: impl Into<String>) -> Self {
        Self { forge_bin: forge_bin.into() }
    }
}

#[async_trait::async_trait]
impl LoopExecutor for ForgeLoopExecutor {
    async fn execute(&self, loop_id: &LoopId, conversation_id: &str, prompt: &str) -> Result<()> {
        tracing::info!(
            loop_id = %loop_id,
            conversation = conversation_id,
            "Executing loop prompt"
        );

        let output = tokio::process::Command::new(&self.forge_bin)
            .args(["-p", prompt])
            .arg("--conversation-id")
            .arg(conversation_id)
            .output()
            .await
            .map_err(std::io::Error::other)?;

        if !output.status.success() {
            let stderr = bstr::ByteSlice::to_str_lossy(output.stderr.as_slice());
            tracing::error!("Loop execution failed: {}", stderr);
            return Err(LoopError::ExecutionFailed(stderr.to_string()));
        }

        tracing::info!(loop_id = %loop_id, "Loop execution completed");
        Ok(())
    }
}

/// Mock executor for testing
#[cfg(test)]
pub struct MockExecutor {
    pub calls: std::sync::Arc<std::sync::Mutex<Vec<(LoopId, String, String)>>>,
}

#[cfg(test)]
impl MockExecutor {
    pub fn new() -> Self {
        Self {
            calls: std::sync::Arc::new(std::sync::Mutex::new(Vec::new())),
        }
    }
}

#[cfg(test)]
#[async_trait::async_trait]
impl LoopExecutor for MockExecutor {
    async fn execute(&self, loop_id: &LoopId, conversation_id: &str, prompt: &str) -> Result<()> {
        let mut calls = self.calls.lock().unwrap();
        calls.push((
            loop_id.clone(),
            conversation_id.to_string(),
            prompt.to_string(),
        ));
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn mock_executor_records_each_call() {
        let executor = MockExecutor::new();
        let id = LoopId("loop-1".to_string());

        executor.execute(&id, "conv-1", "keep going").await.unwrap();
        executor
            .execute(&id, "conv-2", "still going")
            .await
            .unwrap();

        let calls = executor.calls.lock().unwrap();
        assert_eq!(calls.len(), 2);
        let mut recorded = calls.iter();
        let first = recorded.next().expect("first call recorded");
        let second = recorded.next().expect("second call recorded");
        assert_eq!(first.1, "conv-1");
        assert_eq!(second.2, "still going");
    }

    #[test]
    fn forge_executor_is_constructible() {
        let executor = ForgeLoopExecutor::new("forge");
        assert_eq!(executor.forge_bin, "forge");
    }
}

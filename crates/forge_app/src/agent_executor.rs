use std::sync::Arc;
use std::time::Duration;

use anyhow::Context;
use convert_case::{Case, Casing};
use forge_domain::{
    AgentId, ChatRequest, ChatResponse, ChatResponseContent, Conversation, ConversationId, Event,
    TitleFormat, ToolCallContext, ToolDefinition, ToolName, ToolOutput,
};
use forge_template::Element;
use futures::StreamExt;
use tokio::sync::RwLock;

use crate::error::Error;
use crate::{AgentRegistry, ConversationService, EnvironmentInfra, Services};

pub(crate) fn surface_error(error: anyhow::Error) -> anyhow::Error {
    if crate::retry::should_retry(&error) {
        anyhow::Error::new(forge_domain::Error::Retryable(anyhow::anyhow!(
            "Task provider retries exhausted: {error}"
        )))
    } else {
        error
    }
}

pub(crate) fn empty_output_error(
    last_retry: Option<(&forge_domain::Cause, Duration)>,
) -> anyhow::Result<ToolOutput> {
    match last_retry {
        Some((cause, duration)) => Err(anyhow::Error::new(forge_domain::Error::Retryable(
            anyhow::anyhow!(
                "Task provider retries exhausted with no output after {duration:?}: {}",
                cause.as_str()
            ),
        ))),
        None => Err(Error::EmptyToolResponse.into()),
    }
}

#[derive(Clone)]
pub struct AgentExecutor<S> {
    services: Arc<S>,
    pub tool_agents: Arc<RwLock<Option<Vec<ToolDefinition>>>>,
}

impl<S: Services + EnvironmentInfra<Config = forge_config::ForgeConfig>> AgentExecutor<S> {
    pub fn new(services: Arc<S>) -> Self {
        Self { services, tool_agents: Arc::new(RwLock::new(None)) }
    }

    /// Returns a list of tool definitions for all available agents.
    pub async fn agent_definitions(&self) -> anyhow::Result<Vec<ToolDefinition>> {
        if let Some(tool_agents) = self.tool_agents.read().await.clone() {
            return Ok(tool_agents);
        }
        let agents = self.services.get_agents().await?;
        let tools: Vec<ToolDefinition> = agents.into_iter().map(Into::into).collect();
        *self.tool_agents.write().await = Some(tools.clone());
        Ok(tools)
    }

    /// Executes an agent tool call by creating a new chat request for the
    /// Executes an agent tool call by creating a new chat request for the
    /// specified agent. If conversation_id is provided, the agent will reuse
    /// that conversation, maintaining context across invocations. Otherwise,
    /// a new conversation is created.
    #[tracing::instrument(skip(self, task, ctx), fields(agent = %agent_id, conversation = ?conversation_id))]
    pub async fn execute(
        &self,
        agent_id: AgentId,
        task: String,
        ctx: &ToolCallContext,
        conversation_id: Option<ConversationId>,
        parent_id: Option<ConversationId>,
    ) -> anyhow::Result<ToolOutput> {
        ctx.send_tool_input(
            TitleFormat::debug(format!(
                "{} [Agent]",
                agent_id.as_str().to_case(Case::UpperSnake)
            ))
            .sub_title(task.as_str()),
        )
        .await?;

        // Reuse existing conversation if provided, otherwise create a new one
        let conversation = if let Some(conversation_id) = conversation_id {
            self.services
                .conversation_service()
                .find_conversation(&conversation_id)
                .await?
                .ok_or(Error::ConversationNotFound { id: conversation_id })?
        } else {
            // Create context with agent initiator since it's spawned by a
            // parent agent This is crucial for GitHub Copilot
            // billing optimization
            let context = forge_domain::Context::default().initiator("agent".to_string());
            let mut conversation = Conversation::generate()
                .title(task.clone())
                .context(context.clone());
            if let Some(parent) = parent_id {
                conversation.parent_id = Some(parent);
            }
            if let Some(source) = ctx.source() {
                conversation.source = Some(source.to_string());
            }
            self.services
                .conversation_service()
                .upsert_conversation(conversation.clone())
                .await?;
            conversation
        };
        // Execute the request through the ForgeApp
        let app = crate::ForgeApp::new(self.services.clone())?;
        let mut response_stream = app
            .chat(
                agent_id.clone(),
                ChatRequest::new(Event::new(task.clone()), conversation.id),
            )
            .await?;

        // Collect responses from the agent, classifying nested provider
        // failures as actionable retry metadata instead of an opaque message.
        collect_agent_output(ctx, &agent_id, &task, conversation.id, &mut response_stream).await
    }

    pub async fn contains_tool(&self, tool_name: &ToolName) -> anyhow::Result<bool> {
        let agent_tools = self.agent_definitions().await?;
        Ok(agent_tools.iter().any(|tool| tool.name == *tool_name))
    }
}

/// Consumes a nested agent's response stream and produces the tool output that
/// is returned to the calling model.
///
/// Retry events are forwarded to the caller's UI and remembered, so that a
/// completion that produced no output is reported as an actionable retryable
/// error carrying the cause and duration rather than an opaque empty response.
/// A stream error is classified with [`surface_error`] so retryable provider
/// failures stay retryable instead of being flattened.
pub(crate) async fn collect_agent_output(
    ctx: &ToolCallContext,
    agent_id: &AgentId,
    task: &str,
    conversation_id: ConversationId,
    response_stream: &mut (impl futures::Stream<Item = anyhow::Result<ChatResponse>> + Unpin),
) -> anyhow::Result<ToolOutput> {
    let mut output = String::new();
    let mut last_retry = None;
    while let Some(message) = response_stream.next().await {
        let message = message.map_err(surface_error)?;
        if matches!(
            &message,
            ChatResponse::ToolCallStart { .. } | ChatResponse::ToolCallEnd(_)
        ) {
            output.clear();
        }
        match message {
            ChatResponse::TaskMessage { ref content } => match content {
                ChatResponseContent::ToolInput(_) => ctx.send(message).await?,
                ChatResponseContent::ToolOutput(_) => {}
                ChatResponseContent::Markdown { text, partial } => {
                    if *partial {
                        output.push_str(text);
                    } else {
                        output = text.to_string();
                    }
                }
            },
            ChatResponse::TaskReasoning { .. } => {}
            ChatResponse::TaskComplete => {}
            ChatResponse::ToolCallStart { .. } => ctx.send(message).await?,
            ChatResponse::ToolCallEnd(_) => ctx.send(message).await?,
            ChatResponse::RetryAttempt { ref cause, duration } => {
                last_retry = Some((cause.clone(), duration));
                ctx.send(message).await?;
            }
            ChatResponse::Interrupt { reason } => {
                return Err(Error::AgentToolInterrupted(reason))
                        .context(format!(
                            "Tool call to '{}' failed.\n\
                             Note: This is an AGENTIC tool (powered by an LLM), not a traditional function.\n\
                             The failure occurred because the underlying LLM did not behave as expected.\n\
                             This is typically caused by model limitations, prompt issues, or reaching safety limits.",
                            agent_id.as_str()
                        ));
            }
        }
    }
    if !output.is_empty() {
        // Create tool output
        Ok(ToolOutput::ai(
            conversation_id,
            Element::new("task_completed")
                .attr("task", task)
                .append(Element::new("output").text(output)),
        ))
    } else {
        empty_output_error(
            last_retry
                .as_ref()
                .map(|(cause, duration)| (cause, *duration)),
        )
    }
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use forge_domain::{Cause, ChatResponse, Error as DomainError};

    use super::{empty_output_error, surface_error};

    fn assert_retryable(error: &anyhow::Error) {
        assert!(matches!(
            error.downcast_ref::<DomainError>(),
            Some(DomainError::Retryable(_))
        ));
    }

    #[test]
    fn retryable_stream_error_is_actionable() {
        let error = surface_error(DomainError::Retryable(anyhow::anyhow!("429 cooldown")).into());
        let message = error.to_string();

        assert!(message.contains("Task provider retries exhausted"));
        assert!(message.contains("429 cooldown"));
        assert_retryable(&error);
    }

    #[test]
    fn non_retryable_stream_error_is_unchanged() {
        let error = surface_error(anyhow::anyhow!("socket closed"));

        assert_eq!(error.to_string(), "socket closed");
        assert!(error.downcast_ref::<DomainError>().is_none());
    }

    #[test]
    fn empty_output_after_retry_is_retryable() {
        let cause = Cause::from(&anyhow::anyhow!("503 unavailable"));
        let error = empty_output_error(Some((&cause, Duration::from_secs(2)))).unwrap_err();
        let message = error.to_string();

        assert!(message.contains("Task provider retries exhausted with no output"));
        assert!(message.contains("503 unavailable"));
        assert!(message.contains("2s"));
        assert_retryable(&error);
    }

    #[test]
    fn empty_output_without_retry_is_empty_tool_response() {
        let error = empty_output_error(None).unwrap_err();

        assert!(
            error
                .downcast_ref::<super::Error>()
                .is_some_and(|error| { matches!(error, super::Error::EmptyToolResponse) })
        );
    }

    #[test]
    fn retry_metadata_survives_to_empty_output() {
        let cause = Cause::from(&anyhow::anyhow!("rate limited"));
        let retry = ChatResponse::RetryAttempt { cause, duration: Duration::from_secs(1) };
        let mut last_retry = None;
        if let ChatResponse::RetryAttempt { cause, duration } = retry {
            last_retry = Some((cause, duration));
        }
        let retry = last_retry
            .as_ref()
            .map(|(cause, duration)| (cause, *duration));
        let error = empty_output_error(retry).unwrap_err();

        assert_retryable(&error);
    }
}

"""Venture Platform - Workflow Executor

Executes workflows and manages their lifecycle.
"""

import asyncio
import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Callable, Coroutine

from dataclasses import dataclass

from dataclasses import dataclass

from venture.workflows.state_machine import (
    InvalidStateTransition,
    WorkflowState,
    WorkflowStateMachine,
)


@dataclass
class WorkflowDefinition:
    """A workflow definition with metadata and steps."""

    workflow_id: str
    steps: list[dict] = field(default_factory=list)



@dataclass
class WorkflowDefinition:
    """A workflow definition with metadata and steps."""

    workflow_id: str
    steps: list[dict] = field(default_factory=list)


logger = logging.getLogger(__name__)


@dataclass
class WorkflowContext:
    """Context passed to workflow execution functions."""

    workflow_id: str
    objective: str
    budget_cents: int
    state: WorkflowState = WorkflowState.PENDING
    state_history: list[dict] = field(default_factory=list)

    def record_state(self, new_state: WorkflowState, reason: str = "") -> None:
        """Record a state change in history."""
        self.state_history.append(
            {
                "from": self.state.value,
                "to": new_state.value,
                "reason": reason,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        )
        self.state = new_state


@dataclass
class WorkflowResult:
    """Result of workflow execution."""

    workflow_id: str
    state: WorkflowState
    output: dict[str, Any] | None = None
    error: str | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    duration_ms: int | None = None


class WorkflowExecutor:
    """Executes workflows and manages their lifecycle.

    Usage:
        executor = WorkflowExecutor()

        # Register a workflow function
        async def my_workflow(ctx: WorkflowContext) -> dict:
            await do_work()
            return {"result": "done"}

        executor.register("my_workflow", my_workflow)

        # Execute
        result = await executor.execute(
            workflow_id="wf-123",
            objective="do something",
            budget_cents=1000,
            workflow_type="my_workflow",
        )
    """

    def __init__(self):
        self._workflows: dict[str, Callable[..., Coroutine]] = {}
        self._running: dict[str, WorkflowContext] = {}
        self._fsm = WorkflowStateMachine()

    def register(self, name: str, func: Callable[..., Coroutine]) -> None:
        """Register a workflow execution function.

        Args:
            name: Workflow type name
            func: Async function that takes WorkflowContext and returns output dict
        """
        self._workflows[name] = func

    def get_registered(self) -> list[str]:
        """Get list of registered workflow types."""
        return list(self._workflows.keys())

    async def execute(
        self,
        workflow_id: str,
        objective: str,
        budget_cents: int,
        workflow_type: str = "default",
        timeout_seconds: int = 3600,
    ) -> WorkflowResult:
        """Execute a workflow.

        Args:
            workflow_id: Unique workflow identifier
            objective: Workflow objective/goal
            budget_cents: Budget allocated in cents
            workflow_type: Type of workflow to execute
            timeout_seconds: Execution timeout

        Returns:
            WorkflowResult with execution outcome
        """
        context = WorkflowContext(
            workflow_id=workflow_id,
            objective=objective,
            budget_cents=budget_cents,
        )

        result = WorkflowResult(
            workflow_id=workflow_id,
            state=WorkflowState.PENDING,
        )

        try:
            # Get workflow function
            if workflow_type not in self._workflows:
                # Use default workflow if none registered
                workflow_func = self._default_workflow
            else:
                workflow_func = self._workflows[workflow_type]

            # Track running workflow
            self._running[workflow_id] = context

            # Transition to SCHEDULED
            context.record_state(
                self._fsm.transition(context.state, WorkflowState.SCHEDULED),
                "workflow scheduled",
            )
            result.state = context.state

            # Transition to RUNNING
            context.record_state(
                self._fsm.transition(context.state, WorkflowState.RUNNING),
                "workflow started",
            )
            result.state = context.state
            result.started_at = datetime.now(timezone.utc)

            # Execute with timeout
            try:
                output = await asyncio.wait_for(
                    workflow_func(context), timeout=timeout_seconds
                )
                result.output = output

                # Transition to COMPLETED
                context.record_state(
                    self._fsm.transition(context.state, WorkflowState.COMPLETED),
                    "workflow completed",
                )
                result.state = context.state

            except asyncio.TimeoutError:
                # Transition to TIMEOUT
                context.record_state(
                    self._fsm.transition(context.state, WorkflowState.TIMEOUT),
                    f"workflow timed out after {timeout_seconds}s",
                )
                result.state = context.state
                result.error = f"Execution timeout after {timeout_seconds} seconds"

        except InvalidStateTransition as e:
            logger.error(f"Invalid state transition for {workflow_id}: {e}")
            result.error = str(e)
            # Try to transition to FAILED
            try:
                context.record_state(
                    self._fsm.transition(context.state, WorkflowState.FAILED),
                    f"invalid transition: {e}",
                )
            except InvalidStateTransition:
                pass
            result.state = context.state

        except Exception as e:
            logger.exception(f"Workflow {workflow_id} failed: {e}")
            result.error = str(e)
            # Try to transition to FAILED
            try:
                context.record_state(
                    self._fsm.transition(context.state, WorkflowState.FAILED),
                    f"execution error: {e}",
                )
            except InvalidStateTransition:
                pass
            result.state = context.state

        finally:
            # Clean up running workflow
            self._running.pop(workflow_id, None)
            result.completed_at = datetime.now(timezone.utc)
            if result.started_at:
                result.duration_ms = int(
                    (result.completed_at - result.started_at).total_seconds() * 1000
                )

        return result

    async def cancel(self, workflow_id: str) -> bool:
        """Cancel a running workflow.

        Args:
            workflow_id: ID of workflow to cancel

        Returns:
            True if cancelled, False if not found or cannot cancel
        """
        context = self._running.get(workflow_id)
        if context is None:
            return False

        if not self._fsm.can_cancel(context.state):
            return False

        try:
            context.record_state(
                self._fsm.transition(context.state, WorkflowState.CANCELLED),
                "cancelled by user",
            )
            return True
        except InvalidStateTransition:
            return False

    async def freeze(self, workflow_id: str, reason: str = "") -> bool:
        """Freeze a running workflow.

        Args:
            workflow_id: ID of workflow to freeze
            reason: Reason for freezing

        Returns:
            True if frozen, False if not possible
        """
        context = self._running.get(workflow_id)
        if context is None:
            return False

        if not self._fsm.can_freeze(context.state):
            return False

        try:
            context.record_state(
                self._fsm.transition(context.state, WorkflowState.FROZEN),
                reason or "frozen by control plane",
            )
            return True
        except InvalidStateTransition:
            return False

    async def retry(
        self,
        workflow_id: str,
        max_retries: int = 3,
        backoff_seconds: float = 1.0,
    ) -> WorkflowResult:
        """Retry a failed or cancelled workflow.

        Args:
            workflow_id: ID of workflow to retry
            max_retries: Maximum number of retry attempts
            backoff_seconds: Initial backoff delay between retries (exponential)

        Returns:
            WorkflowResult with outcome of retry attempt
        """
        # Reset to PENDING then re-execute
        context = WorkflowContext(
            workflow_id=workflow_id,
            objective=getattr(self, "_objectives", {}).get(workflow_id, "retry"),
            budget_cents=0,
        )
        context.record_state(WorkflowState.PENDING, "retry initiated")

        last_result: WorkflowResult | None = None
        for attempt in range(1, max_retries + 1):
            logger.info(
                f"Retry attempt {attempt}/{max_retries} for workflow {workflow_id}"
            )
            context.record_state(WorkflowState.PENDING, f"retry attempt {attempt}")

            result = await self.execute(
                workflow_id=workflow_id,
                objective=context.objective,
                budget_cents=context.budget_cents,
            )
            last_result = result

            if result.state == WorkflowState.COMPLETED:
                logger.info(f"Workflow {workflow_id} succeeded on attempt {attempt}")
                return result

            # Exponential backoff
            if attempt < max_retries:
                await asyncio.sleep(backoff_seconds * (2 ** (attempt - 1)))

        logger.warning(f"Workflow {workflow_id} exhausted all {max_retries} retries")
        if last_result is not None:
            return last_result

        return WorkflowResult(
            workflow_id=workflow_id,
            state=WorkflowState.FAILED,
            error=f"Failed after {max_retries} retry attempts",
        )

    async def suspend(self, workflow_id: str) -> bool:
        """Suspend a running workflow.

        Args:
            workflow_id: ID of workflow to suspend

        Returns:
            True if suspended, False if not possible
        """
        context = self._running.get(workflow_id)
        if context is None:
            return False

        if not self._fsm.can_suspend(context.state):
            return False

        try:
            context.record_state(
                self._fsm.transition(context.state, WorkflowState.SUSPENDED),
                "suspended by user",
            )
            return True
        except InvalidStateTransition:
            return False

    async def resume(self, workflow_id: str) -> bool:
        """Resume a frozen or suspended workflow.

        Args:
            workflow_id: ID of workflow to resume

        Returns:
            True if resumed, False if not possible
        """
        context = self._running.get(workflow_id)
        if context is None:
            return False

        if not self._fsm.can_resume(context.state):
            return False

        try:
            context.record_state(
                self._fsm.transition(context.state, WorkflowState.RUNNING), "resumed"
            )
            return True
        except InvalidStateTransition:
            return False

    def get_running(self) -> list[WorkflowContext]:
        """Get all currently running workflows."""
        return list(self._running.values())

    async def _default_workflow(self, ctx: WorkflowContext) -> WorkflowDefinition:
        """Default workflow implementation.

        Override by registering your own workflow function.
        """
        logger.info(f"Executing default workflow: {ctx.workflow_id}")
        # Simulate work
        await asyncio.sleep(0.1)
        return WorkflowDefinition(workflow_id="default", steps=[])


# Global executor instance
_executor: WorkflowExecutor | None = None


def get_executor() -> WorkflowExecutor:
    """Get the global workflow executor."""
    global _executor
    if _executor is None:
        _executor = WorkflowExecutor()
    return _executor

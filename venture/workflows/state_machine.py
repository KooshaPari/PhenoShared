"""Venture Platform - Workflow State Machine

Defines the workflow lifecycle and state transitions.
"""

from enum import Enum


class WorkflowState(str, Enum):
    """Workflow states."""

    # Initial state
    PENDING = "PENDING"

    # Scheduled for execution
    SCHEDULED = "SCHEDULED"

    # Currently executing
    RUNNING = "RUNNING"

    # Completed successfully
    COMPLETED = "COMPLETED"

    # Failed with error
    FAILED = "FAILED"

    # Cancelled by user or system
    CANCELLED = "CANCELLED"

    # Frozen by control plane
    FROZEN = "FROZEN"

    # Suspended (paused mid-execution) - FR-WF: all states
    SUSPENDED = "SUSPENDED"

    # Timed out
    TIMEOUT = "TIMEOUT"


class InvalidStateTransition(Exception):
    """Raised when an invalid state transition is attempted."""

    def __init__(self, from_state: WorkflowState, to_state: WorkflowState):
        self.from_state = from_state
        self.to_state = to_state
        super().__init__(
            f"Invalid state transition from {from_state.value} to {to_state.value}"
        )


# Valid state transitions
# Key: source state, Value: set of valid target states
STATE_TRANSITIONS: dict[WorkflowState, set[WorkflowState]] = {
    WorkflowState.PENDING: {
        WorkflowState.SCHEDULED,
        WorkflowState.CANCELLED,
        WorkflowState.FAILED,
    },
    WorkflowState.SCHEDULED: {
        WorkflowState.RUNNING,
        WorkflowState.CANCELLED,
        WorkflowState.FAILED,
        WorkflowState.TIMEOUT,
    },
    WorkflowState.RUNNING: {
        WorkflowState.COMPLETED,
        WorkflowState.FAILED,
        WorkflowState.CANCELLED,
        WorkflowState.FROZEN,
        WorkflowState.SUSPENDED,  # FR-WF: all states
        WorkflowState.TIMEOUT,
    },
    WorkflowState.SUSPENDED: {
        WorkflowState.RUNNING,  # Resume from suspension
        WorkflowState.CANCELLED,
    },
    WorkflowState.FROZEN: {
        WorkflowState.RUNNING,  # Resume
        WorkflowState.CANCELLED,
    },
    # Terminal states - no transitions allowed
    WorkflowState.COMPLETED: set(),
    WorkflowState.FAILED: set(),
    WorkflowState.CANCELLED: set(),
    WorkflowState.TIMEOUT: set(),
}


class WorkflowStateMachine:
    """State machine for workflow lifecycle management.

    Validates and executes state transitions for workflows.

    Usage:
        fsm = WorkflowStateMachine()

        # Transition to RUNNING
        new_state = fsm.transition(WorkflowState.PENDING, WorkflowState.RUNNING)

        # Invalid transition raises exception
        fsm.transition(WorkflowState.COMPLETED, WorkflowState.RUNNING)
        # Raises: InvalidStateTransition
    """

    @staticmethod
    def is_valid_transition(
        from_state: WorkflowState, to_state: WorkflowState
    ) -> bool:
        """Check if a state transition is valid."""
        if from_state not in STATE_TRANSITIONS:
            return False
        return to_state in STATE_TRANSITIONS[from_state]

    @staticmethod
    def get_valid_transitions(from_state: WorkflowState) -> set[WorkflowState]:
        """Get all valid transitions from a given state."""
        return STATE_TRANSITIONS.get(from_state, set())

    @staticmethod
    def is_terminal_state(state: WorkflowState) -> bool:
        """Check if a state is terminal (no further transitions allowed)."""
        return state in {
            WorkflowState.COMPLETED,
            WorkflowState.FAILED,
            WorkflowState.CANCELLED,
            WorkflowState.TIMEOUT,
        }

    @staticmethod
    def transition(
        from_state: WorkflowState, to_state: WorkflowState
    ) -> WorkflowState:
        """Execute a state transition.

        Args:
            from_state: Current state
            to_state: Desired new state

        Returns:
            The new state if transition is valid

        Raises:
            InvalidStateTransition: If the transition is not allowed
        """
        if not WorkflowStateMachine.is_valid_transition(from_state, to_state):
            raise InvalidStateTransition(from_state, to_state)
        return to_state

    @classmethod
    def can_cancel(cls, state: WorkflowState) -> bool:
        """Check if workflow can be cancelled from current state."""
        return WorkflowState.CANCELLED in cls.get_valid_transitions(state)

    @classmethod
    def can_resume(cls, state: WorkflowState) -> bool:
        """Check if workflow can be resumed from current state."""
        return WorkflowState.RUNNING in cls.get_valid_transitions(state)

    @classmethod
    def can_freeze(cls, state: WorkflowState) -> bool:
        """Check if workflow can be frozen from current state."""
        return WorkflowState.FROZEN in cls.get_valid_transitions(state)

    @classmethod
    def can_suspend(cls, state: WorkflowState) -> bool:
        """Check if workflow can be suspended (paused) from current state."""
        return WorkflowState.SUSPENDED in cls.get_valid_transitions(state)

    @classmethod
    def can_execute(cls, state: WorkflowState) -> bool:
        """Check if workflow can be executed from current state."""
        return WorkflowState.RUNNING in cls.get_valid_transitions(state)

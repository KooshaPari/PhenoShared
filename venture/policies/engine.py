"""Venture Platform - Policy Engine

Evaluates policy rules against requests. Supports operators: eq, ne, in, regex.
Implements FR-POL-002 (Rule Evaluation) and FR-POL-003 (Tool Allowlists).
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from enum import Enum
from typing import Any


class PolicyDecision(str, Enum):
    """Outcome of a policy rule evaluation."""

    ALLOW = "ALLOW"
    DENY = "DENY"


# FR-POL-003: Tool Allowlist result
@dataclass
class ToolAllowlistResult:
    """Result of a tool allowlist check."""

    allowed: bool
    denied_tools: list[str] = field(default_factory=list)
    reason: str | None = None


# FR-POL-002: Rule evaluation result
@dataclass
class PolicyEvaluationResult:
    """Result of a policy evaluation."""

    decision: PolicyDecision
    matched_rule: str | None = None
    denied_tools: list[str] = field(default_factory=list)
    reason: str | None = None
    policy_bundle_id: str | None = None
    metadata: dict[str, Any] = field(default_factory=dict)


class RuleOperator(str, Enum):
    """Supported operators for rule evaluation (FR-POL-002)."""

    EQ = "eq"
    NE = "ne"
    IN = "in"
    REGEX = "regex"


@dataclass
class PolicyRule:
    """A single policy rule."""

    name: str
    operator: RuleOperator
    field: str  # dot-notation path into context, e.g. "request.role"
    value: Any  # expected value or pattern


@dataclass
class PolicyBundle:
    """A collection of policy rules and tool allowlists (FR-POL-001)."""

    version: str  # semantic versioning
    rules: list[PolicyRule] = field(default_factory=list)
    tool_allowlists: dict[str, list[str]] = field(
        default_factory=dict
    )  # role -> list of allowed tools


class PolicyEngine:
    """Evaluates policy rules against request context.

    Implements FR-POL-002 (Rule Evaluation) with operators: eq, ne, in, regex.
    Implements FR-POL-003 (Tool Allowlists) per role.

    Usage:
        engine = PolicyEngine()

        # Register a policy bundle
        engine.register_bundle(PolicyBundle(
            version="1.0.0",
            rules=[
                PolicyRule(name="deny_agent_tool", operator=RuleOperator.IN,
                           field="request.tool", value=["exec", "shell"]),
            ],
            tool_allowlists={"agent": ["read", "write"]},
        ))

        # Evaluate
        result = engine.evaluate(
            context={"request": {"tool": "exec", "role": "agent"}},
            bundle_id="1.0.0",
        )
        # result.decision == PolicyDecision.DENY
    """

    def __init__(self):
        self._bundles: dict[str, PolicyBundle] = {}
        self._active_bundle_id: str | None = None

    def register_bundle(self, bundle: PolicyBundle) -> None:
        """Register a policy bundle.

        Args:
            bundle: PolicyBundle to register
        """
        self._bundles[bundle.version] = bundle
        self._active_bundle_id = bundle.version

    def get_bundle(self, version: str | None = None) -> PolicyBundle | None:
        """Get a policy bundle by version."""
        version = version or self._active_bundle_id
        if version is None:
            return None
        return self._bundles.get(version)

    def set_active_bundle(self, version: str) -> None:
        """Set the active policy bundle version."""
        if version not in self._bundles:
            raise ValueError(f"Policy bundle {version} not registered")
        self._active_bundle_id = version

    def evaluate(
        self,
        context: dict[str, Any],
        bundle_id: str | None = None,
    ) -> PolicyEvaluationResult:
        """Evaluate all rules in a policy bundle against the given context.

        FR-POL-002: Implements eq, ne, in, regex operators.

        Args:
            context: Request context dict with dot-notation field paths
            bundle_id: Specific bundle version to evaluate; defaults to active

        Returns:
            PolicyEvaluationResult with decision and details
        """
        bundle = self.get_bundle(bundle_id)
        if bundle is None:
            return PolicyEvaluationResult(
                decision=PolicyDecision.ALLOW,
                reason="no active policy bundle",
            )

        # Evaluate each rule in order
        for rule in bundle.rules:
            try:
                actual = self._resolve_field(context, rule.field)
                matched = self._evaluate_operator(rule.operator, actual, rule.value)

                if matched:
                    # Rule triggered - return deny
                    return PolicyEvaluationResult(
                        decision=PolicyDecision.DENY,
                        matched_rule=rule.name,
                        reason=f"Rule '{rule.name}' matched",
                        policy_bundle_id=bundle.version,
                        metadata={
                            "field": rule.field,
                            "operator": rule.operator.value,
                            "value": rule.value,
                        },
                    )
            except KeyError, TypeError:
                # Field not present - rule does not match
                continue

        # No rules matched - allow
        return PolicyEvaluationResult(
            decision=PolicyDecision.ALLOW,
            policy_bundle_id=bundle.version,
        )

    def check_tool_allowlist(
        self,
        role: str,
        requested_tools: list[str],
        bundle_id: str | None = None,
    ) -> ToolAllowlistResult:
        """Check if requested tools are allowed for a given role.

        FR-POL-003: Enforce tool allowlists per role.

        Args:
            role: User/agent role
            requested_tools: List of tools being requested
            bundle_id: Specific bundle version; defaults to active

        Returns:
            ToolAllowlistResult indicating which tools are denied
        """
        bundle = self.get_bundle(bundle_id)
        if bundle is None:
            return ToolAllowlistResult(allowed=True)

        allowed_tools = bundle.tool_allowlists.get(role)
        if allowed_tools is None:
            # No allowlist for this role - deny by default
            return ToolAllowlistResult(
                allowed=False,
                denied_tools=requested_tools,
                reason=f"No tool allowlist defined for role '{role}'",
            )

        denied = [t for t in requested_tools if t not in allowed_tools]
        if denied:
            return ToolAllowlistResult(
                allowed=False,
                denied_tools=denied,
                reason=f"Tools not in allowlist for role '{role}': {denied}",
            )

        return ToolAllowlistResult(allowed=True, reason="all tools allowed")

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _resolve_field(context: dict[str, Any], field_path: str) -> Any:
        """Resolve a dot-notation field path into the context dict.

        Example:
            _resolve_field({"request": {"role": "admin"}}, "request.role")
            -> "admin"
        """
        parts = field_path.split(".")
        value: Any = context
        for part in parts:
            if isinstance(value, dict):
                value = value.get(part)
            elif hasattr(value, part):
                value = getattr(value, part)
            else:
                raise KeyError(field_path)
        return value

    @staticmethod
    def _evaluate_operator(op: RuleOperator, actual: Any, expected: Any) -> bool:
        """Evaluate an operator against actual vs expected value.

        Operators (FR-POL-002):
            eq     - equals
            ne      - not equals
            in      - is in list/collection
            regex   - regex match on string values
        """
        match op:
            case RuleOperator.EQ:
                return actual == expected
            case RuleOperator.NE:
                return actual != expected
            case RuleOperator.IN:
                return actual in expected
            case RuleOperator.REGEX:
                if not isinstance(actual, str) or not isinstance(expected, str):
                    return False
                return bool(re.match(expected, actual))
        return False


# Global engine instance
_engine: PolicyEngine | None = None


def get_policy_engine() -> PolicyEngine:
    """Get or create the global policy engine."""
    global _engine
    if _engine is None:
        _engine = PolicyEngine()
    return _engine

# FR-001 Direct Rich Result Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Verify the existing direct rich Agent result contract with independent field assertions.

**Architecture:** Test-only controlled Agent called through the public trait. No wrapper or production behavior changes.

**Tech Stack:** Rust 1.95.0, async-trait, Tokio tests, serde_json, offline locked Cargo.

---

## Task 1: Add direct rich-result controls

**Modify/test:** `tests/test_agent_dispatch.rs` only.
**Design:** [approved design](../specs/2026-09-05-fr001-direct-rich-result-design.md).

- [ ] Inspect the test-file diff and preserve unrelated edits. Append the code
      below using apply_patch; existing imports already supply Agent, Context,
      Output, OutputContent, Result and async_trait. For the first negative-control
      run only, set `out.metrics.steps = 3` instead of the shown `2`.

```rust
struct RichResultAgent(u8);

#[async_trait]
impl Agent for RichResultAgent {
    async fn run(&self, ctx: &Context) -> Result<Output> {
        assert_eq!(ctx.input, "rich-input");
        assert_eq!(ctx.session_id, "rich-session");
        if self.0 == 3 {
            return Err(agentkit::domain::Error::Agent("direct-error".into()));
        }
        let mut out = match self.0 {
            0 => Output::text("rich-text"),
            1 => Output::json(serde_json::json!({"nested": [null, 7]})),
            2 => Output::error("rich-error"),
            _ => unreachable!(),
        };
        out.tool_calls.push(agentkit::domain::ToolCallOutput {
            name: "record".into(),
            arguments: serde_json::json!({"x": 4}),
            result: serde_json::json!({"answer": 8}),
        });
        out.metrics.steps = 2;
        out.metrics.tool_calls = 1;
        out.metrics.duration_ms = 13;
        out.metrics.tokens_used = 11;
        Ok(out)
    }
}

#[tokio::test]
async fn fr_001_direct_rich_variants_preserve_fields() {
    let ctx = Context::new("rich-input").with_session("rich-session");
    for case in 0..3 {
        let producer = RichResultAgent(case);
        let agent: &dyn Agent = &producer;
        let out = agent.run(&ctx).await.expect("rich result");
        match (case, &out.content) {
            (0, OutputContent::Text(s)) => assert_eq!(s, "rich-text"),
            (1, OutputContent::Json(v)) => {
                assert_eq!(v, &serde_json::json!({"nested": [null, 7]}));
            }
            (2, OutputContent::Error(s)) => assert_eq!(s, "rich-error"),
            _ => panic!("wrong content variant"),
        }
        assert_eq!(out.tool_calls.len(), 1);
        let record = &out.tool_calls[0];
        assert_eq!(record.name, "record");
        assert_eq!(record.arguments, serde_json::json!({"x": 4}));
        assert_eq!(record.result, serde_json::json!({"answer": 8}));
        assert_eq!(out.metrics.steps, 2);
        assert_eq!(out.metrics.tool_calls, 1);
        assert_eq!(out.metrics.duration_ms, 13);
        assert_eq!(out.metrics.tokens_used, 11);
    }
}

#[tokio::test]
async fn fr_001_direct_domain_error_remains_error() {
    let ctx = Context::new("rich-input").with_session("rich-session");
    let producer = RichResultAgent(3);
    let agent: &dyn Agent = &producer;
    assert!(matches!(agent.run(&ctx).await,
        Err(agentkit::domain::Error::Agent(message)) if message == "direct-error"));
}
```

- [ ] Run from Agentora: `cargo +1.95.0 test --offline --locked -p agentkit --test test_agent_dispatch fr_001_direct_rich_variants_preserve_fields`. Expected negative-control failure: steps actual 3 versus expected 2. Compilation/setup failure is not this evidence; stop and report it without changing dependencies.
- [ ] Correct only fixture `out.metrics.steps = 3` to `out.metrics.steps = 2` with apply_patch. No production implementation is needed: this tests an existing contract.
- [ ] Run `cargo +1.95.0 test --offline --locked -p agentkit --test test_agent_dispatch`. Expect all six tests passing (four existing, two new); if concurrent tests alter the count, report actual names/count rather than forcing six.
- [ ] Self-review field assertions against the design, run `git diff --check`, and inspect `git diff -- tests/test_agent_dispatch.rs`. Confirm no wrapper/session claims or production/lock changes. Record commands and actual results.
- [ ] If the test diff contains only this task's edits, stage exactly `tests/test_agent_dispatch.rs` and commit `test(agentkit): cover direct rich agent results`. If mixed with user changes, do not stage the entire file; route selective staging to the coordinator.

## Plan self-review

All three variants, one record's three fields, four metrics, fixed input/session,
dynamic trait call and domain Err have explicit assertions. Negative control
changes only the fixture, then restores the correct value. No production fix,
dependency resolution or semantic decision is part of this plan. Full-feature,
whole-workspace, wrapper and session acceptance remain outside its claims.

## Task 2: Gate live-model qualification separately

**Files:** No production or test changes authorized by this planning task.
**Contract:** [live-model requirements](../specs/2026-09-05-fr001-direct-rich-result-design.md).

- [ ] Before any live call, inspect the actual provider adapter and configured
      endpoint's supported discovery mechanism. Identify environment-variable names
      without printing values. Require credentials exclusively from environment;
      never place them in command arguments, code, output artifacts or Git.
- [ ] Discover available model IDs dynamically from that endpoint. Select an
      approximately 1-2B/free-capable model only when discovered metadata or verified
      endpoint configuration supports that qualification. An absent size/free-route
      guarantee is an unresolved precondition, not permission to use a paid or
      larger fallback. Do not hard-code a remembered model name.
- [ ] Verify an explicit bounded timeout in the actual adapter before running.
      Missing endpoint/credentials, discovery failure, model unavailability or remote
      timeout produces PRECONDITION_UNMET for live qualification. It does not turn
      the deterministic test into a model test and is not an FR-001 failure/pass.
- [ ] Keep live output separate from exact deterministic field assertions.
      Report only nonsecret discovered model identity, actual command shape with
      environment-variable names, timeout bound, exit classification and qualification
      limits. No live command is executable from this plan until the actual adapter
      discovery/timeout surface is verified; do not invent an endpoint path or helper.
- [ ] Exclude resume. Use no screenshots or full desktop captures. No UI is
      required; any separately authorized UI operation must stay within the focused
      foreground window/process in an isolated container or virtual-user context.
- [ ] Return the verified live adapter/precondition details to the coordinator
      before live-test implementation. This task is a finite precondition review,
      not unspecified production work and not an authorization for a paid call.

## Revision self-review

The direct code uses inspected public constructors and fields, with no invented
tool constructor or production derive. All direct assertions remain independent
constants. Live requirements are explicitly gated: no provider-specific API,
credential name/value or model identity has been guessed. Offline deterministic
commands remain executable independently; their success cannot close the live
qualification gate. Commit planning documents separately, staging only the two
named design/plan paths and never the unrelated dirty traceability/forensic files.

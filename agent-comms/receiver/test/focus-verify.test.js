// Regression tests for the pane-scoped focus verification (2026-10-18).
//
// THE BUG THIS FILE EXISTS FOR
// The waker used to decide "is the target pane focused?" by reading
// `herdr pane edges --current`. That command reflects the ATTACHED UI tab, not
// programmatic focus. A persona bound to a pane in a DIFFERENT tab or workspace therefore
// read as "never focused" forever, and every wake attempt returned 202 forever. The
// original live proof only passed because its target happened to sit in the attached tab.
//
// The fix bases every focus claim on a per-pane source (`pane get <target>`, cross-checked
// against `pane list`).
//
// DETERMINISM. These tests inject an in-memory `runner` rather than putting a fake `herdr`
// executable on PATH. The first draft did the latter, which spawned ~40 child processes per
// suite run; under load that was enough scheduling delay to make an unrelated spawn-based
// test elsewhere in the suite time out intermittently. These tests now spawn nothing, touch
// no real panes, bind no ports, and depend on no live herdr state.

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { createHerdrWaker } from "../src/herdr.js";

/**
 * Build an in-memory stand-in for the herdr CLI that models the real binary's asymmetry:
 * `pane get` and `pane list` are per-pane and authoritative, while `pane edges --current`
 * reports the ATTACHED tab regardless of where programmatic focus actually is.
 *
 * @param {Record<string, {workspaceId: string, tabId: string, label?: string, focused?: boolean}>} panes
 * @param {{attached?: string, focusedPaneId?: string, overridePaneGet?: Record<string, boolean>, omitFocusFlag?: boolean}} options
 */
function fakeRunner(panes, { attached, focusedPaneId, overridePaneGet = {}, omitFocusFlag = false }) {
  /** @type {string[][]} */
  const calls = [];

  const tabPanes = (tabId) =>
    Object.entries(panes)
      .filter(([, p]) => p.tabId === tabId)
      .map(([pane_id]) => ({
        pane_id,
        focused: pane_id === focusedPaneId,
        rect: { x: 0, y: 0, width: 80, height: 24 },
      }));

  /** @type {(args: string[]) => Promise<any>} */
  const runner = async (args) => {
    calls.push([...args]);

    // pane get <ID> -- PER-PANE, authoritative.
    if (args[0] === "pane" && args[1] === "get") {
      const id = args[2];
      const p = panes[id];
      if (!p) return { result: { pane: { pane_id: id } } };
      const focused = id in overridePaneGet ? overridePaneGet[id] : p.focused === true;
      const pane = {
        pane_id: id,
        workspace_id: p.workspaceId,
        tab_id: p.tabId,
        label: p.label,
      };
      // `omitFocusFlag` models a herdr that reports the pane but no focus verdict at all,
      // which is different from reporting `focused: false`.
      if (!omitFocusFlag) pane.focused = focused;
      return { result: { pane } };
    }

    // pane list -- MACHINE-WIDE, per-pane flags, NOT tab-scoped.
    if (args[0] === "pane" && args[1] === "list") {
      return {
        result: {
          panes: Object.entries(panes).map(([pane_id, p]) => ({
            pane_id,
            workspace_id: p.workspaceId,
            tab_id: p.tabId,
            label: p.label,
            focused: p.focused === true,
          })),
        },
      };
    }

    // pane edges --current -- ATTACHED-TAB-SCOPED. Deliberately NOT a focus claim.
    if (args[0] === "pane" && args[1] === "edges") {
      if (args.includes("--current")) {
        return {
          result: {
            edges: {
              pane_id: focusedPaneId,
              layout: { focused_pane_id: focusedPaneId, panes: tabPanes(attached) },
            },
          },
        };
      }
      const id = args[args.indexOf("--pane") + 1];
      const p = panes[id];
      return {
        result: {
          edges: {
            pane_id: id,
            layout: { focused_pane_id: focusedPaneId, panes: tabPanes(p ? p.tabId : attached) },
          },
        },
      };
    }

    // workspace focus / tab focus -- accepted, and deliberately NOT treated as evidence.
    if ((args[0] === "workspace" || args[0] === "tab") && args[1] === "focus") {
      return { result: { focused: true } };
    }

    return { result: {} };
  };

  return { runner, calls };
}

/**
 * @param {any} runner
 * @param {{label?: string, agent?: string}} [persona]
 */
function wakerFor(runner, persona = { label: "TARGET" }) {
  return createHerdrWaker({ personaMap: { jcode: persona }, runner });
}

describe("focus verification is pane-scoped, not attached-tab-scoped", () => {
  test("a target in a NON-attached tab is a real wake even though edges --current disagrees", async () => {
    // The exact shape that shipped broken: the target lives in wD:t1, the CLI is attached to
    // w7:t1, and `edges --current` reports w7:p1Q. Both per-pane sources say the target is
    // focused, so the wake is REAL and must be reported as such.
    const panes = {
      "w7:p1Q": { workspaceId: "w7", tabId: "w7:t1", label: "Mux" },
      "wD:p2": { workspaceId: "wD", tabId: "wD:t1", label: "TARGET", focused: true },
    };
    const { runner, calls } = fakeRunner(panes, {
      attached: "w7:t1",
      focusedPaneId: "w7:p1Q",
    });

    const result = await wakerFor(runner)("jcode", /** @type {any} */ ({}));

    assert.equal(result.woke, true, `expected a real wake, got: ${result.detail}`);
    assert.match(result.detail, /wD:p2/);

    // The regression itself: the claim must rest on a per-pane read of the TARGET.
    const invoked = calls.map((c) => c.join(" "));
    assert.ok(
      invoked.includes("pane get wD:p2"),
      `must read the target pane's own focus state; calls:\n${invoked.join("\n")}`,
    );
    assert.ok(
      invoked.includes("pane list"),
      `must cross-check the machine-wide per-pane source; calls:\n${invoked.join("\n")}`,
    );
  });

  test("a target in the same tab, focused per-pane, wakes", async () => {
    const panes = {
      "wA:p8": { workspaceId: "wA", tabId: "wA:t1", label: "Browser" },
      "wA:pR": { workspaceId: "wA", tabId: "wA:t1", label: "TARGET", focused: true },
    };
    const { runner } = fakeRunner(panes, { attached: "wA:t1", focusedPaneId: "wA:pR" });

    const result = await wakerFor(runner)("jcode", /** @type {any} */ ({}));
    assert.equal(result.woke, true, result.detail);
  });

  test("MISMATCH is a failure: pane get says focused, pane list names a different pane", async () => {
    // The nastiest failure mode. `pane get <target>` reports focused=true (a stale read)
    // while `pane list` names some OTHER pane as the machine-wide focus. Taking either at
    // face value would forge a wake.
    const panes = {
      "w7:p1Q": { workspaceId: "w7", tabId: "w7:t1", label: "OTHER", focused: true },
      "wD:p2": { workspaceId: "wD", tabId: "wD:t1", label: "TARGET" },
    };
    const { runner } = fakeRunner(panes, {
      attached: "w7:t1",
      focusedPaneId: "w7:p1Q",
      overridePaneGet: { "wD:p2": true }, // pane get lies; pane list disagrees
    });

    const result = await wakerFor(runner)("jcode", /** @type {any} */ ({}));

    assert.equal(result.woke, false, `stale per-pane read must not forge a wake: ${result.detail}`);
    assert.match(result.detail, /pane list reports/);
  });

  test("AMBIGUITY is a failure: two panes report focused, so neither can be claimed", async () => {
    const panes = {
      "w7:p1Q": { workspaceId: "w7", tabId: "w7:t1", label: "OTHER", focused: true },
      "wD:p2": { workspaceId: "wD", tabId: "wD:t1", label: "TARGET", focused: true },
    };
    const { runner } = fakeRunner(panes, { attached: "w7:t1", focusedPaneId: "w7:p1Q" });

    const result = await wakerFor(runner)("jcode", /** @type {any} */ ({}));

    assert.equal(result.woke, false, `ambiguous focus must not claim a wake: ${result.detail}`);
    assert.match(result.detail, /no single focused pane/);
  });

  test("a target that is NOT focused never claims a wake", async () => {
    // Nothing anywhere is focused except the attached tab's own pane, so the target is
    // unfocused and the geometry walk cannot reach it. The honest failure must be returned.
    const panes = {
      "w7:p1Q": { workspaceId: "w7", tabId: "w7:t1", label: "OTHER", focused: true },
      "wD:p2": { workspaceId: "wD", tabId: "wD:t1", label: "TARGET" },
    };
    const { runner } = fakeRunner(panes, { attached: "w7:t1", focusedPaneId: "w7:p1Q" });

    const result = await wakerFor(runner)("jcode", /** @type {any} */ ({}));

    assert.equal(result.woke, false, `must not claim a wake: ${result.detail}`);
    assert.match(result.detail, /not present in focused layout|no navigation path|no focus state/);
  });

  test("a missing focus flag is a failure, not an optimistic success", async () => {
    // herdr returns the pane but omits `focused`. We cannot confirm, so we must not claim.
    const panes = { "w7:p1Q": { workspaceId: "w7", tabId: "w7:t1", label: "TARGET" } };
    const { runner } = fakeRunner(panes, {
      attached: "w7:t1",
      focusedPaneId: "w7:p1Q",
      omitFocusFlag: true,
    });

    const result = await wakerFor(runner)("jcode", /** @type {any} */ ({}));

    assert.equal(result.woke, false);
    assert.match(result.detail, /no focus state/);
  });

  test("no pane bound to the persona never claims a wake", async () => {
    const panes = { "w7:p1Q": { workspaceId: "w7", tabId: "w7:t1", label: "OTHER", focused: true } };
    const { runner } = fakeRunner(panes, { attached: "w7:t1", focusedPaneId: "w7:p1Q" });

    const result = await wakerFor(runner, { label: "NO-SUCH-LABEL" })("jcode", /** @type {any} */ ({}));
    assert.equal(result.woke, false);
    assert.match(result.detail, /no herdr pane matched/);
  });

  test("the walk succeeds only when the target's own pane reports focused", async () => {
    // Multi-pane tab reached by an actual geometry walk. `pane focus` reports landing on the
    // target, and `pane get` independently confirms it -- both gates must agree.
    const panes = {
      "wA:p0": { workspaceId: "wA", tabId: "wA:t1", label: "SEED", focused: true },
      "wA:p1": { workspaceId: "wA", tabId: "wA:t1", label: "LEFT" },
      "wA:p2": { workspaceId: "wA", tabId: "wA:t1", label: "TARGET" },
    };
    const { runner, calls } = fakeRunner(panes, {
      attached: "wA:t1",
      // Seed pane is p0, NOT the target, so the walk is genuinely required.
      focusedPaneId: "wA:p0",
    });

    let landed = false;

    // Make the neighbor probe resolve so a step can actually be taken.
    const wrapped = async (args) => {
      if (args[0] === "pane" && args[1] === "neighbor") {
        calls.push([...args]);
        return {
          result: {
            neighbor: {
              neighbor_pane_id: "wA:p2",
              layout: { panes: [{ pane_id: "wA:p2", rect: { x: 80, y: 0, width: 80, height: 24 } }] },
            },
          },
        };
      }
      if (args[0] === "pane" && args[1] === "focus") {
        calls.push([...args]);
        // Focus transfers to the target the moment the step lands.
        landed = true;
        return { result: { focus: { changed: true, focused_pane_id: "wA:p2" } } };
      }
      if (args[0] === "pane" && args[1] === "list") {
        // Before the walk, p0 holds focus. After it lands, focus has moved to the target.
        // Labels must survive: the waker selects the target from this very listing.
        return {
          result: {
            panes: landed
              ? [
                  { pane_id: "wA:p0", label: "SEED", focused: false },
                  { pane_id: "wA:p2", label: "TARGET", focused: true },
                ]
              : [
                  { pane_id: "wA:p0", label: "SEED", focused: true },
                  { pane_id: "wA:p2", label: "TARGET", focused: false },
                ],
          },
        };
      }
      if (args[0] === "pane" && args[1] === "get") {
        // Before the walk nothing beyond the seed holds focus; after the walk lands, the
        // target genuinely holds focus. Other panes are never focused.
        calls.push([...args]);
        const focused = landed && args[2] === "wA:p2";
        return {
          result: {
            pane: {
              pane_id: args[2],
              workspace_id: "wA",
              tab_id: "wA:t1",
              label: "TARGET",
              focused,
            },
          },
        };
      }
      return runner(args);
    };

    const result = await wakerFor(wrapped)("jcode", /** @type {any} */ ({}));

    assert.equal(result.woke, true, `walk to the target should succeed: ${result.detail}`);
    const invoked = calls.map((c) => c.join(" "));
    assert.ok(
      invoked.some((c) => c.startsWith("pane get wA:p2")),
      `the walk must confirm via a per-pane read; calls:\n${invoked.join("\n")}`,
    );
  });

  test("the walk seeds from the focused pane, not the attached tab", async () => {
    // SECOND BUG, found by live cross-tab testing 2026-10-18. The walk used to seed `current`
    // from `pane edges --current`, which is the ATTACHED tab. When the target lives in a
    // different tab, that seed pointed the geometry at the wrong tab's layout, so the target
    // was reported "not present in focused layout" even though it WAS reachable.
    //
    // Here the attached tab is w7:t1 (whose panes know nothing of wA), while the genuinely
    // focused pane is wA:p1 in the target's own tab. A pane-scoped seed must walk successfully.
    const panes = {
      "w7:p1Q": { workspaceId: "w7", tabId: "w7:t1", label: "MUX" },
      "wA:p1": { workspaceId: "wA", tabId: "wA:t1", label: "LEFT", focused: true },
      "wA:p2": { workspaceId: "wA", tabId: "wA:t1", label: "TARGET" },
    };
    const { runner, calls } = fakeRunner(panes, {
      attached: "w7:t1", // the ATTACHED tab, deliberately NOT the target's tab
      focusedPaneId: "wA:p1",
      // No overridePaneGet here: before the walk the target is genuinely unfocused, so the
      // step-3 gate reads `focused: false` and proceeds to the walk.
    });

    let landed = false;
    const wrapped = async (args) => {
      if (args[0] === "pane" && args[1] === "neighbor") {
        calls.push([...args]);
        return {
          result: {
            neighbor: {
              neighbor_pane_id: "wA:p2",
              layout: { panes: [{ pane_id: "wA:p2", rect: { x: 80, y: 0, width: 80, height: 24 } }] },
            },
          },
        };
      }
      if (args[0] === "pane" && args[1] === "focus") {
        calls.push([...args]);
        landed = true;
        return { result: { focus: { changed: true, focused_pane_id: "wA:p2" } } };
      }
      if (args[0] === "pane" && args[1] === "list") {
        // Once the walk lands, focus has transferred: the machine-wide focused pane is now
        // the target. Labels must survive because the waker selects from this listing.
        return {
          result: {
            panes: landed
              ? [
                  { pane_id: "wA:p1", label: "LEFT", focused: false },
                  { pane_id: "wA:p2", label: "TARGET", focused: true },
                ]
              : [
                  { pane_id: "w7:p1Q", label: "MUX", focused: false },
                  { pane_id: "wA:p1", label: "LEFT", focused: true },
                  { pane_id: "wA:p2", label: "TARGET", focused: false },
                ],
          },
        };
      }
      if (args[0] === "pane" && args[1] === "get") {
        // Before the walk nothing beyond the seed holds focus; after the walk lands, the
        // target genuinely holds focus. Other panes are never focused.
        calls.push([...args]);
        const focused = landed && args[2] === "wA:p2";
        return {
          result: {
            pane: {
              pane_id: args[2],
              workspace_id: "wA",
              tab_id: "wA:t1",
              label: "TARGET",
              focused,
            },
          },
        };
      }
      return runner(args);
    };

    const result = await wakerFor(wrapped)("jcode", /** @type {any} */ ({}));

    assert.equal(
      result.woke,
      true,
      `the walk must follow the genuinely focused pane into the target's tab: ${result.detail}`,
    );
    // The walk must not have gone looking in the attached tab.
    const invoked = calls.map((c) => c.join(" "));
    assert.equal(
      invoked.includes("pane edges --pane w7:p1Q"),
      false,
      `the walk must not be seeded from the attached tab's pane; calls:\n${invoked.join("\n")}`,
    );
  });

  test("the walk refuses when pane focus claims success but pane get disagrees", async () => {
    // The second gate: `pane focus` echoes the request back. If the independent per-pane
    // read does not confirm, the walk must not claim the wake.
    const panes = {
      "wA:p1": { workspaceId: "wA", tabId: "wA:t1", label: "LEFT", focused: true },
      "wA:p2": { workspaceId: "wA", tabId: "wA:t1", label: "TARGET" },
    };
    const { runner, calls } = fakeRunner(panes, {
      attached: "wA:t1",
      focusedPaneId: "wA:p1",
      overridePaneGet: { "wA:p2": false }, // pane focus will lie, pane get will not
    });

    const wrapped = async (args) => {
      if (args[0] === "pane" && args[1] === "neighbor") {
        calls.push([...args]);
        return {
          result: {
            neighbor: {
              neighbor_pane_id: "wA:p2",
              layout: { panes: [{ pane_id: "wA:p2", rect: { x: 80, y: 0, width: 80, height: 24 } }] },
            },
          },
        };
      }
      if (args[0] === "pane" && args[1] === "focus") {
        calls.push([...args]);
        // `pane focus` LIES here: it claims to have landed on the target. The independent
        // `pane get` read (overridePaneGet: false above) must veto it.
        return { result: { focus: { changed: true, focused_pane_id: "wA:p2" } } };
      }
      return runner(args);
    };

    const result = await wakerFor(wrapped)("jcode", /** @type {any} */ ({}));

    assert.equal(result.woke, false, `unconfirmed walk must not claim a wake: ${result.detail}`);
    assert.match(result.detail, /pane get reports/);
  });
});

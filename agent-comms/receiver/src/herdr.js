// The real wake. Verified against the live herdr CLI on 2026-10-17:
//
//   herdr pane focus --direction <left|right|up|down> [--pane <ID>]
//   herdr tab focus <TAB_ID>
//   herdr workspace focus <WORKSPACE_ID>
//   herdr pane list      -> {"result":{"panes":[{pane_id, tab_id, workspace_id, focused, ...}]}}
//   herdr pane edges --pane <ID> -> {"result":{"edges":{"left,right,up,down,layout:{panes:[{pane_id,rect,focused}]}}}}
//   herdr pane neighbor --pane <ID> --direction <D> -> {"result":{"neighbor":{"neighbor_pane_id":...}}}
//
// There is NO absolute "focus pane <ID>" verb, so reaching a pane is a path walk:
// focus its workspace, focus its tab, then step to it from the focused pane.
//
// FOCUS EVIDENCE (corrected 2026-10-18). Which source may back a "the target is focused"
// claim:
//   herdr pane get <ID>    AUTHORITATIVE for that pane. Reads that pane's own `focused` flag.
//   herdr pane list        AUTHORITATIVE machine-wide. Enumerates EVERY pane in EVERY
//                          workspace/tab with a per-pane `focused` flag; exactly one is true.
//   herdr pane edges --current   NOT authoritative for a focus CLAIM. It reports the ATTACHED
//                          UI tab, not programmatic focus. Live proof 2026-10-18: after
//                          `workspace focus wD` + `tab focus wD:t1`, both per-pane sources
//                          reported wD:p2 focused=true while `--current` still returned the
//                          attached tab's w7:p1Q.
//   herdr pane current     NOT authoritative; reports a different pane than the focused one.
//
// Consequence of the old behaviour: a persona bound to a pane in a different tab or
// workspace was PERMANENTLY unwakeable -- every attempt returned 202 forever, because the
// walk's layout (scoped to the attached tab) never contained the target.
//
// `--current` survives only as a FALLBACK geometry seed, used when the per-pane sources
// cannot name a single focused pane. It is never a focus claim. Every "focused" claim is
// gated on `pane get <target>`, cross-checked against `pane list`. If either disagrees, or
// reports nothing, the wake fails honestly.

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);

const MAX_DEPTH = 48;
const STEP_TIMEOUT_MS = 10_000;

/** @typedef {"left"|"right"|"up"|"down"} Direction */

/**
 * A waker either wakes the pane (return true / target id) or reports honestly why not.
 * @typedef {(agent: string, receipt: import("./receipt.js").Receipt) => Promise<{woke: boolean, detail: string}>} Waker
 */

export class HerdrNotReachable extends Error {}

/**
 * Runs the herdr CLI and resolves its parsed JSON envelope.
 *
 * Injectable so tests can exercise the verification logic without spawning a process per
 * call. Spawning ~40 child processes per test run is slow and, on a loaded machine, adds
 * enough scheduling delay to destabilise OTHER suites in the same run.
 *
 * @param {string[]} args
 * @returns {Promise<any>}
 */
export const runHerdr = async (args) => {
  let stdout;
  try {
    ({ stdout } = await exec("herdr", args, { timeout: STEP_TIMEOUT_MS, maxBuffer: 8 * 1024 * 1024 }));
  } catch (error) {
    throw new HerdrNotReachable(`herdr ${args.join(" ")} failed: ${/** @type {Error} */ (error).message}`);
  }
  try {
    return JSON.parse(stdout);
  } catch {
    throw new HerdrNotReachable(`herdr ${args.join(" ")} returned non-JSON output`);
  }
};

/** @param {any} doc @returns {any} */
function result(doc) {
  if (doc && typeof doc === "object" && doc.result) return doc.result;
  throw new HerdrNotReachable("herdr response had no result");
}

/**
 * Find the pane bound to a persona, preferring an exact `label` match and otherwise
 * falling back to `agent`. Deterministic tie-break on pane_id so repeated wakes for the
 * same persona always target the same pane.
 *
 * @param {any} listDoc
 * @param {{label?: string, agent?: string}} persona
 * @returns {any}
 */
function selectPane(listDoc, persona) {
  const panes = result(listDoc).panes ?? [];
  const byLabel = persona.label ? panes.filter((p) => p.label === persona.label) : [];
  const pool = byLabel.length > 0 ? byLabel : panes.filter((p) => persona.agent && p.agent === persona.agent);
  if (pool.length === 0) return undefined;
  return [...pool].sort((a, b) => String(a.pane_id).localeCompare(String(b.pane_id)))[0];
}

/**
 * Read a pane's OWN `focused` boolean. This is the ONLY sound focus verdict for a specific
 * pane: `herdr pane get <ID>` looks that pane up directly, so it cannot be scoped to some
 * other tab the way `pane edges --current` is.
 *
 * @param {string} paneId
 * @returns {Promise<boolean | undefined>} undefined when herdr did not report the flag.
 */
async function paneIsFocused(paneId, runner) {
  const pane = result(await runner(["pane", "get", paneId])).pane;
  if (!pane || typeof pane.focused !== "boolean") return undefined;
  return pane.focused;
}

/**
 * The id of the single focused pane, read from `herdr pane list`. `pane list` enumerates
 * every pane across every workspace and tab with a per-pane `focused` flag, so exactly one
 * entry is focused machine-wide. Returns undefined when that is not unambiguous (zero or
 * more than one), because a focus claim we cannot pin down is not a focus claim.
 *
 * @returns {Promise<string | undefined>}
 */
async function focusedPaneIdFromList(runner) {
  const panes = result(await runner(["pane", "list"])).panes ?? [];
  const focused = panes.filter((/** @type {any} */ p) => p?.focused === true);
  if (focused.length !== 1) return undefined;
  return focused[0].pane_id;
}

/**
 * One step toward `target`, from `from`. Returns undefined when there is no such neighbor.
 *
 * `edgesResult` is the unwrapped `result()` of `herdr pane edges --pane <from>`, which is
 * `{edges:{down,layout,left,pane_id,right,up}, type}`. Verified empirically 2026-10-17.
 *
 * @param {any} edgesResult  unwrapped edges RESULT (one level below the top-level envelope)
 * @param {string} from
 * @param {any} target  layout entry `{pane_id, rect}` for the destination
 * @param {(args: string[]) => Promise<any>} runner
 * @returns {Promise<string | undefined>}
 */
async function stepToward(edgesResult, from, target, runner) {
  const edges = edgesResult.edges;
  const t = target.rect;
  const f = edges.layout.panes.find((p) => p.pane_id === from)?.rect;
  if (!f) return undefined;

  // Prefer the axis with the larger center distance so we do not crawl along the long edge.
  const horizontal = Math.abs(t.x + t.width / 2 - (f.x + f.width / 2));
  const vertical = Math.abs(t.y + t.height / 2 - (f.y + f.height / 2));
  const order = /** @type {Direction[]} */ (
    horizontal >= vertical ? ["left", "right", "up", "down"] : ["up", "down", "left", "right"]
  );

  // Ask herdr which pane actually lies in each direction. The `edges.<dir>` booleans are
  // NOT trustworthy (observed 2026-10-17: edges.right was false while `pane neighbor
  // --direction right` correctly returned the pane to the right), so every direction is
  // probed and an empty probe simply means "no pane that way".
  /** @type {Array<{direction: Direction, id: string, rect: any}>} */
  const reachable = [];
  for (const direction of order) {
    const neighborDoc = await runner(["pane", "neighbor", "--pane", from, "--direction", direction]);
    const neighbor = result(neighborDoc).neighbor;
    if (!neighbor || !neighbor.neighbor_pane_id) continue;
    const rect = neighbor.layout?.panes?.find((p) => p.pane_id === neighbor.neighbor_pane_id)?.rect;
    reachable.push({ direction, id: neighbor.neighbor_pane_id, rect });
    if (neighbor.neighbor_pane_id === target.pane_id) return direction;
  }

  // Take the step that most reduces the center distance. This converges in one step for an
  // immediate neighbor and never walks away from the target.
  const cx = (r) => r.x + r.width / 2;
  const cy = (r) => r.y + r.height / 2;
  let best;
  let bestScore = Infinity;
  for (const option of reachable) {
    if (!option.rect) continue;
    const score =
      Math.abs(cx(option.rect) - cx(t)) + Math.abs(cy(option.rect) - cy(t));
    if (score < bestScore) {
      bestScore = score;
      best = option;
    }
  }
  // Nothing moves us closer, so there is genuinely no path along this direction set.
  if (!best) return undefined;
  return best.direction;
}

/**
 * Build the waker. `personaMap` maps a PhenoBot persona name to a herdr pane binding.
 * A persona with no entry can never be woken, and says so instead of faking it.
 *
 * `runner` defaults to the real `herdr` CLI. Tests inject an in-memory fake so they exercise
 * the verification logic deterministically without spawning a process per herdr call.
 *
 * @param {{personaMap: Record<string, {label?: string, agent?: string}>, runner?: (args: string[]) => Promise<any>}} options
 * @returns {Waker}
 */
export function createHerdrWaker({ personaMap, runner = runHerdr }) {
  /**
   * @param {string} agent
   * @param {import("./receipt.js").Receipt} receipt
   */
  return async function wakeViaHerdr(agent, receipt) {
    const binding = personaMap[agent];
    if (!binding) {
      return { woke: false, detail: `no herdr pane bound to persona ${agent}` };
    }

    const listDoc = await runner(["pane", "list"]);
    const target = selectPane(listDoc, binding);
    if (!target) {
      return { woke: false, detail: `no herdr pane matched persona ${agent}` };
    }

    // 1. Focus the owning workspace so the tab/pane walk operates on the right screen.
    //    NOTE: herdr's `workspace focus` is not idempotent-stable (observed 2026-10-17:
    //    three consecutive calls to the same id landed on different workspaces), so it is
    //    treated as a nudge, never as evidence. Every focus claim below is re-read from a
    //    per-pane source.
    if (target.workspace_id) {
      await runner(["workspace", "focus", target.workspace_id]);
    }
    // 2. Focus the owning tab.
    if (target.tab_id) {
      await runner(["tab", "focus", target.tab_id]);
    }

    // 3. Ask a PANE-SCOPED source whether the TARGET pane is focused. `pane get <target>`
    //    reads that pane's own `focused` flag, so it answers the question directly and is
    //    not scoped to the attached UI tab.
    //
    //    This used to read `pane edges --current`, which reflects the ATTACHED tab rather
    //    than programmatic focus. A persona bound to a pane in another tab or workspace was
    //    therefore permanently unwakeable (every attempt fell through to a walk whose
    //    layout never contained the target). Verified 2026-10-18: after focusing workspace
    //    wD and tab wD:t1, `pane list` and `pane get wD:p2` both report focused=true while
    //    `edges --current` still reported the attached tab's pane w7:p1Q.
    const startFocus = await paneIsFocused(target.pane_id, runner);
    if (startFocus === undefined) {
      return { woke: false, detail: `herdr reported no focus state for pane ${target.pane_id}` };
    }
    if (startFocus) {
      // Independent confirmation: the machine-wide focused pane must also be the target.
      // `pane get` alone could be stale; the cross-check makes a false success require two
      // per-pane sources to agree on the wrong answer at once.
      const focusedId = await focusedPaneIdFromList(runner);
      if (focusedId !== target.pane_id) {
        return {
          woke: false,
          detail:
            `pane get reports ${target.pane_id} focused but pane list reports ` +
            `${focusedId ?? "no single focused pane"}`,
        };
      }
      return { woke: true, detail: `pane ${target.pane_id} already focused` };
    }

    // 4. Seed the walk from the MACHINE-WIDE focused pane, not from `pane edges --current`.
    //    `--current` is scoped to the attached UI tab, so seeding the walk from it pointed
    //    the geometry at the wrong tab: the target was reported as "not present in focused
    //    layout" even when the walk could have reached it. `focusedPaneIdFromList` is
    //    pane-scoped and tab-agnostic, so the walk now always operates on the tab that
    //    actually holds focus.
    //
    //    `--current` remains only as a fallback when the per-pane sources cannot name a
    //    single focused pane. That is a best-effort geometry seed, never a focus claim.
    let current = await focusedPaneIdFromList(runner);
    if (!current) {
      const currentDoc = await runner(["pane", "edges", "--current"]);
      current = result(currentDoc).edges?.layout?.focused_pane_id;
    }
    if (!current) {
      return { woke: false, detail: `could not determine the focused pane to walk from` };
    }
    if (current === target.pane_id) {
      // The seed already landed on the target; confirm per-pane before claiming.
      const confirmed = await paneIsFocused(target.pane_id, runner);
      if (confirmed === true) {
        return { woke: true, detail: `pane ${target.pane_id} already focused` };
      }
      return {
        woke: false,
        detail: `pane ${target.pane_id} reported as the focused pane but pane get does not confirm`,
      };
    }

    // 5. Walk to it. `pane focus` returns {focus:{changed,focused_pane_id,layout}}, so each
    //    step's outcome comes from herdr itself rather than a second, racy query.
    for (let depth = 0; depth < MAX_DEPTH; depth++) {
      // `edgesResult` is {edges:{...},type}; the geometry lives under .edges.
      const edgesResult = result(await runner(["pane", "edges", "--pane", current]));
      const layout = edgesResult.edges.layout;
      const targetRect = layout.panes.find((p) => p.pane_id === target.pane_id);
      if (!targetRect) {
        // Target is not in this layout (closed or moved); report honestly.
        return { woke: false, detail: `pane ${target.pane_id} not present in focused layout` };
      }

      const direction = await stepToward(edgesResult, current, targetRect, runner);
      if (!direction) {
        return { woke: false, detail: `no navigation path from ${current} to ${target.pane_id}` };
      }

      const focusDoc = await runner(["pane", "focus", "--pane", current, "--direction", direction]);
      const focus = result(focusDoc).focus;
      if (!focus || !focus.focused_pane_id) {
        return { woke: false, detail: `step ${direction} from ${current} focused nothing` };
      }
      if (focus.focused_pane_id === target.pane_id) {
        // Second gate: the step's own return says it landed on the target, but that is
        // herdr echoing the request. Confirm with an independent per-pane read before
        // claiming the wake, so a mis-scoped or stale layout cannot forge a success.
        const confirmed = await paneIsFocused(target.pane_id, runner);
        if (confirmed !== true) {
          return {
            woke: false,
            detail:
              `pane focus reported ${target.pane_id} but pane get reports ` +
              `${confirmed === undefined ? "no focus state" : "not focused"}`,
          };
        }
        return { woke: true, detail: `focused ${target.pane_id} in ${depth + 1} step(s)` };
      }
      // Not there yet: keep walking toward the target.
      current = focus.focused_pane_id;
    }
    return { woke: false, detail: `exceeded max depth ${MAX_DEPTH} without focusing ${target.pane_id}` };
  };
}

/**
 * A waker that never wakes anything. Used in `--dry-run` so the transport can be proven
 * without moving the operator's panes.
 * @type {Waker}
 */
export const noopWaker = async (agent) => ({
  woke: false,
  detail: `dry-run: no wake performed for ${agent}`,
});

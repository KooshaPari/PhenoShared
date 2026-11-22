/**
 * Who is the parent of a terminal we are about to spawn?
 *
 * `terminal.run` accepts both `caller` (who asked) and `parent` (who owns the
 * news, receives notifications, and dies with the child). They are not the same
 * field, and hc only derives `parent` from "the terminal it was started from",
 * which through the JSON-RPC API means the core's terminal. Passing `caller`
 * alone therefore attaches the child to the wrong parent: it reported
 * `parent: "t3c"` while the caller was another terminal entirely.
 *
 * This module resolves both explicitly: `HC_TERMINAL_ID` names the caller, and
 * the same address becomes the parent unless the operator names one with
 * `--parent` or removes it with `--no-parent`.
 *
 * Nothing here opens a socket.
 */
import type { MethodParams } from "./schema.ts";

/** How the parent address was chosen. */
export type ParentSource = "explicit" | "env" | "none";

export interface SpawnParentInput {
  /** Environment to read `HC_TERMINAL_ID` from. Defaults to `process.env`. */
  env?: Record<string, string | undefined>;
  /** `--parent <addr>`; empty or whitespace is treated as absent. */
  parent?: string | null;
  /** `--no-parent`: never attach, even when this process has an address. */
  noParent?: boolean;
}

export interface SpawnParent {
  /** `HC_TERMINAL_ID` when set: who is asking hc to spawn. */
  caller: string | null;
  /** The parent to send, or null when the child is deliberately parentless. */
  parent: string | null;
  /** Whether `no_parent: true` must be sent. */
  noParent: boolean;
  source: ParentSource;
  warnings: string[];
}

function address(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * Resolve the parent/caller identity for one spawn.
 *
 * Precedence: `--no-parent`, then `--parent`, then `HC_TERMINAL_ID`. A process
 * outside any hc terminal yields `parent: null` and `source: "none"` rather
 * than guessing, which keeps API callers from silently adopting the core.
 */
export function parentForSpawn(input: SpawnParentInput = {}): SpawnParent {
  const env = input.env ?? process.env;
  const caller = address(env.HC_TERMINAL_ID);
  const explicit = address(input.parent);
  const warnings: string[] = [];

  if (input.noParent === true) {
    if (explicit !== null) {
      warnings.push(`--no-parent wins over --parent ${explicit}; the child gets no parent`);
    }
    return { caller, parent: null, noParent: true, source: "none", warnings };
  }

  if (explicit !== null) {
    return { caller, parent: explicit, noParent: false, source: "explicit", warnings };
  }

  if (caller !== null) {
    return { caller, parent: caller, noParent: false, source: "env", warnings };
  }

  return { caller: null, parent: null, noParent: false, source: "none", warnings };
}

/**
 * The three `terminal.run` fields to spread into the request. Keys are omitted
 * when they carry no information, so an unresolved spawn sends exactly what the
 * caller supplied.
 */
export function spawnParentParams(
  input: SpawnParentInput = {},
): Pick<MethodParams["terminal.run"], "caller" | "parent" | "no_parent"> {
  const resolved = parentForSpawn(input);
  const params: Pick<MethodParams["terminal.run"], "caller" | "parent" | "no_parent"> = {};
  if (resolved.caller !== null) params.caller = resolved.caller;
  if (resolved.noParent) {
    params.no_parent = true;
    return params;
  }
  if (resolved.parent !== null) params.parent = resolved.parent;
  return params;
}

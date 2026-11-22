/**
 * OpenCode lifecycle adapter: append one agent-state ledger record per event.
 *
 * OpenCode has no shell hook. Its extension point is an in-process plugin. This
 * build (1.18.x) discovers plugins from the `plugin/` directory under the
 * config root as plain `.ts`/`.js` files and calls the module's default export
 * as `async ({ directory }) => ({ event, ... })`. It does not use the v2
 * `@opencode/plugin` `Plugin.define` contract, so this file deliberately has no
 * external imports: an unresolvable import makes the whole plugin fail
 * silently, which is worse than a slightly older API shape.
 *
 * Records use the same JSONL shape as hooks/state/agent-state.ps1 (see
 * hooks/README.md):
 *
 *   ts, event, harness, session_id, session_id_source, hc_terminal_id,
 *   hc_scope, hc_socket, cwd, model, status, source, duration_ms,
 *   output_bytes, tool, tokens{input,output,cache_read,cache_write,prompt},
 *   resume
 *
 * Only the ledger is written. The per-session snapshot under
 * `<state>/current/` stays Jcode-owned so two writers never race on it.
 *
 * Install: copy to %APPDATA%\opencode\plugin\harness-ledger.ts
 *
 * Invariants: never throws into the server, never blocks a turn, never starts
 * or signals hc, writes nothing to stdout.
 */

type Json = Record<string, any>

/** First defined value at any candidate dotted path. */
function pull(source: unknown, ...paths: string[]): any {
  for (const path of paths) {
    let cursor: any = source
    let ok = true
    for (const key of path.split(".")) {
      if (cursor === null || cursor === undefined) {
        ok = false
        break
      }
      cursor = cursor[key]
    }
    if (ok && cursor !== undefined && cursor !== null && cursor !== "") return cursor
  }
  return null
}

/** OpenCode event type -> canonical ledger event, or null to ignore. */
function mapEvent(type: string): string | null {
  switch (type) {
    case "session.created":
      return "session_start"
    case "session.idle":
    case "session.completed":
      return "turn_end"
    case "session.deleted":
      return "session_end"
    case "permission.asked":
      return "blocked"
    case "tool.execute.before":
      return "pre_tool"
    case "tool.execute.after":
      return "post_tool"
    case "chat.message":
      return "turn_start"
    default:
      return null
  }
}

function eventStatus(type: string, payload: Json): string | null {
  if (type === "session.idle" || type === "session.completed") {
    return pull(payload, "properties.error", "error") ? "error" : "ok"
  }
  if (type === "permission.asked") return "blocked"
  if (type === "session.deleted") return "closed"
  return null
}

function stateRoot(): string {
  const override = process.env.JCODE_STATE_DIR
  if (override && String(override).trim()) return String(override)
  const home = process.env.USERPROFILE || process.env.HOME || "."
  return join(home, ".jcode", "state")
}

function join(...parts: string[]): string {
  return parts
    .filter((part) => part !== "" && part !== undefined && part !== null)
    .map((part, index) => (index === 0 ? part.replace(/[\\/]+$/, "") : part.replace(/^[\\/]+|[\\/]+$/g, "")))
    .join("\\")
}

function appendTo(file: string, line: string): void {
  try {
    const fs = require("node:fs") as typeof import("node:fs")
    fs.mkdirSync(stateRoot(), { recursive: true })
    fs.appendFileSync(file, line + "\n", { encoding: "utf8" })
  } catch {
    // Observers must never disturb the harness.
  }
}

function build(type: string, payload: Json, directory: string | null, version: string | null): Json | null {
  const event = mapEvent(type)
  if (!event) return null

  const sessionId = pull(
    payload,
    "properties.sessionID",
    "properties.info.id",
    "properties.session.id",
    "properties.id",
    "sessionID",
  )
  const toolName = pull(payload, "properties.tool", "properties.toolName", "properties.call.tool", "tool")
  const toolCallId = pull(payload, "properties.callID", "properties.call.id", "callID")

  return {
    ts: new Date().toISOString(),
    event,
    harness: "opencode",
    session_id: sessionId ?? null,
    session_id_source: sessionId ? "event" : "unresolved",
    hc_terminal_id: process.env.HC_TERMINAL_ID || null,
    hc_scope: process.env.HC_SCOPE || null,
    hc_socket: process.env.HC_TERMINAL_SOCKET || process.env.HC_SOCKET || null,
    cwd: pull(payload, "properties.info.directory", "properties.directory") ?? directory,
    model:
      pull(payload, "properties.info.model.id", "properties.model.id", "properties.model") ?? null,
    status: eventStatus(type, payload),
    source: version ? `opencode ${version}` : null,
    duration_ms: null,
    output_bytes: null,
    tool: toolName ? { name: toolName, call_id: toolCallId ?? null } : null,
    tokens: { input: null, output: null, cache_read: null, cache_write: null, prompt: null },
    resume: sessionId ? `opencode --session ${sessionId}` : null,
  }
}

export default async function harnessLedger(input: Json = {}) {
  const directory: string | null = input?.directory ?? input?.worktree ?? null
  let version: string | null = null
  try {
    version = input?.app?.version ?? input?.client?.app?.version ?? null
  } catch {
    version = null
  }

  const root = stateRoot()
  const ledger = join(root, "agent-ledger.jsonl")
  const loadLog = join(root, "opencode-plugin.log")

  // Proves the plugin was discovered and called, without touching the ledger.
  appendTo(loadLog, JSON.stringify({ ts: new Date().toISOString(), event: "plugin_loaded", version, directory }))

  return {
    event: async ({ event }: { event?: Json }) => {
      try {
        if (!event || typeof event.type !== "string") return
        const record = build(event.type, event as Json, directory, version)
        if (record) appendTo(ledger, JSON.stringify(record))
      } catch {
        // One malformed event must not break the plugin.
      }
    },
  }
}

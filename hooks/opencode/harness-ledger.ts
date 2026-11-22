/**
 * OpenCode lifecycle adapter: append one agent-state ledger record per event.
 *
 * OpenCode has no shell hook. Its extension point is an in-process plugin, and
 * the v2 plugin context exposes the server's public event stream through
 * `ctx.event.subscribe(...)`. This plugin rides that stream and writes the same
 * JSONL record shape as hooks/state/agent-state.ps1 (see hooks/README.md):
 *
 *   ts, event, harness, session_id, session_id_source, hc_terminal_id,
 *   hc_scope, hc_socket, cwd, model, status, source, duration_ms,
 *   output_bytes, tool, tokens{input,output,cache_read,cache_write,prompt},
 *   resume
 *
 * Only the ledger is written. The per-session snapshot under
 * `<state>/current/` stays Jcode-owned so two writers never race on it.
 *
 * Install (directory auto-discovery, no config edit required):
 *   %APPDATA%\opencode\plugins\harness-ledger\index.ts
 * OpenCode loads direct .ts/.js files and immediate plugin package
 * directories from every discovered plugins/ directory, including the global
 * one under the config root.
 *
 * Invariants: never throws into the server, never blocks a turn, never starts
 * or signals hc, and writes nothing to stdout.
 */

import { Plugin } from "@opencode/plugin"
import { appendFileSync, mkdirSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

type Json = Record<string, any>

const STATE_ROOT = (() => {
  const override = process.env.JCODE_STATE_DIR
  if (override && override.trim()) return override
  return join(homedir(), ".jcode", "state")
})()

const LEDGER = join(STATE_ROOT, "agent-ledger.jsonl")
const LOAD_LOG = join(STATE_ROOT, "opencode-plugin.log")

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
    case "tool.execute.started":
      return "pre_tool"
    case "tool.execute.after":
    case "tool.execute.finished":
      return "post_tool"
    case "chat.message":
    case "message.user":
      return "turn_start"
    default:
      return null
  }
}

function eventStatus(type: string, payload: Json): string | null {
  if (type === "session.idle" || type === "session.completed") {
    const error = pull(payload, "properties.error", "error")
    return error ? "error" : "ok"
  }
  if (type === "permission.asked") return "blocked"
  if (type === "session.deleted") return "closed"
  return null
}

/** Proves the plugin was discovered and setup ran, without touching the ledger. */
function markLoaded(version: string | null, directory: string | null): void {
  try {
    mkdirSync(STATE_ROOT, { recursive: true })
    appendFileSync(
      LOAD_LOG,
      JSON.stringify({ ts: new Date().toISOString(), event: "plugin_loaded", version, directory }) + "\n",
      { encoding: "utf8" },
    )
  } catch {
    // Diagnostics must never disturb the harness.
  }
}

function append(record: Json): void {
  try {
    mkdirSync(STATE_ROOT, { recursive: true })
    appendFileSync(LEDGER, JSON.stringify(record) + "\n", { encoding: "utf8" })
  } catch {
    // Observers must never disturb the harness.
  }
}

function record(type: string, payload: Json, directory: string | null, version: string | null): void {
  const event = mapEvent(type)
  if (!event) return

  const sessionId = pull(
    payload,
    "properties.sessionID",
    "properties.info.id",
    "properties.session.id",
    "properties.id",
    "sessionID",
  )

  const toolName = pull(
    payload,
    "properties.tool",
    "properties.toolName",
    "properties.call.tool",
    "tool",
  )
  const toolCallId = pull(payload, "properties.callID", "properties.call.id", "callID")

  const record: Json = {
    ts: new Date().toISOString(),
    event,
    harness: "opencode",
    session_id: sessionId ?? null,
    session_id_source: sessionId ? "event" : "unresolved",
    hc_terminal_id: process.env.HC_TERMINAL_ID || null,
    hc_scope: process.env.HC_SCOPE || null,
    hc_socket: process.env.HC_TERMINAL_SOCKET || process.env.HC_SOCKET || null,
    cwd: pull(payload, "properties.info.directory", "properties.directory") ?? directory,
    model: pull(payload, "properties.info.model.id", "properties.model.id", "properties.model") ?? null,
    status: eventStatus(type, payload),
    source: version ? `opencode ${version}` : null,
    duration_ms: null,
    output_bytes: null,
    tool: toolName ? { name: toolName, call_id: toolCallId ?? null } : null,
    tokens: {
      input: null,
      output: null,
      cache_read: null,
      cache_write: null,
      prompt: null,
    },
    resume: sessionId ? `opencode --session ${sessionId}` : null,
  }

  append(record)
}

export default Plugin.define({
  id: "harness-ledger",
  async setup(ctx: any) {
    const controller = new AbortController()
    const directory: string | null = ctx?.location?.directory ?? null
    let version: string | null = null
    try {
      version = ctx?.app?.version ?? null
    } catch {
      version = null
    }

    markLoaded(version, directory)

    void (async () => {
      try {
        for await (const event of ctx.event.subscribe({ signal: controller.signal })) {
          try {
            record(String(event?.type ?? ""), (event ?? {}) as Json, directory, version)
          } catch {
            // One malformed event must not end the subscription.
          }
        }
      } catch {
        // Aborted on unload, or the server went away.
      }
    })()

    return () => controller.abort()
  },
})

/**
 * Who am I?
 *
 * A harness process inside an hc terminal knows two things about itself:
 * `HC_TERMINAL_ID` (the terminal address hc assigned) and a session id from the
 * harness (`KCODE_SESSION_ID`, or `JCODE_HOOK_SESSION_ID` inside a hook). This
 * module turns those plus the transport environment into one answer, and names
 * the misleading legacy variables instead of silently trusting them.
 *
 * Nothing here opens a socket, so it is safe to call from a hook.
 */
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export type HarnessName = "kcode" | "jcode" | "codex" | "claude" | "opencode" | "unknown";

export interface SelfInfo {
  /** `HC_TERMINAL_ID`, the address `hx fleet get <self>` accepts. */
  hcTerminalId: string | null;
  /** `HC_SCOPE`, an opaque per-terminal scope token. Never a secret. */
  hcScope: string | null;
  /** Best session id: hook resume id, then KCODE, then JCODE. */
  sessionId: string | null;
  kcodeSessionId: string | null;
  jcodeSessionId: string | null;
  /** `JCODE_HOOK_SESSION_ID`, set by the hook runner and stable on resume. */
  hookSessionId: string | null;
  harness: HarnessName;
  /** `HC_TERMINAL_SOCKET` when set; the pipe `hx` will actually try first. */
  socket: string | null;
  /** Present `HERDR_*` names. They describe the deprecated TUI, not hc. */
  staleHerdr: string[];
  warnings: string[];
}

/**
 * Variables that look authoritative but belong to the deprecated TUI. Some
 * hosts still export them; accepting them sends every call to a dead socket.
 */
export const STALE_HERDR_KEYS = [
  "HERDR_SOCKET_PATH",
  "HERDR_PANE_ID",
  "HERDR_TAB_ID",
  "HERDR_WORKSPACE_ID",
  "HERDR_BIN_PATH",
  "HERDR_ENV",
] as const;

export const SESSION_ENV_KEYS = [
  "JCODE_HOOK_SESSION_ID",
  "KCODE_SESSION_ID",
  "JCODE_SESSION_ID",
  "CODEX_SESSION_ID",
  "CODEX_THREAD_ID",
  "CLAUDE_SESSION_ID",
  "OPENCODE_SESSION_ID",
] as const;

function value(env: Record<string, string | undefined>, key: string): string | null {
  const found = env[key];
  if (typeof found !== "string") return null;
  const trimmed = found.trim();
  return trimmed === "" ? null : trimmed;
}

/** Present `HERDR_*` variables, sorted, so `hx doctor` can name them. */
export function herdrStaleKeys(env: Record<string, string | undefined> = process.env): string[] {
  const known = new Set<string>(STALE_HERDR_KEYS);
  for (const key of Object.keys(env)) {
    if (/^HERDR_/i.test(key) && value(env, key) !== null) known.add(key);
  }
  return [...known].filter((key) => value(env, key) !== null).sort();
}

function detectHarness(env: Record<string, string | undefined>): HarnessName {
  if (Object.keys(env).some((key) => key.startsWith("KCODE_"))) return "kcode";
  if (env.JCODE_HOOK_SESSION_ID || env.JCODE_SESSION_ID || env.JCODE_BROWSER) return "jcode";
  if (env.CODEX_SESSION_ID || env.CODEX_THREAD_ID) return "codex";
  if (env.CLAUDE_SESSION_ID) return "claude";
  if (env.OPENCODE_SESSION_ID) return "opencode";
  return "unknown";
}

/**
 * Resolve this process's identity from the environment alone.
 *
 * `HC_TERMINAL_ID` is the only required input for self-addressing; every other
 * field is best-effort and is reported as null rather than guessed.
 */
export function resolveSelf(env: Record<string, string | undefined> = process.env): SelfInfo {
  const hcTerminalId = value(env, "HC_TERMINAL_ID");
  const hcScope = value(env, "HC_SCOPE");
  const kcodeSessionId = value(env, "KCODE_SESSION_ID");
  const jcodeSessionId = value(env, "JCODE_SESSION_ID");
  const hookSessionId = value(env, "JCODE_HOOK_SESSION_ID");
  const socket = value(env, "HC_TERMINAL_SOCKET") ?? value(env, "HC_SOCKET");
  const staleHerdr = herdrStaleKeys(env);

  const sessionId =
    hookSessionId ??
    kcodeSessionId ??
    jcodeSessionId ??
    value(env, "CODEX_SESSION_ID") ??
    value(env, "CLAUDE_SESSION_ID") ??
    value(env, "OPENCODE_SESSION_ID");

  const warnings: string[] = [];
  if (staleHerdr.length > 0) {
    warnings.push(
      `stale HERDR_* environment (deprecated TUI, not hc): ${staleHerdr.join(", ")}`,
    );
  }
  if (hcTerminalId === null) {
    warnings.push("HC_TERMINAL_ID is not set; self-addressing (--self) is unavailable");
  }
  if (socket === null) {
    warnings.push("HC_TERMINAL_SOCKET is not set; transport will be discovered from scratch");
  }

  return {
    hcTerminalId,
    hcScope,
    sessionId,
    kcodeSessionId,
    jcodeSessionId,
    hookSessionId,
    harness: detectHarness(env),
    socket,
    staleHerdr,
    warnings,
  };
}

/** True when `--self` can be resolved to a fleet address. */
export function isSelfAddressable(info: SelfInfo): boolean {
  return info.hcTerminalId !== null;
}

/**
 * The one condition `hx doctor` refuses to exit 0 on: this process claims to
 * be inside an hc terminal (`HC_TERMINAL_ID`), yet no transport answered.
 * Deliberate offline mode (`HX_OFFLINE=1`) is excluded, because it is a
 * self-imposed degradation rather than a broken terminal.
 */
export function isStrictTransportFailure(input: {
  offline: boolean;
  hcTerminalId: string | null;
  hasDescriptor: boolean;
}): boolean {
  return !input.offline && input.hcTerminalId !== null && !input.hasDescriptor;
}

/**
 * Default per-session state file used by the hooks:
 * `~/.jcode/state/current/<session>.json`.
 */
export function sessionStatePath(
  sessionId: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const home = env.USERPROFILE ?? env.HOME ?? homedir();
  return join(home, ".jcode", "state", "current", `${sessionId}.json`);
}

/** True when the session state file already exists. */
export function hasSessionState(
  sessionId: string,
  env: Record<string, string | undefined> = process.env,
): boolean {
  return existsSync(sessionStatePath(sessionId, env));
}

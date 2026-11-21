/**
 * hc socket discovery.
 *
 * hc 0.1.21 exposes a JSON-RPC 2.0 API over a local socket. This module finds
 * it, in a fixed order, and verifies each candidate by asking the real
 * protocol question (`server.status`) rather than trusting a path name.
 *
 *   1. environment variables
 *        HERDR_CORE_SOCKET, HC_SOCKET, HC_SOCKET_PATH, then HC_TERMINAL_SOCKET
 *        (which hc sets inside a terminal and which is the only env var that
 *        names the live core on this host).
 *   2. state directories
 *        %APPDATA%\herdr-core\*, %LOCALAPPDATA%\herdr-core\*,
 *        %USERPROFILE%\.config\herdr-core\* and the legacy
 *        %USERPROFILE%\.herdr-core\* for `*.sock`, `*.sock.af_unix` and
 *        socket-looking files.
 *   3. the deterministic core pipe, then every hc-shaped Windows named pipe
 *        \\.\pipe\herdr-core-<user>-<session>.sock
 *   4. `hc connect` as a stdio JSON-RPC transport (nothing local to connect to).
 *   5. HERDR_SOCKET_PATH, last and never trusted: on a machine still running
 *        the old TUI it points at %APPDATA%\herdr\herdr.sock. It is accepted
 *        only when an hc core answers `server.status` on it.
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { spawnSync } from "node:child_process";
import { connectTransport, type Wire } from "./transport.ts";

export type TransportKind = "named-pipe" | "unix-socket" | "stdio";

export interface TransportDescriptor {
  kind: TransportKind;
  /** Pipe path, socket path, or the hc executable for stdio. */
  target: string;
  /** Which discovery step produced this candidate, e.g. `env:HC_SOCKET`. */
  source: string;
  /** Extra argv for the stdio transport. */
  args?: string[];
}

export interface ProbeOutcome {
  ok: boolean;
  reason?: string;
  /** The `server.status` result when the probe succeeded. */
  status?: unknown;
}

export interface Attempt {
  candidate: TransportDescriptor;
  ok: boolean;
  reason?: string;
}

export interface ResolveResult {
  descriptor: TransportDescriptor | null;
  attempts: Attempt[];
  degradedReason?: string;
  /** Status payload from whichever candidate passed the probe. */
  status?: unknown;
}

export type Probe = (
  descriptor: TransportDescriptor,
  timeoutMs: number,
) => Promise<ProbeOutcome>;

export interface ResolveOptions {
  env?: Record<string, string | undefined>;
  /** Overrides the default state directories. */
  searchDirs?: string[];
  /** Overrides hc binary lookup; `null` disables the stdio fallback. */
  hcBinary?: string | null;
  probeTimeoutMs?: number;
  probe?: Probe;
  /** Skip every candidate and every fallback (`HX_OFFLINE=1`). */
  offline?: boolean;
  /** Enumerate Windows named pipes. Default true on win32. */
  includePipes?: boolean;
}

/** Env vars tried before anything on disk, in order. */
const PRIMARY_ENV_KEYS = [
  "HERDR_CORE_SOCKET",
  "HC_SOCKET",
  "HC_SOCKET_PATH",
  "HC_TERMINAL_SOCKET",
] as const;

/**
 * The deprecated TUI's socket. It is only considered after state directories,
 * named pipes and the stdio fallback, and only if a core answers on it.
 */
const LAST_RESORT_ENV_KEYS = ["HERDR_SOCKET_PATH"] as const;

const SOCKET_FILE = /\.sock(\.[A-Za-z0-9_]+)?$/i;
const HC_PIPE = /^herdr-core|^hc[-_]/i;
/** Terminal holders speak the attach frame protocol, not JSON-RPC. */
const HOLDER_PIPE = /\.holder\.[0-9a-f]+\.sock$/i;

export function classifyTarget(target: string): "named-pipe" | "unix-socket" {
  return /^\\\\[.?]\\pipe\\/i.test(target) ? "named-pipe" : "unix-socket";
}

function envValue(env: Record<string, string | undefined>, key: string): string | undefined {
  const value = env[key];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

export function defaultSearchDirs(env: Record<string, string | undefined>): string[] {
  const home = env.USERPROFILE ?? env.HOME ?? homedir();
  const dirs: string[] = [];
  if (env.APPDATA) dirs.push(join(env.APPDATA, "herdr-core"));
  if (env.LOCALAPPDATA) dirs.push(join(env.LOCALAPPDATA, "herdr-core"));
  dirs.push(join(home, ".config", "herdr-core"));
  dirs.push(join(home, ".herdr-core"));
  if (env.XDG_DATA_HOME) dirs.push(join(env.XDG_DATA_HOME, "herdr-core"));
  return dirs;
}

/** Depth-limited walk that returns socket-looking files. */
function socketFiles(root: string, depth = 3): string[] {
  if (!existsSync(root)) return [];
  const found: string[] = [];
  const walk = (dir: string, level: number) => {
    if (level > depth) return;
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = join(dir, entry);
      let info: ReturnType<typeof statSync> | null = null;
      try {
        info = statSync(path);
      } catch {
        // AF_UNIX socket files can refuse stat() on Windows; the name still
        // makes them a candidate, and the probe decides.
        info = null;
      }
      if (info?.isDirectory()) {
        walk(path, level + 1);
        continue;
      }
      const socketNamed = SOCKET_FILE.test(entry);
      const emptySocketish = info !== null && info.isFile() && info.size === 0 && !entry.includes(".");
      if (socketNamed || emptySocketish) found.push(path);
    }
  };
  walk(root, 0);
  return found;
}

function sortCandidates(paths: string[]): string[] {
  return [...new Set(paths)].sort((a, b) => {
    const holderA = HOLDER_PIPE.test(a) ? 1 : 0;
    const holderB = HOLDER_PIPE.test(b) ? 1 : 0;
    return holderA - holderB || a.localeCompare(b);
  });
}

function windowsPipes(): string[] {
  if (process.platform !== "win32") return [];
  try {
    return readdirSync("\\\\.\\pipe\\")
      .filter((name) => HC_PIPE.test(name))
      .map((name) => `\\\\.\\pipe\\${name}`);
  } catch {
    return [];
  }
}

/**
 * The core's pipe follows a stable shape, so it can be named without listing
 * the pipe namespace: \\.\pipe\herdr-core-<user>-<session>.sock. Probing a
 * pipe that does not exist fails immediately with ENOENT.
 */
export function deterministicPipes(env: Record<string, string | undefined>): string[] {
  if (process.platform !== "win32") return [];
  const user = (env.USERNAME ?? env.USER ?? "").trim().toLowerCase();
  if (!user) return [];
  const session = (env.HC_SESSION ?? "default").trim().toLowerCase() || "default";
  return [`\\\\.\\pipe\\herdr-core-${user}-${session}.sock`];
}

function executableNames(platform: NodeJS.Platform): string[] {
  return platform === "win32" ? ["hc.exe", "hc.cmd", "hc"] : ["hc"];
}

/** Locate the hc binary. It is often installed outside PATH. */
export function findHcBinary(
  env: Record<string, string | undefined> = process.env,
  platform: NodeJS.Platform = process.platform,
): string | null {
  const explicit = envValue(env, "HC_BIN") ?? envValue(env, "HERDR_CORE_BIN");
  if (explicit && existsSync(explicit)) return explicit;

  const names = executableNames(platform);
  const known: string[] = [];
  if (env.LOCALAPPDATA) {
    for (const name of names) known.push(join(env.LOCALAPPDATA, "Programs", "herdr-core", name));
  }
  const home = env.USERPROFILE ?? env.HOME ?? homedir();
  for (const name of names) {
    known.push(join(home, ".local", "bin", name));
    known.push(join(home, "AppData", "Local", "Programs", "herdr-core", name));
  }
  if (platform !== "win32") {
    known.push("/usr/local/bin/hc", "/opt/homebrew/bin/hc", "/usr/bin/hc");
  }
  for (const path of known) {
    if (existsSync(path)) return path;
  }

  const pathEnv = env.PATH ?? env.Path ?? "";
  for (const dir of pathEnv.split(delimiter)) {
    if (!dir) continue;
    for (const name of names) {
      const candidate = join(dir, name);
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

/** `hc --version` parsed to a bare version, or null. */
export function hcVersion(binary: string): string | null {
  try {
    const result = spawnSync(binary, ["--version"], { encoding: "utf8", timeout: 5000, windowsHide: true });
    if (result.error || result.status !== 0) return null;
    const text = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
    const match = /^hc\s+(\S+)/i.exec(text) ?? /(\d+\.\d+\.\d+\S*)/.exec(text);
    return match ? (match[1] ?? null) : null;
  } catch {
    return null;
  }
}

/** True when a JSON-RPC response is an hc `server.status` result. */
export function isHcStatusResponse(message: unknown): boolean {
  const result = (message as { result?: unknown } | null)?.result as
    | { core?: { id?: unknown; name?: unknown }; version?: unknown }
    | undefined;
  if (!result || typeof result !== "object") return false;
  const core = result.core;
  return Boolean(
    core &&
      typeof core === "object" &&
      typeof core.id === "string" &&
      typeof core.name === "string" &&
      typeof result.version === "string",
  );
}

/** Default probe: open the transport, call `server.status`, verify the answer. */
export const statusProbe: Probe = async (descriptor, timeoutMs) => {
  let wire: Wire | null = null;
  try {
    wire = await connectTransport(descriptor, { timeoutMs });
    const active = wire;
    return await new Promise<ProbeOutcome>((resolve) => {
      const timer = setTimeout(() => {
        resolve({ ok: false, reason: `no JSON-RPC reply within ${timeoutMs}ms` });
      }, timeoutMs);
      active.onError((error) => {
        clearTimeout(timer);
        resolve({ ok: false, reason: error.message });
      });
      active.onClose((error) => {
        clearTimeout(timer);
        resolve({ ok: false, reason: error ? error.message : "connection closed" });
      });
      active.onLine((line) => {
        let message: unknown;
        try {
          message = JSON.parse(line);
        } catch {
          clearTimeout(timer);
          resolve({ ok: false, reason: "responder is not JSON-RPC (non-JSON line)" });
          return;
        }
        if ((message as { id?: unknown })?.id !== 1) return;
        if (!isHcStatusResponse(message)) {
          clearTimeout(timer);
          resolve({ ok: false, reason: "responder is not an hc core (no server.status shape)" });
          return;
        }
        clearTimeout(timer);
        resolve({ ok: true, status: (message as { result: unknown }).result });
      });
      active.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "server.status", params: {} }));
    });
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  } finally {
    wire?.close();
  }
};

function candidates(options: ResolveOptions): { list: TransportDescriptor[]; skipped: string[] } {
  const env = options.env ?? process.env;
  const list: TransportDescriptor[] = [];
  const skipped: string[] = [];

  for (const key of PRIMARY_ENV_KEYS) {
    const value = envValue(env, key);
    if (!value) continue;
    list.push({ kind: classifyTarget(value), target: value, source: `env:${key}` });
  }

  const dirs = options.searchDirs ?? defaultSearchDirs(env);
  for (const dir of dirs) {
    for (const path of sortCandidates(socketFiles(dir))) {
      if (HOLDER_PIPE.test(path)) {
        skipped.push(`holder stream ${path}`);
        continue;
      }
      list.push({ kind: classifyTarget(path), target: path, source: `scan:${dir}` });
    }
  }

  const includePipes = options.includePipes ?? process.platform === "win32";
  if (includePipes) {
    const preferred = deterministicPipes(env);
    const others = sortCandidates(windowsPipes()).filter((path) => !preferred.includes(path));
    const pipes = [...preferred, ...others];
    for (const path of pipes) {
      if (HOLDER_PIPE.test(path)) {
        skipped.push(`holder stream ${path}`);
        continue;
      }
      list.push({ kind: "named-pipe", target: path, source: "pipe" });
    }
  }

  const hcBinary =
    options.hcBinary === null ? null : (options.hcBinary ?? findHcBinary(env));
  if (hcBinary) {
    list.push({ kind: "stdio", target: hcBinary, source: "fallback:stdio", args: ["connect"] });
  }

  // Last resort: the deprecated TUI's socket. The probe rejects it unless a
  // core answers `server.status` with hc's shape.
  for (const key of LAST_RESORT_ENV_KEYS) {
    const value = envValue(env, key);
    if (!value) continue;
    list.push({ kind: classifyTarget(value), target: value, source: `env:${key}` });
  }

  // Deduplicate by kind+target, keeping the earliest source.
  const seen = new Set<string>();
  const unique = list.filter((candidate) => {
    const key = `${candidate.kind}|${candidate.target}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { list: unique, skipped };
}

/**
 * Discover the hc core socket. Never throws: a null descriptor means every
 * candidate failed, and `attempts` records why.
 */
export async function resolveTransport(options: ResolveOptions = {}): Promise<ResolveResult> {
  if (options.offline) {
    return { descriptor: null, attempts: [], degradedReason: "offline mode (HX_OFFLINE=1)" };
  }

  const { list } = candidates(options);
  if (list.length === 0) {
    return { descriptor: null, attempts: [], degradedReason: "no socket or hc binary found" };
  }

  const probe = options.probe ?? statusProbe;
  const timeoutMs = options.probeTimeoutMs ?? 1500;
  const attempts: Attempt[] = [];

  for (const candidate of list) {
    const outcome = await probe(candidate, timeoutMs);
    attempts.push({ candidate, ok: outcome.ok, reason: outcome.reason });
    if (outcome.ok) {
      return { descriptor: candidate, attempts, status: outcome.status };
    }
  }

  return {
    descriptor: null,
    attempts,
    degradedReason: `all ${attempts.length} candidate transport(s) failed the hc probe`,
  };
}

/** Backwards-compatible name for `resolveTransport`. */
export const resolveSocket = resolveTransport;

/** One-line description for `hx doctor`. */
export function describeTransport(descriptor: TransportDescriptor | null): string {
  if (!descriptor) return "none (degraded)";
  switch (descriptor.kind) {
    case "stdio": {
      const args = (descriptor.args ?? ["connect"]).join(" ");
      return `stdio ${descriptor.target} ${args} (via ${descriptor.source})`;
    }
    case "named-pipe":
      return `named-pipe ${descriptor.target} (via ${descriptor.source})`;
    case "unix-socket":
      return `unix-socket ${descriptor.target} (via ${descriptor.source})`;
  }
}

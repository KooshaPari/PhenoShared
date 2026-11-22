#!/usr/bin/env bun
/**
 * `hx` - a thin, typed view of the hc (herdr-core) JSON-RPC API.
 *
 *   hx doctor [--json]         what am I, and can I reach hc?
 *   hx rpc <method> [json]     raw call, pretty JSON
 *   hx fleet <verb> ...        typed terminal.* wrappers
 *   hx status [--json]         compact table of live terminals
 *   hx watch [--json]          stream events.subscribe, one line per event
 */
import { existsSync, statSync } from "node:fs";
import { cwd } from "node:process";
import {
  HcClient,
  HcRpcError,
  HcTimeoutError,
  HcUnavailableError,
  asEventNotification,
} from "../rpc/client.ts";
import {
  describeTransport,
  findHcBinary,
  hcVersion,
  resolveSocket,
  type ResolveResult,
  type TransportDescriptor,
} from "../rpc/socket.ts";
import { spawnParentParams } from "../rpc/spawn.ts";
import type {
  HelloResult,
  ListResult,
  MethodParams,
  StatusResult,
  Terminal,
} from "../rpc/schema.ts";
import {
  appendAudit,
  appendRevertAudit,
  applyPlan,
  applyRevert,
  auditPath,
  currentNameOf,
  describeCandidate,
  describeRevert,
  planAutolabel,
  planRevert,
  readCustomTitles,
  readAudit,
  sessionIdOf,
  type AutolabelTerminal,
  type Candidate,
} from "./autolabel.ts";
import {
  herdrStaleKeys,
  isStrictTransportFailure,
  resolveSelf,
  type SelfInfo,
} from "../rpc/self.ts";

type FlagValue = string | boolean | string[];
interface Parsed {
  positionals: string[];
  flags: Record<string, FlagValue>;
}

const VERSION = "0.1.0";
/** Only these flags take a following value; everything else is boolean. */
const VALUE_FLAGS = new Set(["timeout", "lines", "label", "name", "cwd", "line", "only", "parent"]);
const EXIT_OK = 0;
const EXIT_ERROR = 1;
const EXIT_USAGE = 2;

/** Record a flag, keeping every occurrence: `--label a=1 --label b=2`. */
function setFlag(flags: Record<string, FlagValue>, name: string, value: FlagValue): void {
  const existing = flags[name];
  if (existing === undefined) {
    flags[name] = value;
    return;
  }
  const text = typeof value === "string" ? value : String(value);
  if (Array.isArray(existing)) existing.push(text);
  else flags[name] = [String(existing), text];
}

function parseArgv(argv: string[]): Parsed {
  const positionals: string[] = [];
  const flags: Record<string, FlagValue> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (arg === "--") {
      positionals.push(...argv.slice(index + 1));
      break;
    }
    if (arg.startsWith("--")) {
      const equals = arg.indexOf("=");
      if (equals !== -1) {
        setFlag(flags, arg.slice(2, equals), arg.slice(equals + 1));
        continue;
      }
      const name = arg.slice(2);
      const next = argv[index + 1];
      if (VALUE_FLAGS.has(name) && next !== undefined && !next.startsWith("--")) {
        setFlag(flags, name, next);
        index += 1;
      } else {
        setFlag(flags, name, true);
      }
      continue;
    }
    if (arg.startsWith("-") && arg.length > 1) {
      setFlag(flags, arg.slice(1), true);
      continue;
    }
    positionals.push(arg);
  }
  return { positionals, flags };
}

function asNumber(value: FlagValue | undefined): number | undefined {
  if (typeof value !== "string") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** Last value of a flag, whether it was given once or repeated. */
function flagString(parsed: Parsed, name: string): string | undefined {
  const value = parsed.flags[name];
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[value.length - 1];
  return undefined;
}

/** Every value of a repeatable flag. */
function flagStrings(parsed: Parsed, name: string): string[] {
  const value = parsed.flags[name];
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value;
  return [];
}

function useJson(parsed: Parsed): boolean {
  return parsed.flags.json === true || parsed.flags.j === true;
}

function printJson(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

function ageFrom(ms: number | null | undefined, now = Date.now()): string {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return "-";
  const delta = Math.max(0, now - ms);
  const seconds = Math.floor(delta / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

function formatLabels(labels: Record<string, string>): string {
  const entries = Object.entries(labels).filter(([key]) => !key.startsWith("herdr."));
  if (entries.length === 0) return "-";
  return entries.map(([key, value]) => (value === "" ? key : `${key}=${value}`)).join(",");
}

function terminalName(terminal: Terminal): string {
  return terminal.name ?? terminal.title ?? "";
}

function printTable(headers: string[], rows: string[][]): void {
  const widths = headers.map((header, column) =>
    Math.max(header.length, ...rows.map((row) => (row[column] ?? "").length)),
  );
  const line = (cells: string[]) =>
    cells.map((cell, column) => cell.padEnd(widths[column]!)).join("  ").trimEnd();
  process.stdout.write(`${line(headers)}\n`);
  process.stdout.write(`${widths.map((width) => "-".repeat(width)).join("  ")}\n`);
  for (const row of rows) process.stdout.write(`${line(row)}\n`);
}

/* ------------------------------------------------------------------ doctor */

type CheckName =
  | "harness"
  | "hc-binary"
  | "transport"
  | "server"
  | "self"
  | "session"
  | "cwd";

interface Check {
  name: CheckName;
  ok: boolean;
  value: string;
  detail?: string;
}

const HARNESS_PREFIXES = ["KCODE_", "JCODE_", "CODEX_", "CLAUDE_", "OPENCODE_"] as const;
const SESSION_KEYS = [
  "KCODE_SESSION_ID",
  "JCODE_SESSION_ID",
  "CODEX_SESSION_ID",
  "CODEX_THREAD_ID",
  "CLAUDE_SESSION_ID",
  "OPENCODE_SESSION_ID",
] as const;

interface HarnessInfo {
  detected: string[];
  keys: string[];
  sessionId: string | null;
}

function detectHarness(env: Record<string, string | undefined>): HarnessInfo {
  const detected: string[] = [];
  const keys: string[] = [];
  for (const prefix of HARNESS_PREFIXES) {
    const matching = Object.keys(env).filter((key) => key.startsWith(prefix));
    if (matching.length > 0) {
      detected.push(prefix.slice(0, -1));
      keys.push(...matching.sort());
    }
  }
  let sessionId: string | null = null;
  for (const key of SESSION_KEYS) {
    const value = env[key];
    if (value) {
      sessionId = `${key}=${value}`;
      break;
    }
  }
  return { detected, keys, sessionId };
}

interface DoctorReport {
  ok: boolean;
  degraded: boolean;
  generatedAt: string;
  cwd: string;
  harness: HarnessInfo;
  hc: { found: boolean; binary: string | null; version: string | null };
  transport: {
    kind: TransportDescriptor["kind"];
    target: string;
    source: string;
    description: string;
  } | null;
  attempts: ResolveResult["attempts"];
  degradedReason?: string;
  server: StatusResult | null;
  hello: HelloResult | null;
  session: {
    hcSession: string;
    hcTerminalId: string | null;
    coreId: string | null;
    coreName: string | null;
  };
  /** Identity from the environment, including stale HERDR_* names. */
  self: SelfInfo;
  warnings: string[];
  /**
   * True when `HC_TERMINAL_ID` promised a live terminal but no transport
   * answered. This is the one condition `hx doctor` refuses to exit 0 on.
   */
  strict: boolean;
  checks: Check[];
  checksSummary: string;
}

async function buildDoctorReport(env: Record<string, string | undefined>): Promise<DoctorReport> {
  const harness = detectHarness(env);
  const binary = findHcBinary(env);
  const version = binary ? hcVersion(binary) : null;
  const offline = env.HX_OFFLINE === "1" || env.HX_OFFLINE === "true";

  let resolved: ResolveResult = { descriptor: null, attempts: [] };
  let server: StatusResult | null = null;
  let hello: HelloResult | null = null;
  let connectionError: string | undefined;

  if (offline) {
    resolved = { descriptor: null, attempts: [], degradedReason: "offline mode (HX_OFFLINE=1)" };
  } else {
    resolved = await resolveSocket({ env });
    if (resolved.descriptor) {
      let client: HcClient | null = null;
      try {
        client = await HcClient.connect({ resolved, connectTimeoutMs: 4000, handshake: false });
        server = await client.call("server.status", {}, { timeoutMs: 5000 });
        hello = await client.hello();
      } catch (error) {
        connectionError = error instanceof Error ? error.message : String(error);
        server = null;
        hello = null;
      } finally {
        client?.close();
      }
    }
  }

  const workdir = cwd();
  const self = resolveSelf(env);
  const staleHerdr = herdrStaleKeys(env);
  const strict = isStrictTransportFailure({
    offline,
    hcTerminalId: self.hcTerminalId,
    hasDescriptor: resolved.descriptor !== null,
  });
  const warnings = [
    ...self.warnings,
    ...(strict
      ? [
          `HC_TERMINAL_ID=${self.hcTerminalId} is set but no hc transport answered; ` +
            "the terminal is not addressable",
        ]
      : []),
  ];
  let cwdOk = false;
  try {
    cwdOk = existsSync(workdir) && statSync(workdir).isDirectory();
  } catch {
    cwdOk = false;
  }

  const checks: Check[] = [
    {
      name: "harness",
      ok: harness.detected.length > 0,
      value: harness.detected.length > 0 ? harness.detected.join(",") : "none detected",
      detail: harness.sessionId ?? undefined,
    },
    {
      name: "hc-binary",
      ok: binary !== null,
      value: binary ?? "not found",
      detail: binary ? (version ?? "version unknown") : "no hc on PATH or in known install dirs",
    },
    {
      name: "transport",
      ok: resolved.descriptor !== null,
      value: describeTransport(resolved.descriptor),
      detail: resolved.degradedReason,
    },
    {
      name: "server",
      ok: server !== null,
      value: server ? `${server.core.name} ${server.version}` : "unreachable",
      detail:
        server
          ? `pid ${server.pid}, live ${server.live}, finished ${server.finished}`
          : (connectionError ?? resolved.degradedReason),
    },
    {
      name: "self",
      ok: !strict,
      value: self.hcTerminalId ?? "unset",
      detail: strict
        ? `HC_TERMINAL_ID is set but the pipe is unreachable${self.socket ? ` (${self.socket})` : ""}`
        : staleHerdr.length > 0
          ? `ignoring stale HERDR_*: ${staleHerdr.join(", ")}`
          : self.sessionId ?? undefined,
    },
    {
      name: "session",
      ok: server !== null || resolved.descriptor !== null,
      value: env.HC_SESSION ?? "default",
      detail: [
        env.HC_TERMINAL_ID ? `terminal=${env.HC_TERMINAL_ID}` : "terminal=unknown",
        server ? `core=${server.core.id}` : undefined,
        harness.sessionId ?? undefined,
      ]
        .filter(Boolean)
        .join(", "),
    },
    {
      name: "cwd",
      ok: cwdOk,
      value: workdir,
      detail: cwdOk ? undefined : "working directory is missing or unreadable",
    },
  ];

  const passed = checks.filter((check) => check.ok).length;
  const degraded = resolved.descriptor === null || server === null;
  return {
    ok: checks.every((check) => check.ok),
    degraded,
    generatedAt: new Date().toISOString(),
    cwd: workdir,
    harness,
    hc: { found: binary !== null, binary, version },
    transport: resolved.descriptor
      ? {
          kind: resolved.descriptor.kind,
          target: resolved.descriptor.target,
          source: resolved.descriptor.source,
          description: describeTransport(resolved.descriptor),
        }
      : null,
    attempts: resolved.attempts,
    degradedReason: resolved.degradedReason ?? connectionError,
    server,
    hello,
    session: {
      hcSession: env.HC_SESSION ?? "default",
      hcTerminalId: env.HC_TERMINAL_ID ?? null,
      coreId: server?.core.id ?? null,
      coreName: server?.core.name ?? null,
    },
    self,
    warnings,
    strict,
    checks,
    checksSummary: `${passed}/${checks.length} checks passed`,
  };
}

async function commandDoctor(parsed: Parsed): Promise<number> {
  // Doctor is total for every diagnostic except one: when HC_TERMINAL_ID
  // claims a live terminal and no transport answers, it exits non-zero so a
  // script cannot mistake an unaddressable session for success.
  let report: DoctorReport;
  try {
    report = await buildDoctorReport(process.env);
  } catch (error) {
    report = {
      ok: false,
      degraded: true,
      generatedAt: new Date().toISOString(),
      cwd: cwd(),
      harness: { detected: [], keys: [], sessionId: null },
      hc: { found: false, binary: null, version: null },
      transport: null,
      attempts: [],
      degradedReason: error instanceof Error ? error.message : String(error),
      server: null,
      hello: null,
      session: { hcSession: "default", hcTerminalId: null, coreId: null, coreName: null },
      self: resolveSelf(process.env),
      warnings: [error instanceof Error ? error.message : String(error)],
      strict: false,
      checks: [{ name: "harness", ok: false, value: "doctor failed to run" }],
      checksSummary: "0/1 checks passed",
    };
  }

  // Loud on both paths: a live terminal that cannot reach hc must never look
  // like a quiet success to a script reading only stderr or only the exit code.
  if (report.strict) {
    process.stderr.write(
      `hx doctor: HC_TERMINAL_ID=${report.self.hcTerminalId} but the hc pipe is unreachable\n`,
    );
  }

  if (useJson(parsed)) {
    printJson(report);
    // A live terminal that cannot reach hc is a hard failure, not a warning.
    return report.strict ? EXIT_ERROR : EXIT_OK;
  }

  process.stdout.write(`hx doctor  ${report.ok ? "OK" : "DEGRADED"}  ${report.checksSummary}\n\n`);
  for (const check of report.checks) {
    const label = check.ok ? "PASS" : "FAIL";
    process.stdout.write(`${label}  ${check.name.padEnd(10)} ${check.value}\n`);
    if (check.detail) process.stdout.write(`      ${"".padEnd(10)} ${check.detail}\n`);
  }
  for (const warning of report.warnings) process.stdout.write(`WARN  ${warning}\n`);
  process.stdout.write(`\ntransport ${report.transport?.description ?? "none"}\n`);
  process.stdout.write(`cwd       ${report.cwd}\n`);
  process.stdout.write(`session   hc=${report.session.hcSession} terminal=${report.session.hcTerminalId ?? "-"}\n`);
  if (!report.ok) process.stdout.write(`degraded  ${report.degradedReason ?? "hc unreachable"}\n`);
  return report.strict ? EXIT_ERROR : EXIT_OK;
}

/* -------------------------------------------------------------------- rpc */

async function commandRpc(parsed: Parsed): Promise<number> {
  const [method, rawParams] = parsed.positionals;
  if (!method) {
    process.stderr.write("usage: hx rpc <method> [json]\n");
    return EXIT_USAGE;
  }
  let params: unknown = {};
  if (rawParams !== undefined) {
    try {
      params = JSON.parse(rawParams);
    } catch (error) {
      process.stderr.write(`invalid JSON for params: ${(error as Error).message}\n`);
      return EXIT_USAGE;
    }
  }
  const timeoutMs = (asNumber(parsed.flags.timeout) ?? 30) * 1000;
  const client = await HcClient.connect();
  try {
    const result = await client.call(method, params, { timeoutMs });
    printJson(result ?? null);
    return EXIT_OK;
  } finally {
    client.close();
  }
}

/* ------------------------------------------------------------------ fleet */

/**
 * Resolve a fleet target from positional args, honouring `--self`.
 * `--self` reads `HC_TERMINAL_ID`; it never guesses from HERDR_PANE_ID.
 */
function fleetTarget(rest: string[], parsed: Parsed, usageLine: string): string | null {
  if (parsed.flags.self === true) {
    const self = resolveSelf();
    if (self.hcTerminalId === null) {
      process.stderr.write(
        "--self needs HC_TERMINAL_ID; this process is not inside an hc terminal\n",
      );
      return null;
    }
    return self.hcTerminalId;
  }
  const explicit = rest[0];
  if (!explicit) {
    usage(usageLine);
    return null;
  }
  return explicit;
}

async function withClient<T>(parsed: Parsed, body: (client: HcClient) => Promise<T>): Promise<T> {
  const client = await HcClient.connect();
  try {
    return await body(client);
  } finally {
    client.close();
  }
}

function parseLabels(values: string[]): Record<string, string> {
  const labels: Record<string, string> = {};
  for (const value of values) {
    const equals = value.indexOf("=");
    if (equals === -1) labels[value] = "";
    else labels[value.slice(0, equals)] = value.slice(equals + 1);
  }
  return labels;
}

function printTerminal(terminal: Terminal, json: boolean): void {
  if (json) {
    printJson(terminal);
    return;
  }
  process.stdout.write(
    `${terminal.address}  ${terminal.state}  ${terminalName(terminal) || "-"}  ` +
      `${terminal.foreground?.name ?? "-"}  ${terminal.cwd}\n`,
  );
  const labels = formatLabels(terminal.labels);
  if (labels !== "-") process.stdout.write(`  labels: ${labels}\n`);
  if (terminal.exit_code !== null && terminal.exit_code !== undefined) {
    process.stdout.write(`  exit: ${terminal.exit_code}\n`);
  }
}

async function commandFleet(parsed: Parsed): Promise<number> {
  const [verb, ...rest] = parsed.positionals;
  const json = useJson(parsed);
  const timeoutSeconds = asNumber(parsed.flags.timeout);

  switch (verb) {
    case "ls": {
      const result = await withClient(parsed, (client) =>
        client.call("terminal.list", {
          all: parsed.flags.all === true,
          labels: parseLabels(rest),
        }),
      );
      if (json) {
        printJson(result);
        return EXIT_OK;
      }
      const terminals: Terminal[] = (result as ListResult).terminals ?? [];
      const now = Date.now();
      printTable(
        ["ADDRESS", "NAME", "STATE", "TURN", "AGE", "FOREGROUND", "LABELS"],
        terminals.map((terminal) => [
          terminal.address,
          truncate(terminalName(terminal) || "-", 34),
          terminal.state,
          String(terminal.turn ?? 0),
          ageFrom(terminal.created_ms, now),
          terminal.foreground?.name ?? "-",
          truncate(formatLabels(terminal.labels), 48),
        ]),
      );
      return EXIT_OK;
    }

    case "get": {
      const target = fleetTarget(rest, parsed, "hx fleet get [--self] <terminal>");
      if (!target) return EXIT_USAGE;
      const terminal = await withClient(parsed, (client) =>
        client.call("terminal.get", { terminal: target }),
      );
      printTerminal(terminal, json);
      return EXIT_OK;
    }

    case "spawn": {
      // `hx fleet spawn --name n --label k=v [--line "cmd"] | -- argv...`
      // Flags first; everything after `--` is the program and its arguments.
      const line = flagString(parsed, "line");
      if (!line && rest.length === 0) {
        return usage(
          'hx fleet spawn --name <n> [--label k=v]... [--cwd <dir>] [--line "<shell>"] | -- <argv...>',
        );
      }
      const params: MethodParams["terminal.run"] = {
        wait: parsed.flags.wait === true,
      };
      if (line) params.line = line;
      else params.argv = rest;
      const name = flagString(parsed, "name");
      if (name) params.name = name;
      const cwdFlag = flagString(parsed, "cwd");
      if (cwdFlag) params.cwd = cwdFlag;
      const spawnLabels = parseLabels(flagStrings(parsed, "label"));
      if (Object.keys(spawnLabels).length > 0) params.labels = spawnLabels;
      if (parsed.flags["no-notify"] === true) params.no_notify = true;
      if (parsed.flags["outlive-parent"] === true) params.outlive_parent = true;
      if (parsed.flags.keep === true) params.keep = true;
      if (parsed.flags.rm === true) params.rm = true;
      // Explicit --parent wins, then --no-parent, else HC_TERMINAL_ID.
      Object.assign(
        params,
        spawnParentParams({
          parent: flagString(parsed, "parent"),
          noParent: parsed.flags["no-parent"] === true,
        }),
      );
      if (timeoutSeconds !== undefined) params.timeout = timeoutSeconds;
      const terminal = await withClient(parsed, (client) =>
        client.call("terminal.run", params, {
          timeoutMs: Math.max(30_000, ((timeoutSeconds ?? 180) + 15) * 1000),
        }),
      );
      printTerminal(terminal, json);
      return EXIT_OK;
    }

    case "rm": {
      const target = fleetTarget(rest, parsed, "hx fleet rm [--self] <terminal>");
      if (!target) return EXIT_USAGE;
      const result = await withClient(parsed, (client) =>
        client.call("terminal.rm", { terminal: target }),
      );
      if (json) printJson(result);
      else process.stdout.write(`removed ${result.removed}\n`);
      return EXIT_OK;
    }

    case "read": {
      const target = fleetTarget(rest, parsed, "hx fleet read [--self] <terminal> [--lines N]");
      if (!target) return EXIT_USAGE;
      const result = await withClient(parsed, (client) =>
        client.call("terminal.read", {
          terminal: target,
          lines: asNumber(parsed.flags.lines) ?? 0,
        }),
      );
      if (json) printJson(result);
      else process.stdout.write(result.text.endsWith("\n") ? result.text : `${result.text}\n`);
      return EXIT_OK;
    }

    case "send": {
      const self = parsed.flags.self === true;
      const target = fleetTarget(rest, parsed, "hx fleet send [--self] <terminal> <text>");
      const text = (self ? rest : rest.slice(1)).join(" ");
      if (!target || !text) return usage("hx fleet send [--self] <terminal> <text>");
      const result = await withClient(parsed, (client) =>
        client.call("terminal.send", {
          terminal: target,
          text,
          wait: parsed.flags.wait === true,
          ...(parsed.flags.force === true ? { force: true } : {}),
          ...(timeoutSeconds !== undefined ? { timeout: timeoutSeconds } : {}),
        }),
      );
      if (json) printJson(result);
      else process.stdout.write(`sent to ${target} (turn ${result.turn})\n`);
      return EXIT_OK;
    }

    case "keys": {
      const self = parsed.flags.self === true;
      const target = fleetTarget(rest, parsed, "hx fleet keys [--self] <terminal> <key...>");
      const keys = self ? rest : rest.slice(1);
      if (!target || keys.length === 0) return usage("hx fleet keys [--self] <terminal> <key...>");
      const result = await withClient(parsed, (client) =>
        client.call("terminal.keys", { terminal: target, keys }),
      );
      if (json) printJson(result);
      else process.stdout.write(`keys -> ${target} (turn ${result.turn})\n`);
      return EXIT_OK;
    }

    case "wait": {
      const target = fleetTarget(rest, parsed, "hx fleet wait [--self] <terminal> [--timeout seconds]");
      if (!target) return EXIT_USAGE;
      const result = await withClient(parsed, (client) =>
        client.call(
          "terminal.wait",
          { terminal: target, ...(timeoutSeconds !== undefined ? { timeout: timeoutSeconds } : {}) },
          { timeoutMs: ((timeoutSeconds ?? 180) + 10) * 1000 },
        ),
      );
      if (json) printJson(result);
      else {
        process.stdout.write(
          `${target} ${result.ended ? "ended" : "still running"} (${result.reason}` +
            `${result.status ? `: ${result.status}` : ""}, turn ${result.turn})\n`,
        );
      }
      return EXIT_OK;
    }

    case "kill": {
      const target = fleetTarget(rest, parsed, "hx fleet kill [--self] <terminal>");
      if (!target) return EXIT_USAGE;
      const terminal = await withClient(parsed, (client) =>
        client.call("terminal.kill", { terminal: target }),
      );
      printTerminal(terminal, json);
      return EXIT_OK;
    }

    case "label": {
      const self = parsed.flags.self === true;
      const target = fleetTarget(rest, parsed, "hx fleet label [--self] <terminal> k=v ...");
      if (!target) return EXIT_USAGE;
      const labels = parseLabels(self ? rest : rest.slice(1));
      if (Object.keys(labels).length === 0) return usage("hx fleet label [--self] <terminal> k=v ...");
      const terminal = await withClient(parsed, (client) =>
        client.call("terminal.label", { terminal: target, labels }),
      );
      printTerminal(terminal, json);
      return EXIT_OK;
    }

    case "autolabel": {
      return commandAutolabel(parsed);
    }

    case undefined:
    case "help":
    case "-h":
      process.stdout.write(
        "usage: hx fleet ls|spawn [--self]|get [--self]|read [--self]|send [--self]|keys [--self]|wait [--self]|kill [--self]|rm [--self]|label [--self] k=v|autolabel [--dry-run|--apply|--revert] [--if-missing] [--force] [--only <address>] [--quiet] [--json]\n",
      );
      return verb === undefined ? EXIT_USAGE : EXIT_OK;

    default:
      process.stderr.write(`unknown fleet verb: ${verb}\n`);
      return EXIT_USAGE;
  }
}

/**
 * `hx fleet autolabel` - propose (default) or apply display names.
 * Dry-run issues no writes; `--apply` merges labels and audits every change.
 */
async function commandAutolabel(parsed: Parsed): Promise<number> {
  const apply = parsed.flags.apply === true;
  const ifMissing = parsed.flags["if-missing"] === true;
  // `--if-missing` is the safe periodic mode: it only fills gaps, so a
  // conflicting overwrite request is a usage error rather than a surprise.
  const force = ifMissing ? false : parsed.flags.force === true;
  const revert = parsed.flags.revert === true;
  const quiet = parsed.flags.quiet === true || parsed.flags.q === true;
  const only = flagString(parsed, "only") ?? null;
  const json = useJson(parsed);

  if (ifMissing && parsed.flags.force === true) {
    return usage("--if-missing never overwrites an existing name; drop --force");
  }
  if (ifMissing && revert) {
    return usage("--if-missing and --revert are different jobs; run them separately");
  }

  const client = await HcClient.connect();
  try {
    const listed: ListResult = await client.call("terminal.list", { all: false });
    const terminals = (listed.terminals ?? []) as AutolabelTerminal[];
    if (only && !terminals.some((terminal) => terminal.address === only)) {
      process.stderr.write(`no live terminal ${only}\n`);
      return EXIT_ERROR;
    }

    // `--revert` undoes only the names autolabel itself wrote, per the audit.
    if (revert) {
      const plan = planRevert(terminals, readAudit(), { only });
      const toRevert = plan.filter((candidate) => candidate.action === "revert");
      // `--revert` writes by default (the requested form is bare `--revert`);
      // `--dry-run` previews it, and `--apply` is accepted for symmetry.
      const dryRun = parsed.flags["dry-run"] === true && !apply;
      const outcomes = dryRun
        ? []
        : await applyRevert(plan, (terminal, labels) =>
            client.call("terminal.label", { terminal, labels }),
          );
      // A revert entry releases autolabel ownership so a second run is a no-op.
      if (!dryRun) {
        for (const outcome of outcomes) {
          try {
            appendRevertAudit(outcome);
          } catch {
            // A read-only home must not undo a label write.
          }
        }
      }
      const failed = outcomes.filter((outcome) => !outcome.ok);
      if (json) {
        printJson({
          revert: true,
          dryRun,
          only,
          summary: {
            terminals: plan.length,
            wouldRevert: toRevert.length,
            skipped: plan.length - toRevert.length,
          },
          candidates: plan,
          reverted: outcomes.map((outcome) => ({
            address: outcome.candidate.address,
            name: outcome.candidate.recordedName,
            ok: outcome.ok,
            error: outcome.error ?? null,
          })),
        });
      } else {
        for (const candidate of plan) process.stdout.write(`${describeRevert(candidate)}\n`);
        process.stdout.write(
          `\n${plan.length} recorded terminal(s): ${toRevert.length} to revert, ` +
            `${plan.length - toRevert.length} skipped\n`,
        );
        process.stdout.write(
          dryRun
            ? "dry run: no labels written (use --revert)"
            : `reverted ${outcomes.filter((outcome) => outcome.ok).length}/${outcomes.length} name label(s)`,
        );
        process.stdout.write("\n");
        for (const outcome of failed) process.stderr.write(`failed ${outcome.candidate.address}: ${outcome.error}\n`);
      }
      return failed.length > 0 ? EXIT_ERROR : EXIT_OK;
    }

    // Missing Python or an absent/locked DB degrades to titles and animals.
    const customTitles = readCustomTitles(terminals.map(sessionIdOf));
    const plan = planAutolabel(terminals, { force, only, customTitles, ifMissing });
    const candidates: Candidate[] = plan.candidates;

    let outcomes: Awaited<ReturnType<typeof applyPlan>> = [];
    const auditErrors: string[] = [];
    if (apply) {
      const byAddress = new Map(terminals.map((terminal) => [terminal.address, terminal] as const));
      // In `--if-missing` mode, re-read each terminal right before writing so a
      // name that appeared after the listing is never clobbered. A failed
      // re-read is treated as "not missing": no write.
      const applyOptions = ifMissing
        ? {
            confirmMissing: async (address: string): Promise<boolean> => {
              try {
                const live = (await client.call("terminal.get", {
                  terminal: address,
                })) as unknown as AutolabelTerminal;
                return currentNameOf(live) === null;
              } catch {
                return false;
              }
            },
          }
        : {};
      outcomes = await applyPlan(
        plan,
        byAddress,
        (terminal, labels) => client.call("terminal.label", { terminal, labels }),
        applyOptions,
      );
      // The audit is best-effort: a read-only home must not undo a label write.
      for (const outcome of outcomes) {
        if (outcome.skipped) continue;
        try {
          appendAudit(outcome);
        } catch (error) {
          auditErrors.push(error instanceof Error ? error.message : String(error));
        }
      }
    }

    const failed = outcomes.filter((outcome) => !outcome.ok);
    const written = outcomes.filter((outcome) => outcome.ok && !outcome.skipped);
    const skippedRace = outcomes.filter((outcome) => outcome.skipped);
    if (json) {
      printJson({
        dryRun: !apply,
        apply,
        only,
        force,
        ifMissing,
        summary: plan.summary,
        candidates,
        ...(apply
          ? {
              applied: written.map((outcome) => ({
                address: outcome.candidate.address,
                name: outcome.candidate.proposedName,
                from: outcome.candidate.currentName,
                source: outcome.candidate.source,
                ok: outcome.ok,
                error: outcome.error ?? null,
                labels: outcome.labels,
              })),
              skippedRace: skippedRace.map((outcome) => outcome.candidate.address),
              audit: auditPath(),
              auditErrors,
            }
          : {}),
      });
    } else {
      if (!quiet) {
        for (const candidate of candidates) process.stdout.write(`${describeCandidate(candidate)}\n`);
      }
      const summary = plan.summary;
      process.stdout.write(
        `\n${summary.terminals} terminal(s): ${summary.wouldLabel} to label, ` +
          `${summary.skippedExisting} with a name, ${summary.unchanged} unchanged, ${summary.noName} unnamed\n`,
      );
      if (!apply) {
        if (!quiet) process.stdout.write("dry run: no labels written (use --apply)\n");
      } else {
        const race = skippedRace.length > 0 ? ` (${skippedRace.length} named during run, left alone)` : "";
        process.stdout.write(
          `applied ${written.length}/${outcomes.length} label write(s)${race}; audit ${auditPath()}\n`,
        );
        for (const outcome of outcomes) {
          if (!outcome.ok) process.stderr.write(`failed ${outcome.candidate.address}: ${outcome.error}\n`);
        }
        for (const error of auditErrors) process.stderr.write(`audit warning: ${error}\n`);
      }
    }
    return failed.length > 0 ? EXIT_ERROR : EXIT_OK;
  } finally {
    client.close();
  }
}

function usage(line: string): number {
  process.stderr.write(`usage: ${line}\n`);
  return EXIT_USAGE;
}

/* ----------------------------------------------------------------- status */

async function commandStatus(parsed: Parsed): Promise<number> {
  const result = await withClient(parsed, (client) =>
    client.call("terminal.list", { all: parsed.flags.all === true }),
  );
  if (useJson(parsed)) {
    printJson(result);
    return EXIT_OK;
  }
  const terminals = result.terminals ?? [];
  if (terminals.length === 0) {
    process.stdout.write("no live terminals\n");
    return EXIT_OK;
  }
  const now = Date.now();
  printTable(
    ["ADDRESS", "NAME", "STATE", "AGE", "STATUS", "FOREGROUND", "LABELS"],
    terminals.map((terminal) => [
      terminal.address,
      truncate(terminalName(terminal) || "-", 34),
      terminal.state,
      ageFrom(terminal.created_ms, now),
      terminal.status?.state ?? "-",
      terminal.foreground?.name ?? "-",
      truncate(formatLabels(terminal.labels), 48),
    ]),
  );
  process.stdout.write(`\n${terminals.length} terminal(s)\n`);
  return EXIT_OK;
}

/* ------------------------------------------------------------------ watch */

async function commandWatch(parsed: Parsed): Promise<number> {
  const json = useJson(parsed);
  const client = await HcClient.connect();
  const filter: Record<string, unknown> = {};
  if (parsed.positionals[0]) filter.terminal = parsed.positionals[0];
  const labelFilters = flagStrings(parsed, "label");
  if (labelFilters.length > 0) filter.labels = parseLabels(labelFilters);

  const info = await client.call("events.subscribe", filter as MethodParams["events.subscribe"]);
  process.stderr.write(
    `watching ${info.terminals.length} terminal(s) from seq ${info.seq} (ctrl-c to stop)\n`,
  );

  const unsubscribe = await client.subscribe(
    "event",
    (_params, notification) => {
      if (json) {
        // One compact line per event, so `hx watch --json | jq` works.
        process.stdout.write(`${JSON.stringify(notification)}\n`);
        return;
      }
      const event = asEventNotification(notification);
      if (!event) return;
      const detail = JSON.stringify(event.params.data);
      process.stdout.write(`${event.params.seq}  ${event.params.type.padEnd(8)} ${event.params.terminal}  ${detail}\n`);
    },
    { ensure: false },
  );

  await new Promise<void>((resolve) => {
    const stop = () => resolve();
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
  unsubscribe();
  client.close();
  return EXIT_OK;
}

/* ------------------------------------------------------------------- main */

const HELP = `hx ${VERSION} - hc (herdr-core) plumbing

usage:
  hx doctor [--json]                  harness, hc binary, transport, server, session, cwd
  hx rpc <method> [json]              raw JSON-RPC call, pretty JSON
  hx fleet ls|spawn|get|read|send|keys|wait|kill|rm|label
  hx status [--json]                  compact table of live terminals
  hx watch [--json]                   stream events.subscribe, one line per event

global flags:
  --json                              machine-readable output
  --timeout <seconds>                 per-call timeout (rpc, fleet send/wait/spawn)

fleet spawn:
  hx fleet spawn --name <n> [--label k=v]... [--cwd <dir>] [--line "<shell>"] [--wait] [--parent <addr>|--no-parent]
  hx fleet spawn --name <n> [--label k=v]... -- <program> [args...]
`;

async function main(argv: string[]): Promise<number> {
  const parsed = parseArgv(argv);
  const [command] = parsed.positionals;
  const rest = { ...parsed, positionals: parsed.positionals.slice(1) };

  if (parsed.flags.version === true) {
    process.stdout.write(`hx ${VERSION}\n`);
    return EXIT_OK;
  }
  if (parsed.flags.help === true || command === "help") {
    process.stdout.write(HELP);
    return EXIT_OK;
  }
  if (command === undefined) {
    process.stdout.write(HELP);
    return EXIT_USAGE;
  }

  switch (command) {
    case "doctor":
      return commandDoctor(rest);
    case "rpc":
      return commandRpc(rest);
    case "fleet":
      return commandFleet(rest);
    case "status":
      return commandStatus(rest);
    case "watch":
      return commandWatch(rest);
    default:
      process.stderr.write(`unknown command: ${command}\n\n${HELP}`);
      return EXIT_USAGE;
  }
}

try {
  const code = await main(process.argv.slice(2));
  process.exitCode = code;
} catch (error) {
  if (error instanceof HcUnavailableError) {
    process.stderr.write(`hc unavailable: ${error.message}\n`);
    for (const attempt of error.attempts) {
      process.stderr.write(`  tried ${describeTransport(attempt.candidate)}: ${attempt.reason ?? "failed"}\n`);
    }
    process.exitCode = EXIT_ERROR;
  } else if (error instanceof HcRpcError) {
    process.stderr.write(`rpc error ${error.kind}: ${error.message}${error.hint ? ` (${error.hint})` : ""}\n`);
    process.exitCode = EXIT_ERROR;
  } else if (error instanceof HcTimeoutError) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = EXIT_ERROR;
  } else {
    process.stderr.write(`error: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = EXIT_ERROR;
  }
}

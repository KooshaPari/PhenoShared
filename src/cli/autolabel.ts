/**
 * `hx fleet autolabel` - propose and apply `name` labels for hc terminals.
 *
 * The only durable identity a resumed harness session leaves behind is
 * `--resume <session_id>` in the terminal's foreground argv. We turn that into
 * a display name from, in order: the session's `custom_title` in
 * `~/.kcode/session-metadata-v1.sqlite3`, the terminal's cleaned `title`, or
 * the animal segment of the session id itself. Everything here is pure except
 * the two leaf helpers that shell out to `python` (read-only sqlite) and that
 * append an audit line.
 */
import { appendFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, basename, join } from "node:path";

/** The subset of `Terminal` this feature reads; keeps tests dependency-free. */
export interface AutolabelTerminal {
  address: string;
  name?: string | null;
  title?: string | null;
  labels?: Record<string, string> | null;
  argv?: string[] | null;
  foreground?: { argv?: string[] | null } | null;
}

export type NameSource = "custom_title" | "title" | "animal";

export interface Candidate {
  address: string;
  session: string | null;
  currentName: string | null;
  proposedName: string | null;
  source: NameSource | null;
  /** One of the tags below; `label` is the only write-worthy one. */
  action: "label" | "skip-existing-name" | "unchanged" | "no-name";
}

export interface PlanOptions {
  /** Overwrite an existing non-empty `name`. */
  force?: boolean;
  /** Restrict to a single terminal address. */
  only?: string | null;
  /** session_id -> custom_title, already read from sqlite. */
  customTitles?: ReadonlyMap<string, string>;
}

export interface PlanSummary {
  terminals: number;
  wouldLabel: number;
  skippedExisting: number;
  unchanged: number;
  noName: number;
}

export interface Plan {
  candidates: Candidate[];
  summary: PlanSummary;
}

/* ------------------------------------------------------------ session ids */

const RESUME_LONG = "--resume";
const SESSION_ID_RE = /session_[A-Za-z0-9_-]+/;

/** `["kcode.exe","--resume","session_cat_1_abc"]` -> `session_cat_1_abc`. */
export function extractResumeSessionId(argv: readonly string[] | null | undefined): string | null {
  if (!argv) return null;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (arg === RESUME_LONG) {
      const next = argv[index + 1];
      if (next && !next.startsWith("-") && SESSION_ID_RE.test(next)) {
        return next.match(SESSION_ID_RE)![0];
      }
      continue;
    }
    if (arg.startsWith(`${RESUME_LONG}=`)) {
      const match = arg.slice(RESUME_LONG.length + 1).match(SESSION_ID_RE);
      if (match) return match[0];
    }
  }
  return null;
}

/** Foreground argv first, then the spawn argv, then a session id in the title. */
export function sessionIdOf(terminal: AutolabelTerminal): string | null {
  return (
    extractResumeSessionId(terminal.foreground?.argv) ??
    extractResumeSessionId(terminal.argv) ??
    terminal.title?.match(SESSION_ID_RE)?.[0] ??
    null
  );
}

/** `session_cat_1794_ab` -> `cat`. Numeric segments are not animal names. */
export function animalFromSessionId(sessionId: string | null | undefined): string | null {
  if (!sessionId) return null;
  const parts = sessionId.split("_");
  const animal = parts[1];
  if (!animal || /^\d+$/.test(animal)) return null;
  return animal;
}

/* --------------------------------------------------------------- cleaning */

/** Segments a ` · `-joined title uses for diff/status metrics. */
const METRIC_SEGMENT = /^(?:[+-]\d|work\s|last\s|~?\d+(?:\.\d+)?\s*[smhd]\b|\d+\s*[smh]\b)/i;
const EXECUTABLE_PATH = /(?:^[A-Za-z]:\\|\\|^\/)/;

/**
 * Strip a leading emoji/status glyph, stop at the first metric segment, and
 * reject titles that carry no usable name ("." and file paths are not names).
 * Executable paths collapse to their basename (`pwsh.exe` -> `pwsh`).
 */
export function cleanTitle(title: string | null | undefined): string | null {
  if (!title) return null;

  // Split first: ` · +2633 -290 · work ~1m` must not leak into a name even
  // when a leading "." glyph-strip would otherwise expose the metric.
  const kept: string[] = [];
  for (const segment of title.trim().split(/\s+·\s+/)) {
    if (METRIC_SEGMENT.test(segment.trim())) break;
    kept.push(segment.trim());
  }
  let text = kept.join(" · ").trim();
  // Leading glyphs, variation selectors and spacing are not part of the name.
  text = text.replace(/^[^\p{L}\p{N}]+/u, "");
  text = text.replace(/[…\s]+$/u, "").trim();
  if (!text) return null;

  if (EXECUTABLE_PATH.test(text) || /\.exe$/i.test(text)) {
    const leaf = basename(text.replace(/\\/g, "/"));
    text = leaf.replace(/\.exe$/i, "");
  }
  // A name must contain a letter or a digit, not punctuation alone.
  if (!/[\p{L}\p{N}]/u.test(text)) return null;
  return text;
}

/* ------------------------------------------------------------------ plan */

export function currentNameOf(terminal: AutolabelTerminal): string | null {
  const label = terminal.labels?.name;
  if (typeof label === "string" && label.trim()) return label.trim();
  if (typeof terminal.name === "string" && terminal.name.trim()) return terminal.name.trim();
  return null;
}

export function proposedNameFor(
  terminal: AutolabelTerminal,
  sessionId: string | null,
  customTitles: ReadonlyMap<string, string> | undefined,
): { name: string; source: NameSource } | null {
  const custom = sessionId ? customTitles?.get(sessionId)?.trim() : undefined;
  if (custom) return { name: custom, source: "custom_title" };
  const cleaned = cleanTitle(terminal.title);
  if (cleaned) return { name: cleaned, source: "title" };
  const animal = animalFromSessionId(sessionId);
  if (animal) return { name: animal, source: "animal" };
  return null;
}

export function planAutolabel(terminals: readonly AutolabelTerminal[], options: PlanOptions = {}): Plan {
  const { force = false, only = null, customTitles } = options;
  const candidates: Candidate[] = [];
  for (const terminal of terminals) {
    if (only && terminal.address !== only) continue;
    const session = sessionIdOf(terminal);
    const currentName = currentNameOf(terminal);
    const proposed = proposedNameFor(terminal, session, customTitles);

    const sessionLabel = terminal.labels?.session ?? null;
    // Idempotency: an identical name *and* session label means no write at all.
    const satisfied =
      currentName !== null &&
      proposed !== null &&
      currentName === proposed.name &&
      (session === null || sessionLabel === session);

    if (currentName && !force) {
      candidates.push({
        address: terminal.address,
        session,
        currentName,
        proposedName: proposed?.name ?? null,
        source: proposed?.source ?? null,
        action: satisfied ? "unchanged" : "skip-existing-name",
      });
      continue;
    }
    if (!proposed) {
      candidates.push({ address: terminal.address, session, currentName, proposedName: null, source: null, action: "no-name" });
      continue;
    }
    candidates.push({
      address: terminal.address,
      session,
      currentName,
      proposedName: proposed.name,
      source: proposed.source,
      action: satisfied ? "unchanged" : "label",
    });
  }
  const summary: PlanSummary = {
    terminals: candidates.length,
    wouldLabel: candidates.filter((candidate) => candidate.action === "label").length,
    skippedExisting: candidates.filter((candidate) => candidate.action === "skip-existing-name").length,
    unchanged: candidates.filter((candidate) => candidate.action === "unchanged").length,
    noName: candidates.filter((candidate) => candidate.action === "no-name").length,
  };
  return { candidates, summary };
}

/* ------------------------------------------------------------------ apply */

/** Every existing label kept, plus `name` and (when known) `session`. */
export function mergedLabels(terminal: AutolabelTerminal, candidate: Candidate): Record<string, string> {
  const merged: Record<string, string> = { ...(terminal.labels ?? {}) };
  if (candidate.proposedName !== null) merged.name = candidate.proposedName;
  if (candidate.session) merged.session = candidate.session;
  return merged;
}

export type LabelCall = (terminal: string, labels: Record<string, string>) => Promise<unknown>;

export interface ApplyOutcome {
  candidate: Candidate;
  labels: Record<string, string>;
  ok: boolean;
  error?: string;
}

/**
 * Apply only `label` candidates. A failure on one terminal is recorded and the
 * rest continue, so a single `name_taken` cannot strand the fleet half-labelled.
 */
export async function applyPlan(
  plan: Plan,
  terminalsByAddress: ReadonlyMap<string, AutolabelTerminal>,
  callLabel: LabelCall,
): Promise<ApplyOutcome[]> {
  const outcomes: ApplyOutcome[] = [];
  for (const candidate of plan.candidates) {
    if (candidate.action !== "label") continue;
    const terminal = terminalsByAddress.get(candidate.address);
    if (!terminal) continue;
    const labels = mergedLabels(terminal, candidate);
    try {
      await callLabel(candidate.address, labels);
      outcomes.push({ candidate, labels, ok: true });
    } catch (error) {
      outcomes.push({ candidate, labels, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return outcomes;
}

/* ----------------------------------------------------------------- sqlite */

const READ_TITLES_SCRIPT = [
  "import sys, json, sqlite3",
  'req = json.load(sys.stdin)',
  "out = {}",
  "try:",
  '    con = sqlite3.connect("file:" + req["db"].replace("\\\\", "/") + "?mode=ro", uri=True)',
  "    try:",
  '        q = "select session_id, custom_title from recent_sessions where session_id in (" + ",".join("?" * len(req["ids"])) + ")"',
  '        for sid, title in con.execute(q, req["ids"]):',
  "            if title and str(title).strip():",
  "                out[sid] = str(title).strip()",
  "    finally:",
  "        con.close()",
  "except Exception:",
  "    pass",
  "print(json.dumps(out))",
].join("\n");

export interface ReadTitlesOptions {
  dbPath?: string;
  pythonPath?: string;
  timeoutMs?: number;
}

/**
 * Read `custom_title` for the given session ids, without new dependencies.
 * Read-only URI, absent/unlocked/denied DBs degrade to an empty map; a missing
 * `python` degrades the same way (the caller falls back to titles and animals).
 */
export function readCustomTitles(
  sessionIds: readonly (string | null | undefined)[],
  options: ReadTitlesOptions = {},
): Map<string, string> {
  const ids = [...new Set(sessionIds.filter((id): id is string => Boolean(id)))];
  const result = new Map<string, string>();
  if (ids.length === 0) return result;

  const db = options.dbPath ?? process.env.HX_SESSION_DB ?? join(homedir(), ".kcode", "session-metadata-v1.sqlite3");
  const python = options.pythonPath ?? process.env.HX_PYTHON ?? "python";
  const payload = JSON.stringify({ db, ids });

  try {
    const proc = Bun.spawnSync([python, "-c", READ_TITLES_SCRIPT], {
      stdin: Buffer.from(payload, "utf8"),
      stdout: "pipe",
      stderr: "pipe",
      timeout: options.timeoutMs ?? 5000,
    });
    if (proc.exitCode !== 0) return result;
    const parsed = JSON.parse(proc.stdout.toString("utf8").trim() || "{}") as Record<string, unknown>;
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && value.trim()) result.set(key, value.trim());
    }
  } catch {
    return result;
  }
  return result;
}

/* ------------------------------------------------------------------ audit */

export interface AuditEntry {
  ts: string;
  address: string;
  session: string | null;
  from: string | null;
  to: string;
  source: NameSource | null;
  labels: Record<string, string>;
  ok: boolean;
  error?: string;
}

export function auditPath(stateDir = process.env.HX_AUTOLABEL_STATE_DIR ?? join(homedir(), ".kcode", "state")): string {
  return join(stateDir, "autolabel.jsonl");
}

/** Append one JSONL line per applied change; never touches the hc state. */
export function appendAudit(outcome: ApplyOutcome, file = auditPath()): void {
  const entry: AuditEntry = {
    ts: new Date().toISOString(),
    address: outcome.candidate.address,
    session: outcome.candidate.session,
    from: outcome.candidate.currentName,
    to: outcome.candidate.proposedName ?? "",
    source: outcome.candidate.source,
    labels: outcome.labels,
    ok: outcome.ok,
    ...(outcome.error ? { error: outcome.error } : {}),
  };
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify(entry)}\n`, "utf8");
}

/* ----------------------------------------------------------------- output */

/** Compact per-candidate line used by the human (non-JSON) report. */
export function describeCandidate(candidate: Candidate): string {
  const arrow = candidate.proposedName
    ? `${candidate.currentName ?? "-"} -> ${candidate.proposedName}`
    : `${candidate.currentName ?? "-"} -> (none)`;
  const source = candidate.source ? ` [${candidate.source}]` : "";
  return `${candidate.address.padEnd(7)} ${candidate.action.padEnd(18)} ${arrow}${source}`;
}

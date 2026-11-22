/**
 * `hx fleet autolabel` - propose and apply `name` labels for hc terminals.
 *
 * The only durable identity a resumed harness session leaves behind is
 * `--resume <session_id>` in the terminal's foreground argv. A display name is
 * chosen with this priority:
 *
 *   1. the session's `custom_title` in `~/.kcode/session-metadata-v1.sqlite3`
 *   2. the animal segment of the session id (`session_cat_...` -> `cat`)
 *   3. the terminal's cleaned `title`, if it survives the generic-name gate
 *
 * otherwise the terminal is skipped. Everything here is pure except the leaf
 * helpers that read sqlite (read-only), append the audit, and read it back.
 */
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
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
  /** Why a name was withheld, when `action` is `no-name`. */
  reason?: string;
}

export interface PlanOptions {
  /** Overwrite an existing non-empty `name`. */
  force?: boolean;
  /**
   * Only name terminals that have no name yet. Implies `force: false`; it can
   * never overwrite a name, even if `force` is also set. This is the mode the
   * periodic refresh task runs.
   */
  ifMissing?: boolean;
  /** Restrict the writes to a single terminal address. */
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

/** Longest base name. A collision suffix may extend it past this. */
export const MAX_NAME_LENGTH = 26;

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
/**
 * Only a *whole* string shaped like a path may collapse to its basename. A
 * sentence that merely contains `\` must keep its text; matching `\` anywhere
 * turned "... Read E:\koosh\Agents\sc" into the junk label `sc`.
 */
const EXECUTABLE_PATH = /^(?:[A-Za-z]:[\\/]|\\\\|\/)/;
/** Emoji, pictographs, skin-tone modifiers and joiners. */
const EMOJI = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]/gu;
/** Leading decoration (symbols/arrows), not punctuation that shapes a name. */
const LEADING_DECORATION = /^[\s\p{So}\p{Sk}•·]+/u;
/** Trailing punctuation left behind by truncation or stripping. */
const TRAILING_JUNK = /[\s.,;:!?…·|/\\\-–—]+$/u;
/** Repeated jcode-coded prefixes collapse to the payload. */
const JCODE_CODED = /^(?:jcode:c[:/])+(.+)$/i;

const stripEmoji = (text: string): string => text.replace(EMOJI, " ").replace(/\s+/g, " ").trim();

/**
 * Strip emoji, leading decoration and the ` · +N -M · work ~1m` tail. Never
 * truncates or gates; both happen later.
 */
export function stripDecorations(text: string | null | undefined): string | null {
  if (!text) return null;
  // Split first: a leading glyph-strip must not expose a metric segment.
  const kept: string[] = [];
  for (const segment of text.trim().split(/\s+·\s+/)) {
    if (METRIC_SEGMENT.test(segment.trim())) break;
    kept.push(segment.trim());
  }
  let out = stripEmoji(kept.join(" · ").trim());
  out = out.replace(LEADING_DECORATION, "");
  out = out.replace(TRAILING_JUNK, "").trim();
  return out || null;
}

/** Decorations, then executable paths to their leaf (`pwsh.exe` -> `pwsh`). */
export function cleanTitle(title: string | null | undefined): string | null {
  const text = stripDecorations(title);
  if (!text) return null;

  let out = text;
  if (EXECUTABLE_PATH.test(out) || /\.exe$/i.test(out)) {
    const leaf = basename(out.replace(/\\/g, "/"));
    out = leaf.replace(/\.exe$/i, "").trim();
    out = out.replace(TRAILING_JUNK, "").trim();
  }
  if (!/[\p{L}\p{N}]/u.test(out)) return null;
  return out || null;
}

/* ------------------------------------------------------------ gate + shape */

/**
 * Words that name an executable or a harness surface rather than a task. They
 * are never useful terminal names, however they were derived.
 */
const GENERIC_NAMES: ReadonlySet<string> = new Set([
  "pwsh",
  "powershell",
  "cmd",
  "bash",
  "sh",
  "shell",
  "jcode",
  "jcode:client",
  "kcode",
  "node",
  "python",
  "agent",
  "client",
  "terminal",
  "sc",
  // Single low-signal process/verb titles that displaced a real session name.
  "report",
  "diagnose",
  "build",
]);

/** `jcode:c:cat` and `jcode:c:jcode:c:t-rex` collapse to their payload. */
export function collapseJcodeCoded(name: string): string {
  let text = name.trim();
  for (let match = text.match(JCODE_CODED); match; match = text.match(JCODE_CODED)) {
    text = match[1]!.trim();
  }
  return text;
}

/**
 * The gate: reject reserved names (case-insensitively, ignoring `.exe`),
 * purely numeric names, names shorter than 3 characters, and names with no
 * letter. Returns a short reason when rejected, `null` when acceptable.
 */
export function gateReason(name: string): string | null {
  const trimmed = name.trim();
  const bare = trimmed.toLowerCase().replace(/\.exe$/, "");
  if (GENERIC_NAMES.has(bare)) return `generic:${bare}`;
  if (/^\d+$/.test(trimmed)) return "numeric";
  if (trimmed.length < 3) return "too-short";
  if (!/\p{L}/u.test(trimmed)) return "no-letters";
  return null;
}

/** Cut on a word boundary at or before `max`, then drop trailing punctuation. */
export function truncateName(text: string, max = MAX_NAME_LENGTH): string {
  let out = text.trim();
  if (out.length > max) {
    // A separator at the limit means the slice already ends a whole word.
    if (!/[\s,.:;·]/.test(out[max] ?? "")) {
      const head = out.slice(0, max);
      const space = head.lastIndexOf(" ");
      out = space >= 3 ? head.slice(0, space) : head;
    } else {
      out = out.slice(0, max);
    }
  }
  return out.replace(TRAILING_JUNK, "").trim();
}

/** The single normaliser for every name source: decorations, jcode, truncation. */
export function finalizeName(raw: string | null | undefined): string {
  const decorated = stripDecorations(raw);
  if (!decorated) return "";
  return truncateName(collapseJcodeCoded(decorated));
}

/* ------------------------------------------------------------------ plan */

export function currentNameOf(terminal: AutolabelTerminal): string | null {
  const label = terminal.labels?.name;
  if (typeof label === "string" && label.trim()) return label.trim();
  if (typeof terminal.name === "string" && terminal.name.trim()) return terminal.name.trim();
  return null;
}

/**
 * Repo segment of the `where` label (`Projects / Sloppa` -> `Sloppa`). Hex
 * `herdr.tab` ids carry no meaning and are deliberately ignored.
 */
export function repoSegmentOf(terminal: AutolabelTerminal): string | null {
  const where = terminal.labels?.where;
  if (!where) return null;
  const segment = where
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean)
    .pop();
  if (!segment) return null;
  const name = finalizeName(segment);
  return name && gateReason(name) === null ? name : null;
}

/**
 * `session_calf_...` in `MicroQ+reposcope` -> `calf · MicroQ+reposcope`. The
 * repo segment distinguishes two sessions of the same animal in different
 * projects; a same-project collision is still resolved by the address suffix.
 */
export function animalNameFor(terminal: AutolabelTerminal, sessionId: string | null): string | null {
  const base = finalizeName(animalFromSessionId(sessionId));
  if (!base || gateReason(base) !== null) return null;
  const repo = repoSegmentOf(terminal);
  if (!repo) return base;
  const withRepo = `${base} · ${repo}`;
  return gateReason(withRepo) === null ? withRepo : base;
}

export function proposedNameFor(
  terminal: AutolabelTerminal,
  sessionId: string | null,
  customTitles: ReadonlyMap<string, string> | undefined,
): { name: string; source: NameSource } | { name: null; source: null; reason: string } {
  const custom = sessionId ? customTitles?.get(sessionId) : undefined;
  const customName = finalizeName(custom ?? null);
  if (customName && gateReason(customName) === null) return { name: customName, source: "custom_title" };

  const animal = animalNameFor(terminal, sessionId);
  if (animal) return { name: animal, source: "animal" };

  const cleaned = cleanTitle(terminal.title);
  if (cleaned) {
    const name = finalizeName(cleaned);
    const reason = name ? gateReason(name) : "no-title";
    if (name && reason === null) return { name, source: "title" };
    return { name: null, source: null, reason: reason ?? "no-title" };
  }
  return { name: null, source: null, reason: "no-title" };
}

/**
 * The dedupe stem of an existing name: `cat · t1` on t1 counts as `cat`, so a
 * rerun of the dedupe lands back on the same name and reports `unchanged`.
 */
function occupancyStem(terminal: AutolabelTerminal, currentName: string | null): string | null {
  if (!currentName) return null;
  const suffix = ` · ${terminal.address}`;
  return currentName.endsWith(suffix) ? currentName.slice(0, -suffix.length) : currentName;
}

/**
 * Is `current` a name this plan would have written? A previous run may have
 * written a repo-qualified or address-suffixed variant, e.g.
 * `cat · Sloppa · t1` for the proposed stem `cat`.
 */
function sameAsWritten(current: string, proposed: string, address: string): boolean {
  const now = current.toLowerCase();
  const want = proposed.toLowerCase();
  if (now === want || now === `${want} · ${address.toLowerCase()}`) return true;
  // A prior repo qualifier plus this terminal's address suffix is still ours.
  return now.startsWith(`${want} · `) && now.endsWith(` · ${address.toLowerCase()}`);
}

export function planAutolabel(terminals: readonly AutolabelTerminal[], options: PlanOptions = {}): Plan {
  const { only = null, customTitles, ifMissing = false } = options;
  // `--if-missing` can never overwrite: it silently outranks `--force`.
  const force = ifMissing ? false : options.force === true;

  // Resolve every terminal, including out-of-scope ones: a name carried by an
  // unselected terminal is still taken, and must force a collision suffix.
  const resolved = terminals.map((terminal) => {
    const session = sessionIdOf(terminal);
    const currentName = currentNameOf(terminal);
    const proposed = proposedNameFor(terminal, session, customTitles);
    const occupying = currentName && !force ? occupancyStem(terminal, currentName) : proposed.name;
    return { terminal, session, currentName, proposed, occupying };
  });

  // Group identical stems so *every* duplicate gets ` · <address>`. Grouping
  // (rather than first-wins) keeps the result independent of listing order.
  const groups = new Map<string, number>();
  for (const item of resolved) {
    if (!item.occupying) continue;
    const key = item.occupying.toLowerCase();
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  const collides = (name: string | null): boolean =>
    name !== null && (groups.get(name.toLowerCase()) ?? 0) > 1;

  const candidates: Candidate[] = [];
  for (const { terminal, session, currentName, proposed } of resolved) {
    if (only && terminal.address !== only) continue;

    let proposedName = proposed.name;
    if (collides(proposedName)) proposedName = `${proposedName} · ${terminal.address}`;

    const sessionLabel = terminal.labels?.session ?? null;
    // An identical name *and* session label means no write at all.
    const satisfied =
      currentName !== null &&
      proposedName !== null &&
      sameAsWritten(currentName, proposedName, terminal.address) &&
      (session === null || sessionLabel === session);

    // An existing name is kept (and reported as such) even when the terminal
    // has no usable proposal at all; the label is never touched.
    if (currentName && !force) {
      candidates.push({
        address: terminal.address,
        session,
        currentName,
        proposedName,
        source: proposed.source,
        action: satisfied ? "unchanged" : "skip-existing-name",
        ...(proposed.name === null ? { reason: proposed.reason } : {}),
      });
      continue;
    }
    if (proposedName === null) {
      candidates.push({
        address: terminal.address,
        session,
        currentName,
        proposedName: null,
        source: null,
        action: "no-name",
        reason: "reason" in proposed ? proposed.reason : "no-name",
      });
      continue;
    }
    candidates.push({
      address: terminal.address,
      session,
      currentName,
      proposedName,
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
  /**
   * Set when a pre-write re-check found the terminal had gained a name since
   * the plan was built (a human named it, or another run did). No write was
   * issued; the candidate is not audited.
   */
  skipped?: "named-in-race";
}

export interface ApplyOptions {
  /**
   * Re-read the terminal immediately before writing. Returning false skips the
   * write, so `--if-missing` can never clobber a name that appeared after the
   * initial listing. A failed re-check is treated as false: no write.
   */
  confirmMissing?: (address: string) => Promise<boolean>;
}

/**
 * Apply only `label` candidates. A failure on one terminal is recorded and the
 * rest continue, so a single `name_taken` cannot strand the fleet half-labelled.
 */
export async function applyPlan(
  plan: Plan,
  terminalsByAddress: ReadonlyMap<string, AutolabelTerminal>,
  callLabel: LabelCall,
  options: ApplyOptions = {},
): Promise<ApplyOutcome[]> {
  const outcomes: ApplyOutcome[] = [];
  for (const candidate of plan.candidates) {
    if (candidate.action !== "label") continue;
    const terminal = terminalsByAddress.get(candidate.address);
    if (!terminal) continue;
    const labels = mergedLabels(terminal, candidate);
    try {
      if (options.confirmMissing) {
        const stillMissing = await options.confirmMissing(candidate.address);
        if (!stillMissing) {
          outcomes.push({ candidate, labels, ok: true, skipped: "named-in-race" });
          continue;
        }
      }
      await callLabel(candidate.address, labels);
      outcomes.push({ candidate, labels, ok: true });
    } catch (error) {
      outcomes.push({ candidate, labels, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return outcomes;
}

/* ----------------------------------------------------------------- revert */

export interface RevertCandidate {
  address: string;
  session: string | null;
  currentName: string;
  recordedName: string;
  labels: Record<string, string>;
  action: "revert" | "skip-missing" | "skip-renamed" | "skip-no-audit";
  reason?: string;
}

/**
 * Revert only names this tool set, per the audit ledger. The latest successful
 * entry per address decides ownership; a name a human has since changed, or a
 * name that is already gone, is left alone. A `revert` record releases
 * ownership so a second revert is a no-op.
 */
export function planRevert(
  terminals: readonly AutolabelTerminal[],
  records: readonly AuditEntry[],
  options: { only?: string | null } = {},
): RevertCandidate[] {
  const latest = new Map<string, AuditEntry>();
  for (const record of records) {
    if (!record.ok || !record.address) continue;
    latest.set(record.address, record);
  }

  const out: RevertCandidate[] = [];
  for (const terminal of terminals) {
    if (options.only && terminal.address !== options.only) continue;
    const currentName = currentNameOf(terminal);
    const record = latest.get(terminal.address);
    const base = { address: terminal.address, session: sessionIdOf(terminal), currentName: currentName ?? "" };

    if (!record || record.kind === "revert" || !record.to) {
      out.push({ ...base, recordedName: record?.to ?? "", labels: {}, action: "skip-no-audit", reason: "not-autolabel-set" });
      continue;
    }
    if (!currentName) {
      out.push({ ...base, recordedName: record.to, labels: {}, action: "skip-missing", reason: "name-already-absent" });
      continue;
    }
    if (currentName !== record.to) {
      out.push({
        ...base,
        recordedName: record.to,
        labels: {},
        action: "skip-renamed",
        reason: `name-changed-since:${currentName}`,
      });
      continue;
    }
    // An empty `name` clears the label while every other label survives.
    out.push({ ...base, recordedName: record.to, labels: { ...(terminal.labels ?? {}), name: "" }, action: "revert" });
  }
  return out;
}

export interface RevertOutcome {
  candidate: RevertCandidate;
  ok: boolean;
  error?: string;
}

export async function applyRevert(
  plan: readonly RevertCandidate[],
  callLabel: LabelCall,
): Promise<RevertOutcome[]> {
  const outcomes: RevertOutcome[] = [];
  for (const candidate of plan) {
    if (candidate.action !== "revert") continue;
    try {
      await callLabel(candidate.address, candidate.labels);
      outcomes.push({ candidate, ok: true });
    } catch (error) {
      outcomes.push({ candidate, ok: false, error: error instanceof Error ? error.message : String(error) });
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
 * Read-only URI; absent/unlocked/denied DBs degrade to an empty map, as does a
 * missing `python`. The caller then falls back to animals and titles.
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
  /** `label` (default) or `revert`; a revert releases autolabel ownership. */
  kind?: "label" | "revert";
}

export function auditPath(stateDir = process.env.HX_AUTOLABEL_STATE_DIR ?? join(homedir(), ".kcode", "state")): string {
  return join(stateDir, "autolabel.jsonl");
}

/** Append one JSONL line per applied change; never touches the hc state. */
export function appendAudit(outcome: ApplyOutcome, file = auditPath()): void {
  appendAuditEntry(
    {
      ts: new Date().toISOString(),
      address: outcome.candidate.address,
      session: outcome.candidate.session,
      from: outcome.candidate.currentName,
      to: outcome.candidate.proposedName ?? "",
      source: outcome.candidate.source,
      labels: outcome.labels,
      ok: outcome.ok,
      ...(outcome.error ? { error: outcome.error } : {}),
    },
    file,
  );
}

export function appendAuditEntry(entry: AuditEntry, file = auditPath()): void {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify(entry)}\n`, "utf8");
}

/** Append a revert record so the reverted name is no longer autolabel-owned. */
export function appendRevertAudit(outcome: RevertOutcome, file = auditPath()): void {
  appendAuditEntry(
    {
      ts: new Date().toISOString(),
      address: outcome.candidate.address,
      session: outcome.candidate.session,
      from: outcome.candidate.currentName,
      to: "",
      source: null,
      labels: outcome.candidate.labels,
      ok: outcome.ok,
      kind: "revert",
      ...(outcome.error ? { error: outcome.error } : {}),
    },
    file,
  );
}

/** Every parseable audit line, oldest first. A missing log is empty. */
export function readAudit(file = auditPath()): AuditEntry[] {
  let raw: string;
  try {
    raw = readFileSync(file, "utf8");
  } catch {
    return [];
  }
  const entries: AuditEntry[] = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const parsed = JSON.parse(line) as AuditEntry;
      if (parsed && typeof parsed.address === "string") entries.push(parsed);
    } catch {
      // A torn last line must not break a revert.
    }
  }
  return entries;
}

/* ----------------------------------------------------------------- output */

/** Compact per-candidate line used by the human (non-JSON) report. */
export function describeCandidate(candidate: Candidate): string {
  const arrow = candidate.proposedName
    ? `${candidate.currentName ?? "-"} -> ${candidate.proposedName}`
    : `${candidate.currentName ?? "-"} -> (none${candidate.reason ? `: ${candidate.reason}` : ""})`;
  const source = candidate.source ? ` [${candidate.source}]` : "";
  return `${candidate.address.padEnd(7)} ${candidate.action.padEnd(18)} ${arrow}${source}`;
}

/** Compact per-candidate line used by the revert report. */
export function describeRevert(candidate: RevertCandidate): string {
  const target = candidate.action === "revert" ? `${candidate.recordedName} -> (remove)` : `(${candidate.action})`;
  const reason = candidate.reason ? ` ${candidate.reason}` : "";
  return `${candidate.address.padEnd(7)} ${candidate.action.padEnd(12)} ${target}${reason}`;
}

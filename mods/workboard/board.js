// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// workboard: the pure half. No imports, so the mod (QuickJS, via main.js) and
// the node tests (test/board.test.mjs) run this exact source: every decision
// the board makes is here, and main.js only turns these results into elements.
//
// Read-only by construction: nothing in this file reads a file, runs a program,
// or writes anything. A board is one JSON value in, one derived value out.

/** The fixture contract this reads. Anything else is a problem, not a guess. */
export const SCHEMA = "workboard/1";

// The contract, as types. They are the reason a caller can be checked against
// this module at all: `tsc --noEmit` under the jsconfig the shell generates.
/**
 * @typedef {"PASS"|"FAIL"|"UNKNOWN"|"NOT_RUN"|"STALE"|"BLOCKED"|"N/A"} Verdict
 * @typedef {{verdict?: string, cmd?: string, evidence?: string, observed_at?: string}} MachineCell
 * @typedef {{verified_by_machine?: boolean, claim?: string, evidence_ref?: string}} AgentCell
 * @typedef {{attested?: boolean, actor?: string, at?: string, statement?: string}} HumanCell
 * @typedef {{machine?: MachineCell, agent?: AgentCell, human?: HumanCell}} Cells
 * @typedef {{kind?: string, ref?: string}} SourceRef
 * @typedef {{id?: string, title?: string, lane?: string, credential_ref?: string, source?: SourceRef, cells?: Cells}} Card
 * @typedef {{id?: string, label?: string, verdict?: string, observed_at?: string, stale_after_s?: number, evidence?: string, age_s?: number|null}} Source
 * @typedef {{schema?: string, title?: string, generated_at_utc?: string, lanes?: unknown[], sources?: Source[], cards?: Card[]}} Board
 */

/** Where a card sits. Each lane is reached from the cells alone; there is no
 *  sixth "inbox" lane, because a card with no machine verdict is already
 *  `machine_check`. Order is display order. */
export const LANES = [
  { id: "blocked", title: "Blocked" },
  { id: "machine_check", title: "Machine check" },
  { id: "agent_check", title: "Agent check" },
  { id: "human_attest", title: "Human attest" },
  { id: "done", title: "Done" },
];

/** One cited observation per cell. A missing or unreadable verdict is UNKNOWN,
 *  never PASS. */
const VERDICTS = new Set(["PASS", "FAIL", "UNKNOWN", "NOT_RUN", "STALE", "BLOCKED", "N/A"]);

/** Credentials belong in a reference, never in a board. This is the last line
 *  of defence for evidence text that arrives from a program's output. */
const SECRET =
  /(sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[bpar]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\bBearer\s+[A-Za-z0-9._-]{16,})/g;

/**
 * Replaces anything that looks like a credential value with `<redacted>`.
 * @param {any} text
 * @returns {string}
 */
export function redact(text) {
  return typeof text === "string" ? text.replace(SECRET, "<redacted>") : text;
}

/**
 * Redaction for a whole board, applied once on the way in, so that everything
 * the view can reach is already clean and no renderer has to remember.
 * @param {any} value
 * @param {number} [depth]
 * @returns {any}
 */
export function redactDeep(value, depth = 0) {
  if (typeof value === "string") return redact(value);
  if (value === null || typeof value !== "object" || depth > 6) return value;
  if (Array.isArray(value)) return value.map((entry) => redactDeep(entry, depth + 1));
  /** @type {Record<string, any>} */
  const out = {};
  for (const [key, entry] of Object.entries(value)) out[key] = redactDeep(entry, depth + 1);
  return out;
}

/**
 * The machine cell's verdict, defaulted to UNKNOWN.
 * @param {Card} [card]
 * @returns {string}
 */
export function machineVerdict(card) {
  const verdict = card?.cells?.machine?.verdict;
  return VERDICTS.has(verdict) ? verdict : "UNKNOWN";
}

/**
 * True only when a machine re-check confirmed the agent's claim. An agent
 * saying "done" without one is a claim, not a result.
 * @param {Card} [card]
 */
export function agentVerified(card) {
  return card?.cells?.agent?.verified_by_machine === true;
}

/**
 * True only when a person clicked that they did it.
 * @param {Card} [card]
 */
export function humanAttested(card) {
  return card?.cells?.human?.attested === true;
}

/**
 * The lane a card is in, from its cells only.
 *
 * Precedence, and why: a failed machine check can never be talked past, so a
 * human attestation does not move a FAIL card out of `blocked`; an unverified
 * agent claim is not a result, so a human attestation does not move a card past
 * `agent_check` either. Attestation is the last gate, never a bypass.
 * @param {Card} [card]
 */
export function laneOf(card) {
  const machine = machineVerdict(card);
  if (machine === "FAIL" || machine === "BLOCKED") return "blocked";
  if (machine !== "PASS") return "machine_check";
  if (!agentVerified(card)) return "agent_check";
  if (!humanAttested(card)) return "human_attest";
  return "done";
}

/**
 * "m PASS · a unverified · h attested", for a card's second line.
 * @param {Card} [card]
 */
export function cellSummary(card) {
  const machine = machineVerdict(card);
  const agent = agentVerified(card) ? "verified" : "unverified";
  const human = humanAttested(card) ? "attested" : "none";
  return `m ${machine} · a ${agent} · h ${human}`;
}

/**
 * The evidence a card's panel shows: references and verdicts, never a value.
 * @param {Card} [card]
 */
export function evidenceText(card) {
  const machine = card?.cells?.machine ?? {};
  const agent = card?.cells?.agent ?? {};
  const human = card?.cells?.human ?? {};
  /** @param {string} label @param {unknown} value */
  const line = (label, value) => `${label}: ${value ?? "—"}`;
  return [
    `${card?.id ?? "?"}  ${redact(card?.title ?? "")}`,
    `lane: ${laneOf(card)}`,
    line("source", redact(card?.source?.kind) + (card?.source?.ref ? ` (${redact(card.source.ref)})` : "")),
    line("machine", redact(machine.verdict) ?? "UNKNOWN"),
    line("  command", redact(machine.cmd)),
    line("  evidence", redact(machine.evidence)),
    line("  observed", machine.observed_at),
    line("agent", agentVerified(card) ? "verified by a machine re-check" : "unverified claim"),
    line("  claim", redact(agent.claim)),
    line("  evidence", redact(agent.evidence_ref)),
    line("human", humanAttested(card) ? "attested" : "not attested"),
    line("  by", human.actor),
    line("  at", human.at),
    line("  note", redact(human.statement)),
    line("secret", redact(card?.credential_ref) ?? "no credential needed"),
  ]
    .filter((entry) => !entry.endsWith(": —") && !entry.endsWith(": null") && !entry.endsWith(": undefined"))
    .join("\n");
}

/**
 * Every reason this board should not be trusted, as sentences. An empty list is
 * the only clean answer: anything else is displayed, not swallowed.
 * @param {any} board
 * @returns {string[]}
 */
export function problems(board) {
  const found = [];
  if (!board || typeof board !== "object") return ["the board file is not a JSON object"];
  if (board.schema !== SCHEMA) found.push(`schema is ${JSON.stringify(board.schema ?? null)}, expected ${SCHEMA}`);
  const cards = board.cards;
  if (!Array.isArray(cards)) return [...found, "cards is not a list"];
  const seen = new Set();
  for (const [index, card] of cards.entries()) {
    const id = card?.id ?? `#${index}`;
    if (typeof card?.id !== "string" || !card.id) found.push(`card ${index} has no id`);
    if (seen.has(id)) found.push(`card id ${id} is used twice`);
    seen.add(id);
    if (typeof card?.title !== "string" || !card.title) found.push(`card ${id} has no title`);
    if (!card?.cells || typeof card.cells !== "object") found.push(`card ${id} has no cells`);
    else if (!VERDICTS.has(card.cells.machine?.verdict))
      found.push(`card ${id} has no machine verdict; the machine check would read UNKNOWN`);
    const derived = laneOf(card);
    // A lane in the file is a claim about the cells; the cells decide.
    if (card?.lane !== undefined && card.lane !== derived)
      found.push(`card ${id} says lane ${JSON.stringify(card.lane)}, but its cells put it in ${derived}`);
  }
  if (board.lanes !== undefined && !Array.isArray(board.lanes)) found.push("lanes is not a list");
  return found;
}

/**
 * A source's cell: a verdict and how old the observation is. A PASS nobody has
 * re-checked inside `stale_after_s` is STALE, not PASS.
 * @param {any} source
 * @param {number} nowMs
 */
export function sourceCell(source, nowMs) {
  const verdict = VERDICTS.has(source?.verdict) ? source.verdict : "UNKNOWN";
  const at = Date.parse(source?.observed_at ?? "");
  if (!Number.isFinite(at)) return { ...source, verdict: "UNKNOWN", age_s: null };
  const age = Math.max(0, Math.round((nowMs - at) / 1000));
  const limit = Number.isFinite(source?.stale_after_s) ? source.stale_after_s : 900;
  return { ...source, verdict: verdict === "PASS" && age > limit ? "STALE" : verdict, age_s: age };
}

/**
 * An age a panel can print without arithmetic: "8s", "4m", "3h", "2d".
 * @param {number|null} seconds
 */
export function ageText(seconds) {
  if (!Number.isFinite(seconds)) return "no stamp";
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
  return `${Math.round(seconds / 86400)}d`;
}

/**
 * The whole derived board: lanes of cards, counts, source cells, problems.
 * @param {any} board
 * @param {number} nowMs
 */
export function summarize(board, nowMs) {
  const cards = (Array.isArray(board?.cards) ? board.cards : []).map((/** @type {Card} */ card) =>
    redactDeep(card),
  );
  const found = problems(board).map((problem) => redact(problem));
  const lanes = LANES.map((lane) => ({
    ...lane,
    cards: cards.filter((/** @type {Card} */ card) => laneOf(card) === lane.id),
  }));
  const sources = (Array.isArray(board?.sources) ? board.sources : []).map(
    (/** @type {any} */ source) => sourceCell(redactDeep(source), nowMs),
  );
  return {
    title: typeof board?.title === "string" ? redact(board.title) : "Workboard",
    generated: board?.generated_at_utc ?? null,
    lanes,
    sources,
    problems: found,
    total: cards.length,
    at: nowMs,
  };
}

/**
 * One card, as one deterministic line. Two runs must agree byte for byte;
 * that is what makes a render snapshot worth comparing.
 * @param {Card} [card]
 */
export function describe(card) {
  return `${card?.id ?? "?"} | ${laneOf(card)} | ${cellSummary(card)} | ${redact(card?.title ?? "")}`;
}

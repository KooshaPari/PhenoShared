// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// handoff: the pure half. No imports, so the mod (QuickJS, via main.js) and the
// node tests run this exact source. Every decision a guided handoff makes is
// here; main.js only turns these results into elements.
//
// A handoff is a typed form, three cells, and an append-only event log. Nothing
// in this file reads a file, runs a program, writes anything, or reaches the
// network, and there is no stage in which the handoff is delivered: `ready` is
// the last state this slice can reach.

/** The fixture contract this reads. */
export const SCHEMA = "handoff/1";

/** What a `ready` handoff would say about delivery. It never says anything else. */
export const DELIVERY = "not delivered (fixture only)";

/**
 * The contract, as types. They are the reason a caller can be checked at all.
 * @typedef {"draft"|"blocked"|"machine_check"|"agent_check"|"human_attest"|"ready"} Stage
 * @typedef {"PASS"|"FAIL"|"BLOCKED"|"STALE"|"UNKNOWN"|"NOT_RUN"|"N/A"} Verdict
 * @typedef {"handoff.opened"|"form.set"|"cell.set"|"handoff.ready"|"handoff.reset"} EventKind
 * @typedef {"applied"|"duplicate:same-id"|"duplicate:already-ready"|"rejected:not-ready"|"rejected:unknown-kind"|"rejected:unknown-field"|"rejected:unknown-cell"|"rejected:bad-value"} Outcome
 * @typedef {{id: string, kind: string, at: number, payload: any}} HandoffEvent
 * @typedef {{field: string, code: string, message: string}} Problem
 * @typedef {{ok: boolean, values: Record<string, string>, problems: Problem[]}} Validation
 * @typedef {{verdict: Verdict, evidence: string}} MachineCell
 * @typedef {{confirmed: boolean, evidence: string}} AgentCell
 * @typedef {{attested: boolean, by: string, note: string}} HumanCell
 * @typedef {{machine: MachineCell, agent: AgentCell, human: HumanCell}} Cells
 * @typedef {object} Ledger
 * @property {string} title
 * @property {Record<string, string>} fields the raw values, as typed; a rejected value never lands here
 * @property {Cells} cells
 * @property {HandoffEvent[]} events append-only, accepted events only
 * @property {string[]} seen ids already applied, which is what makes a replay idempotent
 * @property {string|null} first the first event ever accepted; survives a reset
 * @property {string|null} last the most recent accepted event
 * @property {string|null} ready the id of the single accepted `handoff.ready`
 * @property {string} lastOutcome what the last `applyEvent` did, rejections included
 */

/** Every stage this module can report. `delivered` is not one of them, and a
 *  test asserts that rather than a comment promising it. */
export const STAGES = ["draft", "blocked", "machine_check", "agent_check", "human_attest", "ready"];

/** A missing verdict is UNKNOWN, never PASS. STALE is not a PASS either. */
const VERDICTS = ["PASS", "FAIL", "BLOCKED", "STALE", "UNKNOWN", "NOT_RUN", "N/A"];

/** The form. `pattern` is a rule, not a hint: a value that misses it is a
 *  problem and does not reach `values`, so nothing downstream can see it. */
/** @type {any[]} */
export const FIELDS = [
  {
    name: "title",
    kind: "text",
    label: "Title",
    hint: "what is being handed off",
    required: true,
    min: 3,
    max: 80,
  },
  {
    name: "repo",
    kind: "text",
    label: "Repo",
    hint: "owner/name",
    required: true,
    pattern: /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/,
    patternHint: "owner/name",
  },
  {
    name: "intent",
    kind: "enum",
    label: "Intent",
    hint: "what the next agent is being asked to do",
    required: true,
    options: ["implement", "verify", "recon", "fix"],
  },
  {
    name: "command",
    kind: "text",
    label: "Check command",
    hint: "the exact command a machine runs to prove it",
    required: true,
    min: 1,
    max: 200,
  },
  {
    name: "expected",
    kind: "text",
    label: "Expected",
    hint: "optional: what that command should print",
    required: false,
    max: 120,
  },
];

/** Credentials belong in a reference, never in a handoff. */
const SECRET =
  /(sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[bpar]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\bBearer\s+[A-Za-z0-9._-]{16,})/g;

/**
 * Replaces anything that looks like a credential value with `<redacted>`.
 * @param {any} text
 * @returns {string}
 */
export function redact(text) {
  return typeof text === "string" ? text.replace(SECRET, "<redacted>") : String(text ?? "");
}

/**
 * The field spec for a name, or null. A caller cannot add a field by naming it.
 * @param {any} name
 * @returns {any}
 */
export function fieldNamed(name) {
  return FIELDS.find((f) => f.name === name) ?? null;
}

/**
 * Validates raw form input. Order is the form's order, so the first problem a
 * human sees is the topmost one. Nothing is coerced: a field that fails is
 * reported and left out of `values`, never trimmed into shape.
 * @param {Record<string, string>} raw
 * @returns {Validation}
 */
export function validate(raw) {
  /** @type {Record<string, string>} */ const values = {};
  /** @type {Problem[]} */ const problems = [];
  for (const f of FIELDS) {
    const given = raw ? raw[f.name] : null;
    const value = typeof given === "string" ? given.trim() : "";
    if (!value) {
      if (f.required) problems.push({ field: f.name, code: "required", message: `${f.label} is required.` });
      continue;
    }
    if (f.min !== undefined && value.length < f.min) {
      problems.push({ field: f.name, code: "too_short", message: `${f.label} needs at least ${f.min} characters.` });
      continue;
    }
    if (f.max !== undefined && value.length > f.max) {
      problems.push({ field: f.name, code: "too_long", message: `${f.label} is limited to ${f.max} characters.` });
      continue;
    }
    if (f.kind === "enum" && !f.options.includes(value)) {
      problems.push({ field: f.name, code: "not-an-option", message: `${f.label} must be one of ${f.options.join(", ")}.` });
      continue;
    }
    if (f.pattern && !f.pattern.test(value)) {
      problems.push({ field: f.name, code: "pattern", message: `${f.label} must look like ${f.patternHint}.` });
      continue;
    }
    values[f.name] = value;
  }
  return { ok: problems.length === 0, values, problems };
}

/** Three empty cells. A function, so two ledgers never share one object. */
/** @returns {Cells} */
export function emptyCells() {
  return {
    machine: { verdict: "UNKNOWN", evidence: "" },
    agent: { confirmed: false, evidence: "" },
    human: { attested: false, by: "", note: "" },
  };
}

/**
 * The whole state machine. Two rules carry it, and both are the ones a helpful
 * screen gets wrong:
 *   1. a failed machine check blocks, even when the human attested;
 *   2. an attestation never moves past an unconfirmed agent claim.
 * @param {Record<string, string>} raw
 * @param {Cells} cells
 * @returns {{stage: Stage, form: Validation}}
 */
export function stageOf(raw, cells) {
  const form = validate(raw);
  if (!form.ok) return { stage: "draft", form };
  const verdict = cells?.machine?.verdict;
  if (verdict === "PASS") {
    if (!cells?.agent?.confirmed) return { stage: "agent_check", form };
    if (!cells?.human?.attested) return { stage: "human_attest", form };
    return { stage: "ready", form };
  }
  if (verdict === "FAIL" || verdict === "BLOCKED" || verdict === "STALE") return { stage: "blocked", form };
  return { stage: "machine_check", form };
}

/** One line saying what the stage is waiting on, and on whom. */
/** @param {Stage} stage */
export function stageNote(stage) {
  switch (stage) {
    case "draft": return "the form is not yet valid";
    case "blocked": return "a machine check failed; no attestation unblocks it";
    case "machine_check": return "waiting on a machine verdict (only PASS advances)";
    case "agent_check": return "waiting on an agent claim a machine confirmed";
    case "human_attest": return "waiting on a human attestation";
    case "ready": return `ready, and ${DELIVERY}`;
    default: return "unknown stage";
  }
}

/** A ledger with no events. The only way to start one. */
/** @returns {Ledger} */
export function blank() {
  return {
    title: "",
    fields: {},
    cells: emptyCells(),
    events: [],
    seen: [],
    first: null,
    last: null,
    ready: null,
    lastOutcome: "applied",
  };
}

/**
 * The id the next accepted event would take. Rejected events consume no id, so
 * a rejection cannot make two records disagree about what came when.
 * @param {Ledger} ledger
 * @returns {string}
 */
export function nextId(ledger) {
  return `ev-${String(ledger.events.length + 1).padStart(4, "0")}`;
}

/**
 * Builds the record for the next event. `at` is passed in rather than read, so
 * a test can replay a fixture and get the same ledger twice.
 * @param {Ledger} ledger
 * @param {string} kind
 * @param {any} payload
 * @param {number} at
 * @returns {HandoffEvent}
 */
export function event(ledger, kind, payload, at) {
  return { id: nextId(ledger), kind, at, payload };
}

/**
 * Applies one event. Idempotency is the return value's *identity*: a duplicate
 * hands back the very object it was given, so a caller cannot observe a second
 * application even by accident.
 * @param {Ledger} ledger
 * @param {HandoffEvent} ev
 * @returns {{ledger: Ledger, outcome: Outcome}}
 */
export function applyEvent(ledger, ev) {
  /** @type {(patch: Partial<Ledger>) => Ledger} */
  const accepted = (patch) => ({
    ...ledger,
    ...patch,
    events: [...ledger.events, ev],
    seen: [...ledger.seen, ev.id],
    // The first record is set once and never again: a reset appends, so a
    // ledger's first event is the same fact for as long as the ledger exists.
    first: ledger.first ?? ev.id,
    last: ev.id,
    lastOutcome: "applied",
  });
  const reject = (/** @type {Outcome} */ outcome) => ({ ledger, outcome });

  if (!ev || typeof ev.id !== "string" || !ev.id) return reject("rejected:unknown-kind");
  if (ledger.seen.includes(ev.id)) return reject("duplicate:same-id");

  switch (ev.kind) {
    case "handoff.opened":
      return { ledger: accepted({ title: String(ev.payload?.title ?? "") }), outcome: "applied" };

    case "form.set": {
      const spec = fieldNamed(ev.payload?.field);
      if (!spec) return reject("rejected:unknown-field");
      const value = typeof ev.payload?.value === "string" ? ev.payload.value : "";
      return { ledger: accepted({ fields: { ...ledger.fields, [spec.name]: value } }), outcome: "applied" };
    }

    case "cell.set": {
      const cell = ev.payload?.cell;
      const field = ev.payload?.field;
      const value = ev.payload?.value;
      const cells = ledger.cells;
      if (cell === "machine" && field === "verdict") {
        if (!VERDICTS.includes(String(value))) return reject("rejected:bad-value");
        return { ledger: accepted({ cells: { ...cells, machine: { ...cells.machine, verdict: /** @type {Verdict} */ (value) } } }), outcome: "applied" };
      }
      if (cell === "machine" && field === "evidence") {
        return { ledger: accepted({ cells: { ...cells, machine: { ...cells.machine, evidence: redact(value) } } }), outcome: "applied" };
      }
      if (cell === "agent" && field === "confirmed") {
        if (typeof value !== "boolean") return reject("rejected:bad-value");
        return { ledger: accepted({ cells: { ...cells, agent: { ...cells.agent, confirmed: value } } }), outcome: "applied" };
      }
      if (cell === "agent" && field === "evidence") {
        return { ledger: accepted({ cells: { ...cells, agent: { ...cells.agent, evidence: redact(value) } } }), outcome: "applied" };
      }
      if (cell === "human" && field === "attested") {
        if (typeof value !== "boolean") return reject("rejected:bad-value");
        return { ledger: accepted({ cells: { ...cells, human: { ...cells.human, attested: value } } }), outcome: "applied" };
      }
      if (cell === "human" && field === "note") {
        return { ledger: accepted({ cells: { ...cells, human: { ...cells.human, note: redact(value) } } }), outcome: "applied" };
      }
      if (cell === "human" && field === "by") {
        return { ledger: accepted({ cells: { ...cells, human: { ...cells.human, by: redact(value) } } }), outcome: "applied" };
      }
      if (cell !== "machine" && cell !== "agent" && cell !== "human") return reject("rejected:unknown-cell");
      return reject("rejected:unknown-field");
    }

    // The terminal record. It is accepted once, and only from `ready`: a second
    // ready, with an id of its own, is `duplicate:already-ready` and changes
    // nothing, which is what makes the last event idempotent as well.
    case "handoff.ready": {
      if (ledger.ready !== null) return reject("duplicate:already-ready");
      if (stageOf(ledger.fields, ledger.cells).stage !== "ready") return reject("rejected:not-ready");
      return { ledger: accepted({ ready: ev.id }), outcome: "applied" };
    }

    // Append-only, so a reset is a record too: `first` survives it, `last`
    // moves, and `ready` is cleared so the handoff can be prepared again.
    case "handoff.reset":
      return {
        ledger: accepted({
          fields: {},
          cells: emptyCells(),
          ready: null,
          title: String(ev.payload?.title ?? ledger.title),
        }),
        outcome: "applied",
      };

    default:
      return reject("rejected:unknown-kind");
  }
}

/**
 * Folds a log onto a ledger. Applying the same log twice must produce the same
 * ledger; the tests assert that on the fixture rather than trusting it.
 * @param {Ledger} ledger
 * @param {HandoffEvent[]} events
 * @returns {Ledger}
 */
export function replay(ledger, events) {
  let acc = ledger;
  for (const ev of events) {
    const step = applyEvent(acc, ev);
    acc = { ...step.ledger, lastOutcome: step.outcome };
  }
  return acc;
}

/**
 * A ledger whose first record is `handoff.opened`.
 * @param {string} title
 * @param {number} at
 * @returns {Ledger}
 */
export function openLedger(title, at) {
  return applyEvent(blank(), event(blank(), "handoff.opened", { title }, at)).ledger;
}

/**
 * What would be handed over, redacted once here so no renderer has to remember.
 * `delivery` is a constant: this slice has no stage in which anything is sent.
 * @param {Ledger} ledger
 * @returns {any}
 */
export function preview(ledger) {
  const stage = stageOf(ledger.fields, ledger.cells);
  return {
    // The form's title is the handoff's name; `ledger.title` is only what the
    // header shows before a title exists.
    title: redact(ledger.fields.title ?? ledger.title),
    repo: ledger.fields.repo ?? "",
    intent: ledger.fields.intent ?? "",
    command: redact(ledger.fields.command ?? ""),
    expected: redact(ledger.fields.expected ?? ""),
    stage: stage.stage,
    cells: {
      machine: { verdict: ledger.cells.machine.verdict, evidence: redact(ledger.cells.machine.evidence) },
      agent: { confirmed: ledger.cells.agent.confirmed, evidence: redact(ledger.cells.agent.evidence) },
      human: { attested: ledger.cells.human.attested, by: redact(ledger.cells.human.by), note: redact(ledger.cells.human.note) },
    },
    first: ledger.first,
    last: ledger.last,
    ready: ledger.ready,
    delivery: DELIVERY,
  };
}

/**
 * The preview as text. Two calls on one ledger produce the same string, which
 * is what a render can rely on.
 * @param {Ledger} ledger
 * @returns {string}
 */
export function previewText(ledger) {
  return JSON.stringify(preview(ledger), null, 2);
}

/**
 * One display line for an event: id, kind, and the payload that matters.
 * @param {HandoffEvent} ev
 * @returns {string}
 */
export function eventLine(ev) {
  const p = ev.payload ?? {};
  if (ev.kind === "form.set") return `${ev.kind} ${p.field}=${redact(String(p.value ?? "")) || "(empty)"}`;
  if (ev.kind === "cell.set") return `${ev.kind} ${p.cell}.${p.field}=${String(p.value)}`;
  if (ev.kind === "handoff.opened") return `${ev.kind} ${redact(String(p.title ?? ""))}`;
  if (ev.kind === "handoff.reset") return `${ev.kind} ${redact(String(p.title ?? ""))}`;
  return ev.kind;
}

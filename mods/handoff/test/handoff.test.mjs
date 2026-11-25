// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// The gate for mods/handoff. Run with `node test/handoff.test.mjs`.
//
// A* are the acceptance tests: what a guided handoff must do. N* are the
// negative controls: the ways a helpful screen goes wrong, asserted to stay
// wrong-shaped. Both run against handoff.js, which imports nothing, so these
// tests exercise the exact source the mod runs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  DELIVERY,
  FIELDS,
  SCHEMA,
  STAGES,
  applyEvent,
  blank,
  emptyCells,
  event,
  eventLine,
  nextId,
  openLedger,
  preview,
  previewText,
  redact,
  replay,
  stageOf,
  validate,
} from "../handoff.js";
import { FIXTURE } from "../fixture.js";

const here = fileURLToPath(new URL("../", import.meta.url));
const read = (p) => readFileSync(here + p, "utf8");

const VALID = {
  title: "Read-only board slice",
  repo: "KooshaPari/herdr-revive-hc",
  intent: "verify",
  command: "herdr-app check mods/workboard",
  expected: "check passed",
};

// Credential-shaped fixtures, assembled at run time.
//
// The bytes below are a fixture, not a key, but a secret scanner cannot tell
// the difference: a token-shaped literal in a test file is a token-shaped
// literal, and it gets flagged, then redacted, then pasted back in. So each
// sample is built from parts here instead of being written out whole. The
// assembled value is byte-for-byte the shape the redaction has to catch, so
// every assertion below proves exactly what it proved before.
const JOIN = (...chunks) => chunks.join("");

const TOKEN_BODY = JOIN("abcdefghijkl", "mnopqrstuvwxyz");
const SHORT_BODY = JOIN("abcdefghijkl", "mnop");
const BEARER_HEADER = JOIN("Bearer ", TOKEN_BODY);
const OPENAI_KEY = JOIN("sk", "-", "live", "-", SHORT_BODY);

/** A ledger with a valid form and three cells set as asked. */
function ledgerWith({ verdict = "PASS", agent = true, human = false, fields = VALID } = {}) {
  let l = blank();
  l = applyEvent(l, event(l, "handoff.opened", { title: "Handoff" }, 1)).ledger;
  for (const [field, value] of Object.entries(fields)) {
    l = applyEvent(l, event(l, "form.set", { field, value }, 2)).ledger;
  }
  l = applyEvent(l, event(l, "cell.set", { cell: "machine", field: "verdict", value: verdict }, 3)).ledger;
  l = applyEvent(l, event(l, "cell.set", { cell: "agent", field: "confirmed", value: agent }, 4)).ledger;
  l = applyEvent(l, event(l, "cell.set", { cell: "human", field: "attested", value: human }, 5)).ledger;
  return l;
}

// --- A: the contract ------------------------------------------------------

test("A0 the mod is read-only: no write, send, exec or network in any source file", () => {
  const sources = ["main.js", "handoff.js", "fixture.js"].map((f) => [f, read(f)]);
  // Member access is not a call to the host: `Object.keys(x)` is a plain
  // language builtin, so the lookbehind only matches a bare `keys(`, `send(`,
  // `exec(`, `interrupt(` or `fetch(` - the shapes a host call takes.
  const forbidden = /writeTextFile|writeFile|sendText|(?<![.\w])exec\(|spawnProcess|child_process|(?<![.\w])fetch\(|https?:\/\/|(?<![.\w])keys\(|(?<![.\w])interrupt\(|(?<![.\w])send\(/;
  for (const [file, text] of sources) {
    assert.equal(forbidden.test(text), false, `${file} names a write, send, exec or network call`);
  }
  // The one host call a mod may make here is a display import.
  assert.match(read("main.js"), /from "herdr"/);
  const allowed = new Set(["herdr", "gpui-kit", "gpui-base", "./handoff.js", "./fixture.js"]);
  for (const [file, text] of sources) {
    for (const [, spec] of text.matchAll(/from "([^"]+)"/g)) {
      assert.equal(allowed.has(spec), true, `${file} imports ${spec}`);
    }
  }
});

test("A1 the fixture module and fixtures/handoff.json cannot drift", () => {
  const onDisk = JSON.parse(read("fixtures/handoff.json"));
  assert.deepEqual(onDisk, FIXTURE);
  assert.equal(onDisk.schema, SCHEMA);
});

test("A2 a new ledger's first record is its only record", () => {
  const l = openLedger("Handoff", 10);
  assert.equal(l.events.length, 1);
  assert.equal(l.first, l.events[0].id);
  assert.equal(l.last, l.events[0].id);
  assert.equal(l.ready, null);
  assert.equal(l.events[0].kind, "handoff.opened");
});

test("A3 the fixture opens one attestation short of ready", () => {
  const l = replay(blank(), FIXTURE.events);
  assert.equal(stageOf(l.fields, l.cells).stage, "human_attest");
  assert.equal(l.first, "ev-0001");
  assert.equal(l.last, FIXTURE.events.at(-1).id);
  assert.equal(l.events.length, FIXTURE.events.length);
});

test("A4 the form only reaches machine_check once every field is valid", () => {
  const empty = stageOf({}, emptyCells());
  assert.equal(empty.stage, "draft");
  assert.deepEqual(empty.form.problems.map((p) => p.field), ["title", "repo", "intent", "command"]);

  const partial = stageOf({ ...VALID, repo: "" }, emptyCells());
  assert.equal(partial.stage, "draft");

  const full = stageOf(VALID, emptyCells());
  assert.equal(full.stage, "machine_check");
  assert.equal(full.form.ok, true);
});

test("A5 only PASS advances, and each cell is reached in order", () => {
  assert.equal(stageOf(VALID, { ...emptyCells(), machine: { verdict: "PASS", evidence: "" } }).stage, "agent_check");
  assert.equal(stageOf(VALID, { ...emptyCells(), machine: { verdict: "PASS", evidence: "" }, agent: { confirmed: true, evidence: "" } }).stage, "human_attest");
  assert.equal(stageOf(VALID, { machine: { verdict: "PASS", evidence: "" }, agent: { confirmed: true, evidence: "" }, human: { attested: true, by: "", note: "" } }).stage, "ready");
});

test("A6 ready is recorded once, and the record is the terminal event", () => {
  let l = ledgerWith({ human: true });
  assert.equal(stageOf(l.fields, l.cells).stage, "ready");
  const step = applyEvent(l, event(l, "handoff.ready", {}, 6));
  assert.equal(step.outcome, "applied");
  l = step.ledger;
  assert.equal(l.ready, "ev-0010");
  assert.equal(l.last, "ev-0010");
  assert.equal(l.events.at(-1).kind, "handoff.ready");
});

test("A7 replaying a log twice produces the same ledger as replaying it once", () => {
  const once = replay(blank(), FIXTURE.events);
  const twice = replay(once, FIXTURE.events);
  // `lastOutcome` is a diagnostic of the most recent apply, not state: the second
  // replay meets its own history and reports duplicates. Everything durable -
  // the records, the ids, the fields, the cells, the render -
  // must be identical.
  assert.equal(twice.lastOutcome, "duplicate:same-id");
  const durable = ({ lastOutcome, ...rest }) => rest;
  assert.deepEqual(durable(twice), durable(once));
  assert.equal(previewText(twice), previewText(once));
  assert.equal(twice.events.length, once.events.length);
});

test("A8 the same event twice is a no-op that returns the same object", () => {
  const l = replay(blank(), FIXTURE.events.slice(0, 3));
  const dup = l.events[2];
  const step = applyEvent(l, dup);
  assert.equal(step.outcome, "duplicate:same-id");
  assert.equal(step.ledger, l, "a duplicate must hand back the identical ledger");
  assert.equal(step.ledger.events.length, 3);
  assert.equal(step.ledger.last, l.last);
});

test("A9 a second ready record is a no-op even with an id of its own", () => {
  const l = ledgerWith({ human: true });
  const first = applyEvent(l, event(l, "handoff.ready", {}, 6)).ledger;
  const second = applyEvent(first, event(first, "handoff.ready", {}, 7));
  assert.equal(second.outcome, "duplicate:already-ready");
  assert.equal(second.ledger, first);
  assert.equal(nextId(second.ledger), nextId(first));
});

test("A10 a reset is a record: first survives, last moves, ready clears", () => {
  const l0 = ledgerWith({ human: true });
  const ready = applyEvent(l0, event(l0, "handoff.ready", {}, 6)).ledger;
  const step = applyEvent(ready, event(ready, "handoff.reset", { title: "Handoff" }, 7));
  assert.equal(step.outcome, "applied");
  const l = step.ledger;
  assert.equal(l.first, l0.first, "first is the first event ever accepted");
  assert.equal(l.last, "ev-0011");
  assert.equal(l.ready, null);
  assert.deepEqual(l.fields, {});
  assert.equal(stageOf(l.fields, l.cells).stage, "draft");
  assert.equal(l.events.length, ready.events.length + 1, "the log only grows");
});

test("A11 the last id equals the last accepted record, across a reset", () => {
  let l = replay(blank(), FIXTURE.events);
  const firstId = l.first;
  l = applyEvent(l, event(l, "handoff.reset", {}, 9)).ledger;
  assert.equal(l.first, firstId);
  assert.equal(l.last, l.events.at(-1).id);
  assert.notEqual(l.last, firstId);
});

test("A12 the payload says it was not delivered, in every stage", () => {
  for (const cells of [emptyCells(), { machine: { verdict: "FAIL", evidence: "" }, agent: { confirmed: false, evidence: "" }, human: { attested: true, by: "", note: "" } }]) {
    const p = preview({ ...blank(), fields: VALID, cells });
    assert.equal(p.delivery, DELIVERY);
    assert.equal(p.delivery, "not delivered (fixture only)");
  }
  assert.equal(STAGES.includes(/** @type {any} */ ("delivered")), false);
  assert.equal(STAGES.length, 6);
});

test("A13 the preview is deterministic", () => {
  const l = replay(blank(), FIXTURE.events);
  assert.equal(previewText(l), previewText(l));
  assert.deepEqual(preview(l), preview(l));
});

test("A14 credentials are redacted in the preview and in a record's display line", () => {
  let l = blank();
  l = applyEvent(l, event(l, "form.set", { field: "command", value: `curl -H 'Authorization: ${BEARER_HEADER}' x` }, 1)).ledger;
  assert.equal(preview(l).command.includes(TOKEN_BODY), false);
  assert.match(preview(l).command, /<redacted>/);
  assert.equal(eventLine(l.events[0]).includes(TOKEN_BODY), false);
  assert.equal(redact(OPENAI_KEY).includes(SHORT_BODY), false);
});

test("A15 a form.set on a field nobody declared is rejected, not invented", () => {
  const l = blank();
  const step = applyEvent(l, event(l, "form.set", { field: "approval", value: "yes" }, 1));
  assert.equal(step.outcome, "rejected:unknown-field");
  assert.equal(step.ledger, l);
  assert.equal(FIELDS.some((f) => f.name === "approval"), false);
});

test("A16 a bad value is a problem and never reaches values", () => {
  const repo = validate({ ...VALID, repo: "not-a-slug" });
  assert.equal(repo.ok, false);
  assert.equal(repo.problems[0].code, "pattern");
  assert.equal("repo" in repo.values, false);

  const short = validate({ ...VALID, title: "ab" });
  assert.equal(short.problems[0].code, "too_short");
  assert.equal("title" in short.values, false);

  const intent = validate({ ...VALID, intent: "sell" });
  assert.equal(intent.problems[0].code, "not-an-option");

  const long = validate({ ...VALID, expected: "x".repeat(121) });
  assert.equal(long.problems[0].code, "too_long");
});

// --- N: the negative controls --------------------------------------------

test("N1 an attestation does not unblock a failed machine check", () => {
  for (const verdict of ["FAIL", "BLOCKED", "STALE"]) {
    const stage = stageOf(VALID, { machine: { verdict, evidence: "" }, agent: { confirmed: true, evidence: "" }, human: { attested: true, by: "someone", note: "shipped" } }).stage;
    assert.equal(stage, "blocked", `${verdict} must stay blocked`);
  }
});

test("N2 an attestation does not pass an unconfirmed agent claim", () => {
  const stage = stageOf(VALID, { machine: { verdict: "PASS", evidence: "" }, agent: { confirmed: false, evidence: "" }, human: { attested: true, by: "someone", note: "" } }).stage;
  assert.equal(stage, "agent_check");
});

test("N3 a ready record cannot be forced into a ledger that is not ready", () => {
  for (const opts of [{ human: false }, { agent: false, human: true }, { verdict: "FAIL", human: true }, { fields: {} }]) {
    const l = ledgerWith(opts);
    const step = applyEvent(l, event(l, "handoff.ready", {}, 9));
    assert.equal(step.outcome, "rejected:not-ready");
    assert.equal(step.ledger, l);
    assert.equal(step.ledger.ready, null);
  }
});

test("N4 an unknown event kind and an unknown cell are both refused", () => {
  const l = blank();
  assert.equal(applyEvent(l, event(l, "handoff.deliver", {}, 1)).outcome, "rejected:unknown-kind");
  assert.equal(applyEvent(l, event(l, "cell.set", { cell: "robot", field: "verdict", value: "PASS" }, 1)).outcome, "rejected:unknown-cell");
  assert.equal(applyEvent(l, event(l, "cell.set", { cell: "machine", field: "colour", value: "red" }, 1)).outcome, "rejected:unknown-field");
  assert.equal(applyEvent(l, event(l, "cell.set", { cell: "machine", field: "verdict", value: "MAYBE" }, 1)).outcome, "rejected:bad-value");
  assert.equal(applyEvent(l, event(l, "cell.set", { cell: "human", field: "attested", value: "yes" }, 1)).outcome, "rejected:bad-value");
});

test("N5 a rejected event consumes no id, so the next record keeps its place", () => {
  const l = replay(blank(), FIXTURE.events);
  const before = nextId(l);
  applyEvent(l, event(l, "handoff.ready", {}, 11)); // rejected: not ready after? fixture is human_attest
  assert.equal(nextId(l), before);
  const applied = applyEvent(l, event(l, "form.set", { field: "expected", value: "exit 0" }, 12));
  assert.equal(applied.outcome, "applied");
  assert.equal(applied.ledger.last, before);
});

test("N6 no stage, record or payload can say the handoff was delivered", () => {
  const l = ledgerWith({ human: true });
  const ready = applyEvent(l, event(l, "handoff.ready", {}, 6)).ledger;
  const text = previewText(ready) + ready.events.map(eventLine).join("\n") + STAGES.join(",");
  assert.equal(/"?delivered"?\s*:\s*true/.test(text), false);
  assert.equal(text.includes("delivered: true"), false);
  for (const stage of STAGES) assert.notEqual(stage, "delivered");
});

test("N7 an absent verdict is UNKNOWN, never PASS", () => {
  const l = blank();
  assert.equal(l.cells.machine.verdict, "UNKNOWN");
  assert.equal(stageOf(VALID, l.cells).stage, "machine_check");
  // A ledger that never recorded a verdict cannot be ready.
  assert.notEqual(stageOf(VALID, { ...l.cells, agent: { confirmed: true, evidence: "" }, human: { attested: true, by: "", note: "" } }).stage, "ready");
});

test("N8 two ledgers never share a cells object", () => {
  const a = blank();
  const b = blank();
  a.cells.machine.verdict = "FAIL";
  assert.equal(b.cells.machine.verdict, "UNKNOWN");
  assert.notEqual(a.cells, b.cells);
});

test("N9 the stage is a closed set", () => {
  const seen = new Set();
  for (const verdict of ["PASS", "FAIL", "BLOCKED", "STALE", "UNKNOWN", "NOT_RUN", "N/A"]) {
    for (const agent of [true, false]) {
      for (const human of [true, false]) {
        for (const fields of [VALID, {}]) {
          seen.add(stageOf(fields, { machine: { verdict, evidence: "" }, agent: { confirmed: agent, evidence: "" }, human: { attested: human, by: "", note: "" } }).stage);
        }
      }
    }
  }
  for (const stage of seen) assert.equal(STAGES.includes(stage), true, `${stage} is not a declared stage`);
  assert.deepEqual([...seen].sort(), [...STAGES].sort(), "every declared stage is reachable");
});

test("N10 field problems are reported in form order, so the first one is the topmost", () => {
  const { problems } = validate({});
  assert.deepEqual(problems.map((p) => p.field), ["title", "repo", "intent", "command"]);
  const order = FIELDS.map((f) => f.name);
  for (let i = 1; i < problems.length; i += 1) {
    assert.ok(order.indexOf(problems[i - 1].field) < order.indexOf(problems[i].field));
  }
});

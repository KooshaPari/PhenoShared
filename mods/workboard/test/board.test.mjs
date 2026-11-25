// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// The headless gate for the workboard mod. It runs board.js itself, the same
// module the shell loads (hence package.json "type": "module"), so an assertion
// here is an assertion about the shipped code and not about a copy of it.
//
//   node --test            (from mods/workboard)
//
// A = acceptance, N = negative control. Every A must hold on the shipped
// fixture; every N injects the fault and must be caught.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  SCHEMA,
  LANES,
  laneOf,
  machineVerdict,
  agentVerified,
  humanAttested,
  summarize,
  sourceCell,
  evidenceText,
  describe,
  redact,
  problems,
  ageText,
} from "../board.js";

const here = dirname(fileURLToPath(import.meta.url));
const read = (path) => readFileSync(join(here, "..", path), "utf8");
const fixture = JSON.parse(read("fixtures/board.json"));

// A fixed clock: determinism is a property of the code, so the test must not
// depend on when it runs.
const NOW = Date.parse("2026-11-24T08:11:00Z");

const VERDICT_SET = ["PASS", "FAIL", "UNKNOWN", "NOT_RUN", "STALE", "BLOCKED", "N/A"];
const LANE_IDS = LANES.map((l) => l.id);

// Credential-shaped fixtures, assembled at run time.
//
// The bytes below are a fixture, not a key, but a secret scanner cannot tell
// the difference: a token-shaped literal in a test file is a token-shaped
// literal, and it gets flagged, then redacted, then pasted back in. So each
// sample is built from parts here instead of being written out whole. The
// assembled value is byte-for-byte the shape the redaction has to catch, so
// every assertion below proves exactly what it proved before.
const JOIN = (...chunks) => chunks.join("");

const OPENAI_TOKEN = JOIN("sk", "-", "abcdefghijkl", "mnopqrstuvwxyz");
const GITHUB_TOKEN = JOIN("ghp", "_", "abcdefghijkl", "mnopqrstuvwxyz", "0123456789");
const GITHUB_PAT = JOIN("github", "_", "pat", "_", "11ABCDEFG", "0123456789", "_", "abcdefghijkl", "mnop");
const AWS_KEY = JOIN("AKIA", "IOSFODNN", "7EXAMPLE");
const SLACK_TOKEN = JOIN("xoxb", "-", "1234567890", "-", "abcdefghij");
const PEM_HEADER = JOIN("-----BEGIN ", "RSA ", "PRIVATE KEY-----");
const BEARER_TOKEN = JOIN("Bearer ", "abcdefghijkl", "mnopqrstuvwxyz");

/** A card with exactly the three cells set, for the total-coverage sweeps. */
const card = (machine, verified, attested) => ({
  id: "x",
  title: "x",
  cells: {
    machine: { verdict: machine },
    agent: { verified_by_machine: verified },
    human: { attested },
  },
});

const reachable = () => {
  const board = summarize(fixture, NOW);
  return new Set(board.lanes.flatMap((lane) => lane.cards.map((c) => lane.id)));
};

// ---------------------------------------------------------------- acceptance

test("A0: the slice is read-only and runs nothing", () => {
  const forbidden = [
    ["exec(", /\bexec\s*\(/],
    ["writeTextFile", /writeTextFile/],
    ["process spawn", /\b(child_process|spawnProcess)\b/],
    ["send / send-text / keys / interrupt", /\b(send|send[-_]text|keys|interrupt)\b/],
    ["a CLI this slice must not read", /\b(hc|dagrun|agent-routes|herdr-core)\b/],
    ["network", /\b(fetch|XMLHttpRequest|WebSocket)\b/],
  ];
  for (const file of ["main.js", "board.js"]) {
    const text = read(file);
    for (const [label, pattern] of forbidden) {
      assert.equal(pattern.test(text), false, `${file} references ${label}`);
    }
  }
  // The only host functions main.js may use are reads and view helpers.
  const main = read("main.js");
  for (const allowed of ["readTextFile", "appHome", "props", "shared", "theme"]) {
    assert.match(main, new RegExp(`\\b${allowed}\\b`), `main.js should use ${allowed}`);
  }
});

test("A1: every export is callable and the schema string is stable", () => {
  assert.equal(SCHEMA, "workboard/1");
  for (const [name, value] of Object.entries({ laneOf, summarize, problems, redact, ageText, sourceCell })) {
    assert.equal(typeof value, "function", `${name} is not exported as a function`);
  }
  assert.deepEqual(
    LANES.map((l) => l.id),
    ["blocked", "machine_check", "agent_check", "human_attest", "done"],
  );
});

test("A2: the shipped fixture is internally consistent", () => {
  assert.deepEqual(problems(fixture), []);
});

test("A3: all five lanes are reachable from the fixture", () => {
  assert.deepEqual([...reachable()].sort(), [...LANE_IDS].sort());
  const board = summarize(fixture, NOW);
  assert.equal(board.total, fixture.cards.length);
  assert.equal(
    board.lanes.reduce((sum, lane) => sum + lane.cards.length, 0),
    fixture.cards.length,
    "every card appears in exactly one lane",
  );
});

test("A4: laneOf is total over every combination of the three cells", () => {
  for (const machine of VERDICT_SET) {
    for (const verified of [true, false]) {
      for (const attested of [true, false]) {
        const lane = laneOf(card(machine, verified, attested));
        assert.ok(LANE_IDS.includes(lane), `${machine}/${verified}/${attested} gave an unknown lane ${lane}`);
      }
    }
  }
  // A card with no cells at all is a machine_check, not a crash and not a done.
  assert.equal(laneOf(undefined), "machine_check");
  assert.equal(laneOf({}), "machine_check");
});

test("A5: a person's attestation never bypasses an unverified agent check", () => {
  for (const machine of VERDICT_SET) {
    const attestedOnly = laneOf(card(machine, false, true));
    assert.notEqual(attestedOnly, "done", `${machine}: attestation alone reached done`);
    assert.notEqual(attestedOnly, "human_attest", `${machine}: attestation alone skipped the agent check`);
  }
  // The exact case the earlier draft got wrong.
  assert.equal(laneOf(card("PASS", false, true)), "agent_check");
  assert.equal(laneOf(card("PASS", false, false)), "agent_check");
});

test("A6: a failed machine check blocks, whatever anyone claims", () => {
  for (const machine of ["FAIL", "BLOCKED"]) {
    for (const verified of [true, false]) {
      for (const attested of [true, false]) {
        assert.equal(laneOf(card(machine, verified, attested)), "blocked", `${machine}/${verified}/${attested}`);
      }
    }
  }
});

test("A7: a verdict that is not a PASS lands in machine_check", () => {
  for (const machine of ["UNKNOWN", "NOT_RUN", "STALE", "N/A"]) {
    for (const verified of [true, false]) {
      for (const attested of [true, false]) {
        assert.equal(laneOf(card(machine, verified, attested)), "machine_check", `${machine}/${verified}/${attested}`);
      }
    }
  }
});

test("A8: done is reachable by exactly one route", () => {
  const arriving = [];
  for (const machine of VERDICT_SET) {
    for (const verified of [true, false]) {
      for (const attested of [true, false]) {
        if (laneOf(card(machine, verified, attested)) === "done") arriving.push([machine, verified, attested]);
      }
    }
  }
  assert.deepEqual(arriving, [["PASS", true, true]]);
});

test("A9: redaction removes credential values and leaves prose alone", () => {
  const samples = [
    `OPENAI_API_KEY=${OPENAI_TOKEN}`,
    `token ${GITHUB_TOKEN}`,
    GITHUB_PAT,
    AWS_KEY,
    `slack ${SLACK_TOKEN}`,
    PEM_HEADER,
    `Authorization: ${BEARER_TOKEN}`,
  ];
  for (const sample of samples) {
    const out = redact(sample);
    assert.match(out, /<redacted>/, `not redacted: ${sample}`);
    assert.doesNotMatch(out, /sk-|ghp_|github_pat_|AKIA|xoxb-|PRIVATE KEY|Bearer /, `leaked: ${sample}`);
  }
  const prose = "check passed: 12 tests, 0 failed, lane machine_check";
  assert.equal(redact(prose), prose);
  assert.equal(redact(undefined), undefined);
});

test("A10: two renders of one board agree, and neither mutates the board", () => {
  const before = JSON.stringify(fixture);
  const first = JSON.stringify(summarize(fixture, NOW));
  const second = JSON.stringify(summarize(fixture, NOW));
  assert.equal(first, second);
  assert.equal(JSON.stringify(fixture), before, "summarize mutated its input");
  const lines = fixture.cards.map((c) => describe(c));
  assert.deepEqual(fixture.cards.map((c) => describe(c)), lines);
});

// ---------------------------------------------------------- negative controls

test("N1: a hand-set lane that contradicts the cells is reported", () => {
  const board = structuredClone(fixture);
  board.cards[0].lane = "done"; // its cells put it in agent_check
  const found = problems(board);
  assert.equal(found.length, 1);
  assert.match(found[0], /wb-101/);
  assert.match(found[0], /agent_check/);
});

test("N2: attesting a card does not upgrade an unverified agent claim", () => {
  const board = structuredClone(fixture);
  const target = board.cards.find((c) => c.id === "wb-101");
  assert.equal(laneOf(target), "agent_check");
  target.cells.human.attested = false;
  assert.equal(laneOf(target), "agent_check", "attestation must not stand in for verification");
  target.cells.agent.verified_by_machine = true;
  assert.equal(laneOf(target), "human_attest", "with verification the card moves on");
  assert.equal(humanAttested(target), false);
  target.cells.human.attested = true;
  assert.equal(laneOf(target), "done");
});

test("N3: a human approval recorded before a FAIL does not unblock", () => {
  const board = structuredClone(fixture);
  const target = board.cards.find((c) => c.id === "wb-103");
  assert.equal(laneOf(target), "blocked");
  target.cells.human.statement = "approved after the re-run";
  assert.equal(laneOf(target), "blocked");
});

test("N4: a missing machine verdict reads UNKNOWN, never PASS", () => {
  const board = structuredClone(fixture);
  delete board.cards[4].cells.machine.verdict;
  const card4 = board.cards[4];
  assert.equal(machineVerdict(card4), "UNKNOWN");
  assert.equal(laneOf(card4), "machine_check");
  assert.equal(agentVerified(card4), true);
  assert.ok(problems(board).some((p) => p.includes("wb-105") && p.includes("machine verdict")));
});

test("N5: two cards sharing an id are reported", () => {
  const board = structuredClone(fixture);
  board.cards[1].id = board.cards[0].id;
  assert.ok(problems(board).some((p) => /used twice/.test(p)));
});

test("N6: a malformed board still renders, and says why", () => {
  for (const bad of [null, 42, [], {}, { schema: "workboard/9", cards: "no" }]) {
    const board = summarize(bad, NOW);
    assert.equal(board.lanes.length, LANES.length);
    assert.deepEqual(board.sources, []);
    assert.ok(board.problems.length > 0, `a malformed board must explain itself: ${JSON.stringify(bad)}`);
    assert.ok(board.lanes.every((lane) => lane.cards.length === 0));
  }
  assert.deepEqual(problems("not a board"), ["the board file is not a JSON object"]);
});

test("N7: a credential that reaches a card never reaches the screen", () => {
  const board = structuredClone(fixture);
  const target = board.cards.find((c) => c.id === "wb-105");
  target.cells.machine.evidence = `curl -H 'x-api-key: ${OPENAI_TOKEN}' -> 200`;
  target.credential_ref = OPENAI_TOKEN;
  const text = evidenceText(target);
  assert.doesNotMatch(text, new RegExp(OPENAI_TOKEN));
  assert.match(text, /<redacted>/);
  assert.doesNotMatch(describe(target), new RegExp(OPENAI_TOKEN));
  const rendered = JSON.stringify(summarize(board, NOW));
  assert.doesNotMatch(rendered, new RegExp(OPENAI_TOKEN));
});

test("N8: a PASS past its freshness window reads STALE", () => {
  const fresh = sourceCell({ verdict: "PASS", observed_at: "2026-11-24T08:10:00Z", stale_after_s: 120 }, NOW);
  assert.equal(fresh.verdict, "PASS");
  const old = sourceCell({ verdict: "PASS", observed_at: "2026-11-24T08:00:00Z", stale_after_s: 120 }, NOW);
  assert.equal(old.verdict, "STALE");
  assert.equal(ageText(old.age_s), "11m");
  const unstamped = sourceCell({ verdict: "PASS" }, NOW);
  assert.equal(unstamped.verdict, "UNKNOWN");
  assert.equal(ageText(unstamped.age_s), "no stamp");
  // A FAIL does not become STALE: only a PASS has a freshness promise.
  const failed = sourceCell({ verdict: "FAIL", observed_at: "2026-11-01T00:00:00Z", stale_after_s: 60 }, NOW);
  assert.equal(failed.verdict, "FAIL");
  // And the fixture demonstrates the rule in its own source strip.
  const board = summarize(fixture, NOW);
  assert.equal(board.sources.find((s) => s.id === "dagrun").verdict, "STALE");
});

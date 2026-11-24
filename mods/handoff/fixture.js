// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// The fixture the mod opens with: a handoff one attestation short of ready.
//
// It is a JS module because object literals are the one import a mod can rely on
// before any host call, so `herdr-app check` renders real content on its first
// pass. `fixtures/handoff.json` is the same value for anyone reading the repo;
// a test asserts the two agree, so they cannot drift.
//
// It is a log, not a snapshot: main.js derives the ledger by replaying these
// records, which is also what proves a replay is deterministic.
export const FIXTURE = {
  schema: "handoff/1",
  title: "Handoff",
  at: 1763990400000,
  events: [
    { id: "ev-0001", kind: "handoff.opened", at: 1763990400000, payload: { title: "Handoff" } },
    { id: "ev-0002", kind: "form.set", at: 1763990401000, payload: { field: "title", value: "Read-only workboard board slice" } },
    { id: "ev-0003", kind: "form.set", at: 1763990402000, payload: { field: "repo", value: "KooshaPari/herdr-revive-hc" } },
    { id: "ev-0004", kind: "form.set", at: 1763990403000, payload: { field: "intent", value: "verify" } },
    { id: "ev-0005", kind: "form.set", at: 1763990404000, payload: { field: "command", value: "herdr-app check mods/workboard" } },
    { id: "ev-0006", kind: "form.set", at: 1763990405000, payload: { field: "expected", value: "check passed" } },
    { id: "ev-0007", kind: "cell.set", at: 1763990406000, payload: { cell: "machine", field: "verdict", value: "PASS" } },
    { id: "ev-0008", kind: "cell.set", at: 1763990407000, payload: { cell: "machine", field: "evidence", value: "herdr-app check mods/workboard -> exit 0, check passed" } },
    { id: "ev-0009", kind: "cell.set", at: 1763990408000, payload: { cell: "agent", field: "confirmed", value: true } },
    { id: "ev-0010", kind: "cell.set", at: 1763990409000, payload: { cell: "agent", field: "evidence", value: "19/19 tests, tsc 0 errors, 3 mutations reverted" } },
  ],
};

export default FIXTURE;

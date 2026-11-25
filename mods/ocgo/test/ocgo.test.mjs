// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// The gate for mods/ocgo. Run with `node test/ocgo.test.mjs`.
//
// A* are the acceptance tests: what the console must show. N* are the
// negative controls: the ways a helpful screen goes wrong, asserted to stay
// wrong-shaped.
//
// The A tests are driven by the fixtures in `fixtures/`: the verbatim output
// of the three commands, captured on this machine. They are what the mod
// reads, so a change in the CLI's shape breaks a test here rather than a
// screen. The tests run against ocgo.js and format.js, which import nothing,
// so they exercise the exact source the mod runs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  COMMANDS,
  SCHEMA,
  WINDOWS,
  barPct,
  forwardBlackout,
  parseBurn,
  parseCapacity,
  parseUsage,
  toneForBurn,
  toneForHeadroom,
  toneForStatus,
  unavailable,
} from "../ocgo.js";
import {
  emptyLine,
  fmtCount,
  fmtDurationNs,
  fmtHours,
  fmtPct,
  fmtPlan,
  fmtUntil,
  readingLine,
  unavailableLine,
  windowLabel,
} from "../format.js";

const here = fileURLToPath(new URL("../", import.meta.url));
const read = (p) => readFileSync(here + p, "utf8");

/** The three commands, as they were captured. */
const USAGE = read("fixtures/usage.json");
const BURN = read("fixtures/burn.json");
const CAPACITY = read("fixtures/capacity.json");

const NOW = Date.parse("2026-11-25T12:40:00Z");

// --- A: the contract ------------------------------------------------------

test("A0 every command the mod runs has a fixture on disk", () => {
  assert.deepEqual(COMMANDS.map((c) => c.section), ["usage", "burn", "capacity"]);
  for (const c of COMMANDS) {
    assert.equal(c.source.startsWith("ocgo "), true, `${c.source} does not name the program`);
    assert.equal(c.args[c.args.length - 1], "--json", `${c.source} does not ask for JSON`);
    assert.equal(c.args.length, 2, `${c.source} passes more than a subcommand and --json`);
  }
  // The fixture is the command's own output, so it parses as the section says.
  assert.equal(parseUsage(USAGE).ok, true);
  assert.equal(parseBurn(BURN).ok, true);
  assert.equal(parseCapacity(CAPACITY).ok, true);
});

test("A1 the usage fixture is one key per pool entry, each with its windows", () => {
  const s = parseUsage(USAGE);
  assert.equal(s.ok, true);
  assert.equal(s.keys.length, 7);
  for (const k of s.keys) {
    assert.match(k.name, /^[A-Z0-9_]+$/, `${k.name} is not an environment-variable name`);
    assert.equal(k.provider.length > 0, true);
    // A key either has windows or an error, but never neither: a blank row
    // is the one thing the pane must never show.
    assert.equal(k.windows.length > 0 || k.error.length > 0, true, `${k.name} has neither windows nor an error`);
    for (const w of k.windows) {
      assert.equal(Number.isFinite(w.used), true);
      assert.equal(w.used >= 0 && w.used <= 100, true, `${k.name} ${w.kind} used ${w.used}`);
      assert.equal(w.status.length > 0, true);
      assert.match(w.resetsAt, /^\d{4}-\d{2}-\d{2}T/, `${k.name} ${w.kind} has no reset time`);
    }
  }
});

test("A2 the usage windows are shown shortest first", () => {
  const s = parseUsage(USAGE);
  const withAll = s.keys.find((k) => k.windows.length === 3);
  assert.ok(withAll, "no key has all three windows");
  assert.deepEqual(withAll.windows.map((w) => w.kind), ["5h", "Weekly", "Monthly"]);
  assert.deepEqual(WINDOWS, ["5h", "Weekly", "Monthly"]);
});

test("A3 the burn fixture reports a provider per pool, with its windows", () => {
  const s = parseBurn(BURN);
  assert.equal(s.ok, true);
  assert.equal(s.providers.length, 2);
  for (const p of s.providers) {
    assert.equal(p.provider.length > 0, true);
    assert.equal(p.keys > 0, true);
    assert.equal(p.windows.length > 0, true);
    for (const w of p.windows) {
      assert.equal(Number.isFinite(w.percentNow), true);
      assert.equal(Number.isFinite(w.percentProj), true);
      assert.equal(w.plansProjected >= w.plansUsed, true, `${p.provider} ${w.kind} projects less than it used`);
      assert.match(w.resetsAt, /^\d{4}-\d{2}-\d{2}T/);
    }
  }
});

test("A4 a burn window with dark steps reports the forward blackout", () => {
  const s = parseBurn(BURN);
  const withDark = s.providers.flatMap((p) => p.windows).filter((w) => w.blackoutFrom);
  assert.ok(withDark.length > 0, "the fixture has no window that goes dark");
  for (const w of withDark) {
    assert.match(w.blackoutFrom, /^\d{4}-\d{2}-\d{2}T/);
    assert.match(w.blackoutTo, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(w.blackoutHours > 0, true);
    assert.equal(Date.parse(w.blackoutTo) >= Date.parse(w.blackoutFrom), true);
    assert.equal(w.blackoutSteps >= w.blackoutHours, true, "the dark run is longer than the first run");
  }
});

test("A5 the capacity fixture reports the measured demand and what is left", () => {
  const s = parseCapacity(CAPACITY);
  assert.equal(s.ok, true);
  assert.equal(s.providers.length, 2);
  assert.equal(s.measured.sessions > 0, true);
  assert.equal(s.measured.requests > 0, true);
  assert.equal(s.measured.chatsPerHour > 0, true);
  assert.match(s.measured.since, /^\d{4}-\d{2}-\d{2}T/);
  for (const p of s.providers) {
    assert.equal(p.windows.length > 0, true);
    for (const w of p.windows) {
      assert.equal(Number.isFinite(w.headroom), true);
      // The headroom is a pool's free capacity as a percent of one key's
      // window, so a pool of six keys can hold more than one window's worth.
      assert.equal(w.headroom >= 0, true, `${p.provider} ${w.kind} headroom ${w.headroom}`);
      assert.equal(barPct(w.headroom) <= 100, true, "the headroom bar overflows its track");
      assert.equal(w.requestsSupported > 0, true);
      assert.equal(w.hoursSupported > 0, true);
    }
  }
});

test("A6 every section has a line to show in every state, so the pane is never blank", () => {
  const lines = [
    readingLine("usage"),
    unavailableLine("usage", "the command could not be started"),
    emptyLine("usage"),
    readingLine("burn"),
    unavailableLine("burn", ""),
    emptyLine("burn"),
    readingLine("capacity"),
    unavailableLine("capacity", "the output was not JSON"),
    emptyLine("capacity"),
  ];
  for (const line of lines) {
    assert.equal(line.trim().length > 0, true, "a section line was empty");
    assert.match(line, /usage|burn|capacity/, `"${line}" does not name its section`);
  }
  // The three states a section can be in, and the line each one shows.
  assert.equal(unavailable("boom").ok, false);
  assert.equal(unavailable("boom").reason, "boom");
  assert.equal(parseUsage(USAGE).ok, true);
  assert.equal(parseUsage("[]").ok, true);
  // Each section draws the row for all three states: reading, read and
  // failed. A section that lost one of them would leave a blank pane.
  const main = read("main.js");
  assert.equal((main.match(/if \(!this\.loaded\)/g) || []).length, 3, "a section has no reading row");
  assert.equal((main.match(/if \(!s\.ok\)/g) || []).length, 3, "a section has no unavailable row");
  assert.equal((main.match(/if \(!s\.keys\.length\)|if \(!s\.providers\.length\)/g) || []).length, 3, "a section has no empty row");
});

test("A7 the pane polls on an interval and refreshes on a click", () => {
  const main = read("main.js");
  assert.match(main, /cx\.timer\.every\(/, "the pane does not poll");
  assert.match(main, /REFRESH_MS = \d+/, "the poll has no interval");
  assert.match(main, /on_click\(/, "the pane does not answer a click");
  // The whole pane is the click target, not only the button.
  assert.match(main, /\.on_click\(\(_e, cx\) => this\.load\(cx\)\)/, "a click does not read the commands again");
  assert.match(main, /id\("ocgo"\)/, "the pane has no id");
  assert.match(main, /this\.poll\.cancel\(\)/, "the poll is not cancelled when the copy closes");
});

test("A8 the pane draws the three sections, in order, from the three payloads", () => {
  const main = read("main.js");
  const order = ["this.usageSection(t, now)", "this.burnSection(t, now)", "this.capacitySection(t)"];
  let at = -1;
  for (const call of order) {
    const next = main.indexOf(call);
    assert.equal(next > at, true, `${call} is out of order`);
    at = next;
  }
  for (const c of COMMANDS) {
    assert.equal(main.includes(`"${c.source}"`), true, `the pane does not name ${c.source}`);
  }
  // Two providers can hold the same window, so a row's id carries its
  // provider: two rows with one id are one row to the shell.
  assert.match(main, /id\(`burn-\$\{provider\}-\$\{w\.kind\}`\)/, "the burn rows share one id");
  assert.match(main, /`capacity-\$\{provider\}-\$\{w\.kind\}`/, "the capacity rows share one id");
  assert.equal(main.includes("capacity-${w.kind}`"), false, "a capacity row is named by its window alone");
});

test("A9 the mod is read-only: it runs ocgo and writes nothing", () => {
  const sources = ["main.js", "ocgo.js", "format.js"].map((f) => [f, read(f)]);
  const forbidden = /writeTextFile|writeFile|sendText|spawnProcess|child_process|(?<![.\w])fetch\(|https?:\/\/|(?<![.\w])interrupt\(|(?<![.\w])send\(/;
  for (const [file, text] of sources) {
    assert.equal(forbidden.test(text), false, `${file} names a write, send or network call`);
  }
  // The only host calls a mod may make here are the three the app provides.
  const allowed = new Set(["herdr", "gpui-kit", "gpui-base", "./ocgo.js", "./format.js"]);
  for (const [file, text] of sources) {
    for (const [, spec] of text.matchAll(/from "([^"]+)"/g)) {
      assert.equal(allowed.has(spec), true, `${file} imports ${spec}`);
    }
  }
  // The only program it runs is ocgo: either the shell that finds it, or the
  // binary itself on a machine with no shell.
  const programs = [...read("main.js").matchAll(/(?<![.\w])exec\((["'`])([^"'`]*)\1/g)].map((m) => m[2]);
  assert.equal(programs.length > 0, true, "the pane runs nothing at all");
  for (const program of programs) {
    assert.equal(program === "sh" || program.includes("ocgo"), true, `the pane runs ${program}`);
  }
  // And only with --json.
  assert.match(read("main.js"), /"ocgo", \.\.\.args/);
  assert.match(read("main.js"), /--json/);
});

test("A10 the fixtures hold no key material, only names", () => {
  for (const [file, text] of [["usage.json", USAGE], ["burn.json", BURN], ["capacity.json", CAPACITY]]) {
    assert.equal(/sk-[A-Za-z0-9]{8}|oc_sk_|ghp_|AKIA|Bearer\s/.test(text), false, `${file} holds something that looks like a key`);
  }
  // The schema the fixtures and the module agree on.
  assert.equal(SCHEMA, "ocgo/1");
});

// --- N: the negative controls --------------------------------------------

test("N1 output that is not JSON is unavailable, never a reading with no rows", () => {
  for (const text of ["not json at all", "{", "<html>500</html>"]) {
    const s = parseUsage(text);
    assert.equal(s.ok, false);
    assert.equal(s.keys.length, 0);
    assert.equal(s.reason.length > 0, true);
    assert.match(s.reason, /not JSON/);
  }
});

test("N2 a command that printed nothing is unavailable, not an empty reading", () => {
  for (const text of ["", "   \n  "]) {
    const s = parseBurn(text);
    assert.equal(s.ok, false);
    assert.match(s.reason, /printed nothing/);
  }
});

test("N3 JSON of the wrong shape is unavailable, not silently empty", () => {
  assert.match(parseUsage('{"Name":"x"}').reason, /not a list/);
  assert.match(parseBurn('{"Provider":"x"}').reason, /not a list/);
  assert.match(parseCapacity('{"nope":1}').reason, /no capacity list/);
});

test("N4 a bar is never wider than its track, and never negative", () => {
  assert.equal(barPct(150), 100);
  assert.equal(barPct(-5), 0);
  assert.equal(barPct(NaN), 0);
  assert.equal(barPct(undefined), 0);
  assert.equal(barPct(0), 0);
  assert.equal(barPct(42.5), 42.5);
  for (const value of [-1, 0, 50, 100, 1000]) {
    const pct = barPct(value);
    assert.equal(pct >= 0 && pct <= 100, true);
  }
});

test("N5 a key the CLI could not read keeps its row and says why", () => {
  const s = parseUsage(JSON.stringify([{ Name: "OC_X_API_KEY", Provider: "ocgo", Windows: {}, Err: "401 unauthorized" }]));
  assert.equal(s.ok, true);
  assert.equal(s.keys.length, 1, "the key was dropped instead of reported");
  assert.equal(s.keys[0].error, "401 unauthorized");
  assert.equal(s.keys[0].windows.length, 0);
  // And it is not given windows it was not given.
  assert.deepEqual(s.keys[0].windows, []);
});

test("N6 a window kind nobody declared is still shown, not dropped", () => {
  const s = parseUsage(JSON.stringify([{ Name: "OC_X_API_KEY", Provider: "ocgo", Windows: { "36h": { Kind: "36h", Used: 10, Status: "ok" } } }]));
  assert.equal(s.keys[0].windows.length, 1);
  assert.equal(s.keys[0].windows[0].kind, "36h");
});

test("N7 no dark step means no blackout, not a blackout at the epoch", () => {
  assert.equal(forwardBlackout([{ At: "2026-01-01T00:00:00Z", Blocked: false }]), null);
  assert.equal(forwardBlackout([]), null);
  assert.equal(forwardBlackout(null), null);
  const s = parseBurn(BURN);
  for (const p of s.providers) {
    for (const w of p.windows) {
      if (!w.blackoutFrom) {
        assert.equal(w.blackoutHours, 0);
        assert.equal(w.blackoutTo, "");
      }
    }
  }
});

test("N8 a rate-limited window is blocked, never done", () => {
  assert.equal(toneForStatus("ok"), "done");
  assert.equal(toneForStatus("rate-limited"), "blocked");
  assert.equal(toneForStatus(""), "blocked");
  assert.equal(toneForStatus("OK"), "done");
});

test("N9 a projection past the window is blocked, and a full window is not quiet", () => {
  assert.equal(toneForBurn(10, 185), "blocked");
  assert.equal(toneForBurn(95, 10), "blocked");
  assert.equal(toneForBurn(75, 80), "working");
  assert.equal(toneForBurn(10, 20), "done");
});

test("N10 an empty window is blocked, and a roomy one is done", () => {
  assert.equal(toneForHeadroom(0), "blocked");
  assert.equal(toneForHeadroom(10), "blocked");
  assert.equal(toneForHeadroom(40), "working");
  assert.equal(toneForHeadroom(83), "done");
});

test("N11 a timestamp the CLI did not write reads as unknown, never as now", () => {
  assert.equal(fmtUntil("", NOW), "unknown");
  assert.equal(fmtUntil("0001-01-01T00:00:00Z", NOW), "unknown");
  assert.equal(fmtUntil("not a date", NOW), "unknown");
  assert.match(fmtUntil("2026-11-25T17:09:49.409Z", NOW), /^in /);
  assert.match(fmtUntil("2026-11-25T09:00:00Z", NOW), /ago$/);
});

test("N12 the unavailable line always names the section and the reason", () => {
  const line = unavailableLine("usage", "");
  assert.equal(line.trim().length > 0, true);
  assert.match(line, /^usage: unavailable/);
  assert.match(unavailableLine("burn", "boom"), /^burn: unavailable — boom$/);
});

test("N13 the formatting never invents a number", () => {
  assert.equal(fmtPct(0), "0%");
  assert.equal(fmtPct(56), "56%");
  assert.equal(fmtPct(56.25), "56.3%");
  assert.equal(fmtPct(NaN), "0%");
  assert.equal(fmtCount(765899), "766k");
  assert.equal(fmtCount(0), "0");
  assert.equal(fmtHours(5), "5.0h");
  assert.equal(fmtHours(168), "7.0d");
  assert.equal(fmtDurationNs(1036800000000000), "12.0d");
  // A plan is a count of key-windows, not a percent.
  assert.equal(fmtPlan(0.17), "0.17");
  assert.equal(fmtPlan(10.25244491771631), "10.25");
  assert.equal(windowLabel("5h"), "5 hours");
  assert.equal(windowLabel(""), "window");
});

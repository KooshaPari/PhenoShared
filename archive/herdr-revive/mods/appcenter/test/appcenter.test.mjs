// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// The gate for mods/appcenter. Run with `node test/appcenter.test.mjs`.
//
// A* are the acceptance tests: what the center must show, driven by the real
// registry captured on this machine (fixtures/registry.json). N* are the
// negative controls: the ways a helpful list goes wrong, asserted to stay
// wrong-shaped. B* prove the discovery program itself, against a tree the test
// builds.
//
// The A tests read the fixture in fixtures/: the verbatim output of the very
// program the mod runs, and the verbatim text of every mod.json it found. They
// run against appcenter.js and format.js, which import nothing, so they
// exercise the exact source the mod runs.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

import {
  DISCOVERY,
  PLACES,
  SCHEMA,
  buildRegistry,
  compare,
  parseDiscovery,
  parseManifest,
  placeKind,
} from "../appcenter.js";
import {
  emptyLine,
  errorLine,
  noViewLine,
  openedLine,
  placeLabel,
  readingLine,
  unavailableLine,
} from "../format.js";

const here = fileURLToPath(new URL("../", import.meta.url));
const read = (p) => readFileSync(join(here, p), "utf8");

/** The registry as it was captured on this machine. */
const FIXTURE = JSON.parse(read("fixtures/registry.json"));

/** The listing, exactly as the program printed it. */
const DISCOVERY_TEXT = FIXTURE.discovery;

/** The registry, as the model reads it. */
const REGISTRY = buildRegistry(parseDiscovery(DISCOVERY_TEXT), entriesFromFixture());

/**
 * The fixture's mod.json texts, in the shape the model takes them.
 * @returns {Record<string, {text: string|null, error: string}>}
 */
function entriesFromFixture() {
  /** @type {Record<string, {text: string|null, error: string}>} */
  const entries = {};
  for (const [name, text] of Object.entries(FIXTURE.mod_json)) {
    entries[name] = { text, error: "" };
  }
  return entries;
}

// --- A: the contract ------------------------------------------------------

test("A0 the fixture was captured by the very program the mod runs", () => {
  assert.equal(FIXTURE.command, DISCOVERY, "the fixture was captured by another program");
  assert.equal(FIXTURE.captured_from.endsWith("/mods"), true, FIXTURE.captured_from);
  assert.match(FIXTURE.captured_at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  // The program is the one main.js runs, pointed at the registry the app
  // itself resolved: its own home plus /mods, with the default path kept for
  // an environment where the app has no home to give.
  const main = read("main.js");
  assert.match(main, /exec\(\s*"sh",\s*\["-c", DISCOVERY, "appcenter", registry\]/s);
  assert.match(main, /appHome\(\)/, "the pane does not ask the app where its home is");
  assert.match(main, /`\$\{app\}\/mods`/, "the registry is not the app's mods directory");
  assert.match(main, /`\$\{home\(\)\}\/\.config\/herdr-app\/mods`/, "the default path is not the fallback");
  // And the listing it captured parses.
  const discovery = parseDiscovery(DISCOVERY_TEXT);
  assert.equal(discovery.ok, true, discovery.reason);
  assert.equal(discovery.path, FIXTURE.captured_from);
  assert.equal(discovery.tried.length, 1);
  assert.equal(discovery.tried[0], FIXTURE.captured_from);
  assert.equal(discovery.misses.length, 0);
  assert.equal(SCHEMA, "appcenter/1");
});

test("A1 every entry the program found is a row, and every row is an entry", () => {
  const discovery = parseDiscovery(DISCOVERY_TEXT);
  const names = discovery.names.map((n) => n.name);
  assert.equal(REGISTRY.ok, true);
  assert.equal(REGISTRY.rows.length, names.length);
  assert.equal(REGISTRY.rows.length, Object.keys(FIXTURE.mod_json).length);
  for (const name of names) {
    assert.equal(Object.prototype.hasOwnProperty.call(FIXTURE.mod_json, name), true, `${name} has no fixture`);
    assert.equal(REGISTRY.rows.some((r) => r.name === name), true, `${name} has no row`);
  }
  // The fixture's own key set is the listing: no entry was invented, none lost.
  assert.deepEqual([...Object.keys(FIXTURE.mod_json)].sort(), [...names].sort());
});

test("A2 every row has a name, a title and a classified place", () => {
  assert.equal(REGISTRY.rows.length > 0, true, "the fixture has no entries");
  for (const row of REGISTRY.rows) {
    assert.equal(row.name.length > 0, true);
    assert.equal(row.title.length > 0, true, `${row.name} has no title`);
    assert.equal(["right", "down", "none", "unset", "other"].includes(row.placeKind), true, row.placeKind);
    // The title is the mod.json's own when it wrote one, and the name when it
    // did not. Never an empty row.
    const text = FIXTURE.mod_json[row.name];
    if (text === null) {
      assert.equal(row.title, row.name, `${row.name} lost its name`);
    } else {
      const written = JSON.parse(text).title;
      assert.equal(row.title, written ? written : row.name, `${row.name} title is wrong`);
    }
  }
});

test("A3 the rows are sorted by title, then by name", () => {
  const titles = REGISTRY.rows.map((r) => r.title);
  const sorted = [...titles].sort((a, b) => compare(a, b));
  assert.deepEqual(titles, sorted, "the rows are not in title order");
  for (let i = 1; i < REGISTRY.rows.length; i += 1) {
    const a = REGISTRY.rows[i - 1];
    const b = REGISTRY.rows[i];
    const byTitle = compare(a.title, b.title);
    assert.equal(byTitle < 0 || (byTitle === 0 && compare(a.name, b.name) <= 0), true, `${a.title} then ${b.title}`);
  }
});

test("A4 the real registry has entries with no title, and they keep their name", () => {
  const untitled = REGISTRY.rows.filter((r) => FIXTURE.mod_json[r.name] !== null && !JSON.parse(FIXTURE.mod_json[r.name]).title);
  assert.equal(untitled.length > 0, true, "the fixture has no applet without a title");
  for (const row of untitled) {
    assert.equal(row.title, row.name);
  }
  // And one with no mod.json at all: it keeps its row and says why.
  const nameless = REGISTRY.rows.filter((r) => FIXTURE.mod_json[r.name] === null);
  assert.equal(nameless.length > 0, true, "the fixture has no applet without a mod.json");
  for (const row of nameless) {
    assert.equal(row.title, row.name);
    assert.equal(row.error, "no mod.json");
    assert.equal(row.view, false, "an applet with no main.js is not a view");
  }
});

test("A5 the places are the ones the app.json files ask for", () => {
  const kinds = new Set(REGISTRY.rows.map((r) => r.placeKind));
  for (const kind of kinds) {
    assert.equal(PLACES.includes(kind) || kind === "unset" || kind === "other", true, kind);
  }
  // The real registry asks for "right" and for "none"; nothing else.
  assert.equal(kinds.has("right"), true, "the fixture has no applet on the right");
  assert.equal(kinds.has("none"), true, "the fixture has no applet with no place");
  for (const row of REGISTRY.rows) {
    const text = FIXTURE.mod_json[row.name];
    if (text === null) continue;
    const written = JSON.parse(text).place;
    assert.equal(row.place, written ?? "");
    assert.equal(row.placeKind, placeKind(written ?? ""));
  }
});

test("A6 the pane has a line in every state, so it is never blank", () => {
  const lines = [
    readingLine("apps"),
    unavailableLine("apps", "no registry directory found; tried /a, /b"),
    emptyLine("apps"),
  ];
  for (const line of lines) {
    assert.equal(line.trim().length > 0, true, "a line was empty");
    assert.match(line, /apps/, `"${line}" does not name the list`);
  }
  // The three states the pane can be in, and the row each one draws.
  const main = read("main.js");
  assert.match(main, /if \(!this\.loaded\)/, "the pane has no reading row");
  assert.match(main, /if \(!reg \|\| !reg\.ok\)/, "the pane has no unavailable row");
  assert.match(main, /if \(!reg\.rows\.length\)/, "the pane has no empty row");
  // And the unavailable line names the paths that were tried.
  const missing = [
    "try\t/home/u/.config/herdr-app/mods",
    "miss\t/home/u/.config/herdr-app/mods\tnot a directory",
    "try\t/xdg/herdr-app/mods",
    "miss\t/xdg/herdr-app/mods\tnot a directory",
    "error\tno candidate answered",
  ].join("\n");
  const discovery = parseDiscovery(missing);
  assert.equal(discovery.ok, false);
  assert.match(discovery.reason, /no registry directory found/);
  assert.match(discovery.reason, /\/home\/u\/\.config\/herdr-app\/mods/);
  assert.match(discovery.reason, /\/xdg\/herdr-app\/mods/);
  const line = unavailableLine("apps", discovery.reason);
  assert.match(line, /^apps: unavailable — /);
  assert.match(line, /\/xdg\/herdr-app\/mods/);
});

test("A7 a click opens the applet in a pane and says which one", () => {
  const main = read("main.js");
  // The app's own command, with the arguments the app declares.
  assert.match(main, /run\("pane\.split", \{ direction: "right", mod: name \}\)/);
  assert.match(main, /this\.opened = name/);
  assert.match(main, /openedLine\(this\.opened\)/);
  assert.equal(openedLine("ocgo"), "opened ocgo");
  // The command it runs is one the app has: pane.split takes direction, pane,
  // argv, mod and props (src/commands.rs).
  assert.match(main, /direction: "right"/);
});

test("A8 the mod reads the registry and nothing else", () => {
  const sources = ["main.js", "appcenter.js", "format.js"].map((f) => [f, read(f)]);
  const forbidden = /writeTextFile|writeFile|sendText|spawnProcess|child_process|(?<![.\w])fetch\(|https?:\/\/|(?<![.\w])interrupt\(|(?<![.\w])send\(/;
  for (const [file, text] of sources) {
    assert.equal(forbidden.test(text), false, `${file} names a write, send or network call`);
  }
  // The only modules it may import.
  const allowed = new Set(["herdr", "gpui-kit", "gpui-base", "./appcenter.js", "./format.js"]);
  for (const [file, text] of sources) {
    for (const [, spec] of text.matchAll(/from "([^"]+)"/g)) {
      assert.equal(allowed.has(spec), true, `${file} imports ${spec}`);
    }
  }
  // The only program it runs is the shell that finds the registry. The applet
  // itself is opened with the app's own command, not with a program.
  const programs = [...read("main.js").matchAll(/(?<![.\w])exec\(\s*(["'`])([^"'`]*)\1/g)].map((m) => m[2]);
  assert.equal(programs.length > 0, true, "the pane runs nothing at all");
  for (const program of programs) {
    assert.equal(program === "sh", true, `the pane runs ${program}`);
  }
  // The host calls it may make.
  const main = read("main.js");
  for (const call of ["readTextFile(", "exec(", "run(", "appHome()", "home()"]) {
    assert.equal(main.includes(call), true, `the pane never calls ${call}`);
  }
});

test("A9 the mod asks for the right-hand place, and the fixture holds no secrets", () => {
  const manifest = JSON.parse(read("mod.json"));
  assert.deepEqual(manifest, { place: "right", size: 420, title: "Apps" });
  // The fixture is a listing of folder names and mod.json files. It holds no
  // key material, and no path outside the registry.
  const secret = /sk-[A-Za-z0-9]{8}|oc_sk_|ghp_|AKIA|Bearer\s/;
  assert.equal(secret.test(FIXTURE.discovery), false, "the discovery output holds something that looks like a key");
  for (const [name, text] of Object.entries(FIXTURE.mod_json)) {
    if (text === null) continue;
    assert.equal(secret.test(text), false, `${name} holds something that looks like a key`);
  }
});

// --- N: the negative controls ---------------------------------------------

test("N1 a missing registry is unavailable, and it names the paths it tried", () => {
  const missing = [
    "try\t/home/u/.config/herdr-app/mods",
    "miss\t/home/u/.config/herdr-app/mods\tnot a directory",
    "try\t/xdg/herdr-app/mods",
    "miss\t/xdg/herdr-app/mods\tnot a directory",
    "try\t/app/herdr-app/mods",
    "miss\t/app/herdr-app/mods\tnot readable",
    "error\tno candidate answered",
  ].join("\n");
  const discovery = parseDiscovery(missing);
  assert.equal(discovery.ok, false);
  assert.equal(discovery.names.length, 0);
  assert.equal(discovery.tried.length, 3);
  assert.match(discovery.reason, /no registry directory found/);
  for (const path of ["/home/u/.config/herdr-app/mods", "/xdg/herdr-app/mods", "/app/herdr-app/mods"]) {
    assert.match(discovery.reason, new RegExp(path.replace(/\//g, "\\/")), `${path} is not named`);
  }
  assert.match(discovery.reason, /not readable/);
  // Every path is named once, with what it answered.
  assert.equal(discovery.reason.split("/app/herdr-app/mods").length - 1, 1, "a path is named twice");
  // And the registry built from it is not an empty registry: it is unavailable.
  const registry = buildRegistry(discovery, {});
  assert.equal(registry.ok, false);
  assert.equal(registry.rows.length, 0);
  assert.equal(registry.reason, discovery.reason);
});

test("N2 a registry that printed nothing is unavailable, not an empty registry", () => {
  for (const text of ["", "   \n  "]) {
    const discovery = parseDiscovery(text);
    assert.equal(discovery.ok, false);
    assert.match(discovery.reason, /printed nothing/);
    assert.equal(buildRegistry(discovery, {}).ok, false);
  }
});

test("N3 an entry that could not be read keeps its row and says why", () => {
  const discovery = parseDiscovery("path\t/r\nname\tbroken\tmj");
  const registry = buildRegistry(discovery, {
    broken: { text: null, error: "permission denied" },
  });
  assert.equal(registry.ok, true);
  assert.equal(registry.rows.length, 1, "the entry was dropped instead of reported");
  assert.equal(registry.rows[0].name, "broken");
  assert.equal(registry.rows[0].title, "broken", "the title fell off the row");
  assert.match(registry.rows[0].error, /could not be read: permission denied/);
  assert.match(errorLine(registry.rows[0].error), /^unreadable — /);
});

test("N4 a mod.json that is not JSON keeps its row and says why", () => {
  for (const text of ["{ not json", "<html>500</html>", '{"place":"right",}']) {
    const discovery = parseDiscovery("path\t/r\nname\tbroken\tmj");
    const registry = buildRegistry(discovery, { broken: { text, error: "" } });
    assert.equal(registry.rows.length, 1);
    assert.equal(registry.rows[0].title, "broken");
    assert.match(registry.rows[0].error, /mod\.json is not JSON/);
    assert.equal(registry.rows[0].placeKind, "unset");
  }
});

test("N5 a mod.json with no title falls back to the name, and one with no place says so", () => {
  const manifest = parseManifest('{ "place": "none" }');
  assert.equal(manifest.ok, true);
  assert.equal(manifest.title, "");
  assert.equal(manifest.place, "none");
  const discovery = parseDiscovery("path\t/r\nname\tchanges\tmj");
  const registry = buildRegistry(discovery, { changes: { text: '{ "place": "none" }', error: "" } });
  assert.equal(registry.rows[0].title, "changes");
  assert.equal(registry.rows[0].placeKind, "none");
  assert.equal(registry.rows[0].error, "");
  // And a mod.json with neither a title nor a place.
  const bare = parseManifest("{}");
  assert.equal(bare.ok, true);
  assert.equal(bare.title, "");
  assert.equal(bare.place, "");
  assert.equal(placeKind(bare.place), "unset");
  assert.equal(placeLabel("unset", ""), "no place");
});

test("N6 a registry with one entry has one row", () => {
  const discovery = parseDiscovery("try\t/r\npath\t/r\nname\tonly\tmj");
  assert.equal(discovery.ok, true);
  const registry = buildRegistry(discovery, {
    only: { text: '{ "place": "right", "title": "Only" }', error: "" },
  });
  assert.equal(registry.rows.length, 1);
  assert.equal(registry.rows[0].name, "only");
  assert.equal(registry.rows[0].title, "Only");
  assert.equal(registry.rows[0].placeKind, "right");
  assert.equal(registry.rows[0].view, true);
});

test("N7 a place nobody declared is kept and shown, not dropped", () => {
  assert.equal(placeKind("left"), "other");
  assert.equal(placeKind("RIGHT"), "right");
  assert.equal(placeKind(""), "unset");
  assert.equal(placeKind("   "), "unset");
  assert.equal(placeLabel("other", "left"), "place: left");
  const registry = buildRegistry(parseDiscovery("path\t/r\nname\todd\tmj"), {
    odd: { text: '{ "place": "left", "title": "Odd" }', error: "" },
  });
  assert.equal(registry.rows[0].placeKind, "other");
  assert.equal(registry.rows[0].place, "left");
});

test("N8 a mod.json that is not an object, or is empty, says why", () => {
  assert.match(parseManifest("[]").reason, /not an object/);
  assert.match(parseManifest("\"a string\"").reason, /not an object/);
  assert.match(parseManifest("   ").reason, /empty/);
  assert.match(parseManifest(null).reason, /no mod\.json/);
  assert.match(parseManifest(null, "permission denied").reason, /could not be read: permission denied/);
});

test("N9 an entry with no main.js is not a view, and the row says so", () => {
  const registry = buildRegistry(parseDiscovery("path\t/r\nname\tfolder\tj"), {
    folder: { text: '{ "title": "Folder" }', error: "" },
  });
  assert.equal(registry.rows[0].view, false);
  assert.equal(registry.rows[0].title, "Folder");
  assert.match(noViewLine(), /no main\.js/);
});

test("N10 the formatting never invents a value", () => {
  assert.equal(openedLine("ocgo"), "opened ocgo");
  assert.equal(openedLine(""), "opened ");
  assert.equal(placeLabel("right", "right"), "right");
  assert.equal(placeLabel("down", "down"), "down");
  assert.equal(placeLabel("none", "none"), "none");
  assert.equal(placeLabel("other", ""), "place: (empty)");
  assert.equal(errorLine(""), "unreadable — the mod.json could not be read");
  assert.equal(unavailableLine("apps", ""), "apps: unavailable — the registry could not be read");
  assert.match(readingLine("apps"), /^apps: reading…$/);
  assert.match(emptyLine("apps"), /^apps: no applets found$/);
});

test("N11 the compare is total and never throws", () => {
  assert.equal(compare("a", "b") < 0, true);
  assert.equal(compare("b", "a") > 0, true);
  assert.equal(compare("a", "a"), 0);
  assert.equal(compare("A", "a"), 0);
  assert.equal(compare("", "a") < 0, true);
  assert.equal(compare(undefined, undefined), 0);
});

// --- B: the discovery program itself --------------------------------------

/**
 * Runs the discovery program against a path, with the two environment
 * variables it also honours emptied, so the result depends on nothing but the
 * path it was given.
 * @param {string} path
 * @returns {string}
 */
function runDiscovery(path) {
  return execFileSync("sh", ["-c", DISCOVERY, "appcenter", path], {
    encoding: "utf8",
    env: { ...process.env, XDG_CONFIG_HOME: "", HERDR_APP_HOME: "" },
  });
}

test("B0 the discovery program finds the tree it is pointed at", () => {
  const root = mkdtempSync(join(homedir(), "CodeProjects", "temp", "appcenter-test-"));
  const registry = join(root, "mods");
  mkdirSync(join(registry, "alpha"), { recursive: true });
  mkdirSync(join(registry, "beta"), { recursive: true });
  mkdirSync(join(registry, "gamma"), { recursive: true });
  writeFileSync(join(registry, "alpha", "main.js"), "// alpha\n");
  writeFileSync(join(registry, "alpha", "mod.json"), '{ "place": "right", "title": "Alpha" }\n');
  writeFileSync(join(registry, "beta", "mod.json"), '{ "place": "down", "title": "Beta" }\n');

  const discovery = parseDiscovery(runDiscovery(registry));
  assert.equal(discovery.ok, true, discovery.reason);
  assert.equal(discovery.path, registry);
  assert.deepEqual(discovery.tried, [registry]);
  assert.deepEqual(discovery.names.map((n) => n.name), ["alpha", "beta", "gamma"]);
  const flags = Object.fromEntries(discovery.names.map((n) => [n.name, n.flags]));
  assert.equal(flags.alpha, "mj", "alpha has a main.js and a mod.json");
  assert.equal(flags.beta, "j", "beta has only a mod.json");
  assert.equal(flags.gamma, "", "gamma has neither");

  // And a path that is not there names itself as tried and missed.
  const missing = parseDiscovery(runDiscovery(join(root, "nope")));
  assert.equal(missing.ok, false);
  assert.deepEqual(missing.tried, [join(root, "nope")]);
  assert.match(missing.reason, /not a directory/);
  assert.match(missing.reason, /nope/);
});

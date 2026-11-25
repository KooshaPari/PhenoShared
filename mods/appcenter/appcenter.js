// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// appcenter: the pure half. No imports, so the mod (QuickJS, via main.js) and
// the node tests (test/appcenter.test.mjs) run this exact source: every
// decision the center makes is here, and main.js only turns these results into
// elements.
//
// Read-only by construction: nothing in this file reads a file, runs a program
// or writes anything. It is handed the text the discovery command printed and
// the text of one mod.json, and it answers with a model.
//
// Two rules carry it. A registry that cannot be read says so in words and
// names the paths it tried. An applet whose mod.json cannot be read keeps its
// row and says why. A blank pane is never the answer.
//
// The shell program below is kept here, and not in main.js, for one reason: the
// fixture in fixtures/registry.json records the exact program that captured
// it, and the test asserts that this constant is that program. Change the
// program and the test fails until the fixture is captured again.

/** The fixture contract this reads. Anything else is a problem, not a guess. */
export const SCHEMA = "appcenter/1";

/**
 * The program the mod runs to find the registry. It is one small shell script
 * because the host gives a mod a process runner and a file reader, and listing
 * a directory is what the process runner is for.
 *
 * It prints one record per line, tab separated:
 *
 *   try<TAB><path>                 a candidate, in the order candidates are tried
 *   miss<TAB><path><TAB><reason>   that candidate is not usable
 *   path<TAB><path>                the candidate that was used
 *   name<TAB><entry><TAB><flags>   an entry in it; flags: m main.js, l link.js,
 *                                  j mod.json
 *   error<TAB><reason>             no candidate was usable
 *
 * The first candidate is the home one; then XDG_CONFIG_HOME, then
 * HERDR_APP_HOME. The first candidate that is a readable directory wins, and
 * the rest are not tried.
 */
export const DISCOVERY = [
  'emit() { printf \'%s\\t%s\\n\' "$1" "$2"; }',
  'try_path() {',
  '  p="$1"',
  '  if [ -z "$p" ]; then return 1; fi',
  '  emit try "$p"',
  '  if [ ! -d "$p" ]; then emit miss "$p\tnot a directory"; return 1; fi',
  '  if [ ! -r "$p" ] || [ ! -x "$p" ]; then emit miss "$p\tnot readable"; return 1; fi',
  '  emit path "$p"',
  '  for e in "$p"/*/; do',
  '    if [ ! -d "$e" ]; then continue; fi',
  '    b="${e%/}"',
  '    n="${b##*/}"',
  '    f=""',
  '    if [ -f "$e/main.js" ]; then f="${f}m"; fi',
  '    if [ -f "$e/link.js" ]; then f="${f}l"; fi',
  '    if [ -f "$e/mod.json" ]; then f="${f}j"; fi',
  '    emit name "$n\t$f"',
  '  done',
  '  return 0',
  '}',
  'try_path "$1" && exit 0',
  'if [ -n "${XDG_CONFIG_HOME:-}" ]; then',
  '  try_path "$XDG_CONFIG_HOME/herdr-app/mods" && exit 0',
  'fi',
  'if [ -n "${HERDR_APP_HOME:-}" ]; then',
  '  try_path "$HERDR_APP_HOME/mods" && exit 0',
  'fi',
  'emit error "no candidate answered"',
  'exit 0',
].join("\n");

/** The places a mod.json may ask for. Anything else is shown verbatim. */
export const PLACES = ["right", "down", "none"];

/**
 * @typedef {object} Entry
 * @property {string} name the entry's folder name
 * @property {string} flags what the entry holds: m (main.js), l (link.js),
 *   j (mod.json)
 *
 * @typedef {object} Miss
 * @property {string} path the candidate that was not usable
 * @property {string} reason why it was not
 *
 * @typedef {object} Discovery
 * @property {boolean} ok whether a registry directory was found
 * @property {string} path the registry directory that was used
 * @property {string[]} tried every candidate that was tried, in order
 * @property {Miss[]} misses the candidates that were not usable
 * @property {Entry[]} names the entries found in the registry
 * @property {string} reason why the registry could not be read, when it could not
 *
 * @typedef {object} Manifest
 * @property {boolean} ok whether the mod.json could be read
 * @property {string} title the title it wrote, or the empty string
 * @property {string} place the place it wrote, verbatim
 * @property {string} reason why it could not be read, when it could not
 *
 * @typedef {object} Row
 * @property {string} name the entry's folder name
 * @property {string} title the mod.json's title, or the name when it has none
 * @property {string} place the mod.json's place, verbatim
 * @property {"right"|"down"|"none"|"unset"|"other"} placeKind the place, classified
 * @property {string} flags what the entry holds
 * @property {boolean} view whether the entry has a main.js the app can open
 * @property {string} error why the mod.json could not be read, if it could not
 *
 * @typedef {object} Registry
 * @property {boolean} ok whether the registry could be read
 * @property {string} path the registry directory that was used
 * @property {Row[]} rows one row per entry, sorted by title then name
 * @property {string} reason why the registry could not be read, when it could not
 *
 * @typedef {{text: string|null, error: string}} Read one file, as the host read it
 */

/** A string, or the empty string when the value is missing. */
/** @param {any} value */
function str(value) {
  return value === null || value === undefined ? "" : String(value);
}

/** The first line of some text, cut to a length that fits in a row. */
/** @param {any} text @param {number} max */
function firstLine(text, max) {
  const line = String(text ?? "").split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  return line.length > max ? line.slice(0, max - 1) + "…" : line;
}

/**
 * Two strings compared the same way everywhere: lowercased, then by code unit.
 * `localeCompare` is not in QuickJS, and a locale would make the order depend
 * on the machine.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compare(a, b) {
  const x = str(a).toLowerCase();
  const y = str(b).toLowerCase();
  if (x < y) return -1;
  if (x > y) return 1;
  return 0;
}

/**
 * Reads the output of the discovery program.
 *
 * A registry that could not be read is not an empty registry: it says why, and
 * it names every path it tried, so a reader can go and look at one of them.
 * @param {string} text
 * @returns {Discovery}
 */
export function parseDiscovery(text) {
  /** @type {Discovery} */
  const out = { ok: false, path: "", tried: [], misses: [], names: [], reason: "" };
  if (typeof text !== "string" || !text.trim()) {
    out.reason = "the discovery command printed nothing";
    return out;
  }
  let error = "";
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\r$/, "");
    if (!line.trim()) continue;
    const parts = line.split("\t");
    if (parts[0] === "try") {
      if (parts[1]) out.tried.push(parts[1]);
    } else if (parts[0] === "miss") {
      out.misses.push({ path: parts[1] ?? "", reason: parts[2] ?? "not usable" });
    } else if (parts[0] === "path") {
      if (!out.path && parts[1]) out.path = parts[1];
    } else if (parts[0] === "name") {
      if (parts[1]) out.names.push({ name: parts[1], flags: parts[2] ?? "" });
    } else if (parts[0] === "error") {
      error = parts.slice(1).join(" ").trim();
    }
  }
  if (!out.path) {
    // Every path that was tried is named once, with what it answered. A path
    // that was tried and left no record still appears: it was tried.
    const attempts = out.tried.map((path) => {
      const miss = out.misses.find((m) => m.path === path);
      return `${path} (${miss ? miss.reason : "not usable"})`;
    });
    const why = attempts.length ? attempts.join("; ") : error || "nothing was found";
    out.reason = `no registry directory found; tried ${why}`;
    return out;
  }
  out.ok = true;
  return out;
}

/**
 * Reads one mod.json. A file that is not there, a file that cannot be read and
 * a file that is not JSON are three different failures, and each says which.
 * @param {string|null} text the file's text, or null when it is not there
 * @param {string} [readError] why the host could not read it, if it could not
 * @returns {Manifest}
 */
export function parseManifest(text, readError) {
  if (readError) {
    return { ok: false, title: "", place: "", reason: `could not be read: ${readError}` };
  }
  if (text === null || text === undefined) {
    return { ok: false, title: "", place: "", reason: "no mod.json" };
  }
  const body = String(text);
  if (!body.trim()) {
    return { ok: false, title: "", place: "", reason: "mod.json is empty" };
  }
  let value;
  try {
    value = JSON.parse(body);
  } catch (_e) {
    return { ok: false, title: "", place: "", reason: `mod.json is not JSON: ${firstLine(body, 60)}` };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, title: "", place: "", reason: "mod.json is not an object" };
  }
  return { ok: true, title: str(value.title), place: str(value.place), reason: "" };
}

/**
 * The place, classified. A place nobody declared is kept as "other" rather
 * than dropped, and the row shows what was written.
 * @param {string} place
 * @returns {"right"|"down"|"none"|"unset"|"other"}
 */
export function placeKind(place) {
  const p = str(place).trim().toLowerCase();
  if (p === "right" || p === "down" || p === "none") return p;
  if (!p) return "unset";
  return "other";
}

/**
 * The registry: one row per entry, sorted by title and then by name.
 *
 * An entry whose mod.json could not be read keeps its row, with the title it
 * would have had (its own name) and the reason it has nothing else.
 * @param {Discovery|null} discovery
 * @param {Record<string, Read>} entries what the host read of each mod.json
 * @returns {Registry}
 */
export function buildRegistry(discovery, entries) {
  if (!discovery || !discovery.ok) {
    return {
      ok: false,
      path: discovery?.path ?? "",
      rows: [],
      reason: discovery?.reason || "the registry could not be read",
    };
  }
  /** @type {Row[]} */
  const rows = [];
  for (const entry of discovery.names) {
    const name = str(entry.name);
    if (!name) continue;
    const read = entries && entries[name] ? entries[name] : { text: null, error: "" };
    const manifest = parseManifest(read.text ?? null, read.error ?? "");
    const title = manifest.title.trim() ? manifest.title : name;
    rows.push({
      name,
      title,
      place: manifest.place,
      placeKind: placeKind(manifest.place),
      flags: str(entry.flags),
      // Only an entry with a main.js is a view the app can open in a pane.
      view: str(entry.flags).includes("m"),
      error: manifest.reason,
    });
  }
  rows.sort((a, b) => compare(a.title, b.title) || compare(a.name, b.name));
  return { ok: true, path: discovery.path, rows, reason: "" };
}

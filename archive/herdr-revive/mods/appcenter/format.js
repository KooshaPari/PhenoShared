// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// format: how the center spells what it found. No imports, so the mod and the
// node tests run this exact source.
//
// appcenter.js decides what the registry means; this file decides how a place,
// an unreadable registry and a just-opened applet are written. Nothing here
// reads anything: it is handed values and answers with text.
//
// One rule carries it: a thing that could not be read says why, in words, and
// the line is never empty. A blank pane is never the answer.

/** A string, or the empty string when the value is missing. */
/** @param {any} value */
function str(value) {
  return value === null || value === undefined ? "" : String(value);
}

/**
 * The line the pane shows when the registry could not be read. It names the
 * reason, and the reason names the paths that were tried.
 * @param {string} title
 * @param {string} reason
 * @returns {string}
 */
export function unavailableLine(title, reason) {
  return `${str(title)}: unavailable — ${str(reason) || "the registry could not be read"}`;
}

/**
 * The line the pane shows while the registry is still being read. A registry
 * that has not been read yet is not one that could not be read, and it says so.
 * @param {string} title
 * @returns {string}
 */
export function readingLine(title) {
  return `${str(title)}: reading…`;
}

/**
 * The line the pane shows when the registry was read and holds nothing. It is
 * never empty either: a registry with no entries still says so.
 * @param {string} title
 * @returns {string}
 */
export function emptyLine(title) {
  return `${str(title)}: no applets found`;
}

/**
 * The line the pane shows after an applet was opened. It is the name of the
 * applet and nothing else: the pane is a list, not a log.
 * @param {string} name
 * @returns {string}
 */
export function openedLine(name) {
  return `opened ${str(name)}`;
}

/**
 * The place, spelled for a row: the place the applet asked for, or the fact
 * that it asked for none. A place nobody declared is shown as it was written.
 * @param {"right"|"down"|"none"|"unset"|"other"} kind
 * @param {string} raw
 * @returns {string}
 */
export function placeLabel(kind, raw) {
  if (kind === "right" || kind === "down" || kind === "none") return kind;
  if (kind === "unset") return "no place";
  return `place: ${str(raw) || "(empty)"}`;
}

/**
 * The line a row shows when its mod.json could not be read. The row keeps its
 * place in the list; this is what it says instead of a title.
 * @param {string} reason
 * @returns {string}
 */
export function errorLine(reason) {
  return `unreadable — ${str(reason) || "the mod.json could not be read"}`;
}

/**
 * The line a row shows when it has no view to open: the folder is there, but
 * the app has nothing to show in it.
 * @returns {string}
 */
export function noViewLine() {
  return "not a view — no main.js";
}

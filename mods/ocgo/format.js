// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// format: how a reading is spelled. No imports, so the mod and the node tests
// run this exact source.
//
// ocgo.js decides what a payload means; this file decides how a number, a
// timestamp and an unreadable section are written. Nothing here reads a
// payload: it is handed values and answers with text.
//
// Two rules carry it: a value the CLI did not write reads as "unknown", never
// as zero, and an unreadable section always says why in words.

/** A number, or zero when the value is not a number. Never NaN. */
/** @param {any} value */
function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** A string, or the empty string when the value is missing. */
/** @param {any} value */
function str(value) {
  return value === null || value === undefined ? "" : String(value);
}

/**
 * A percentage, spelled with one decimal only when it needs one.
 * @param {number} value
 * @returns {string}
 */
export function fmtPct(value) {
  const n = num(value);
  const rounded = Math.round(n * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}%`;
}

/**
 * A count, spelled short: 765899 becomes "765.9k".
 * @param {number} value
 * @returns {string}
 */
export function fmtCount(value) {
  const n = num(value);
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (abs >= 1e4) return `${(n / 1e3).toFixed(0)}k`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return String(Math.round(n));
}

/**
 * A count of plans, spelled with two decimals. A plan is one key's whole
 * window, so this is a count and not a percent: 0.17 is a sixth of a window,
 * 10.25 is ten windows and a quarter.
 * @param {number} value
 * @returns {string}
 */
export function fmtPlan(value) {
  return num(value).toFixed(2);
}

/**
 * A number of hours, spelled as hours or days.
 * @param {number} value
 * @returns {string}
 */
export function fmtHours(value) {
  const n = num(value);
  if (n >= 48) return `${(n / 24).toFixed(1)}d`;
  if (n >= 1) return `${n.toFixed(n >= 10 ? 0 : 1)}h`;
  return `${Math.round(n * 60)}m`;
}

/**
 * A duration in nanoseconds, spelled as hours or days. The CLI counts
 * blackouts in nanoseconds, so this is the one place that knows it.
 * @param {number} ns
 * @returns {string}
 */
export function fmtDurationNs(ns) {
  return fmtHours(num(ns) / 3.6e12);
}

/**
 * How long until a timestamp, or how long since it. A timestamp the CLI did
 * not write (its zero time) reads as "unknown", never as "now".
 * @param {string} iso
 * @param {number} now milliseconds since the epoch
 * @returns {string}
 */
export function fmtUntil(iso, now) {
  const text = str(iso);
  if (!text) return "unknown";
  const at = Date.parse(text);
  if (!Number.isFinite(at)) return "unknown";
  // 0001-01-01 is the CLI's "never": it is the zero time, not a real moment.
  if (at < Date.UTC(2000, 0, 1)) return "unknown";
  const ms = at - num(now);
  const abs = Math.abs(ms);
  const mins = Math.round(abs / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  let span;
  if (days > 0) span = `${days}d${rest > 0 ? ` ${rest}h` : ""}`;
  else if (hours > 0) span = `${hours}h${mins % 60 > 0 ? ` ${mins % 60}m` : ""}`;
  else span = `${Math.max(mins, 0)}m`;
  return ms >= 0 ? `in ${span}` : `${span} ago`;
}

/**
 * The line a whole section shows when it could not be read. It is never
 * empty: an unreadable section says why.
 * @param {string} title
 * @param {string} reason
 * @returns {string}
 */
export function unavailableLine(title, reason) {
  return `${title}: unavailable — ${str(reason) || "the command could not be run"}`;
}

/**
 * The line a section shows while its command is still running. A section that
 * has not been read yet is not an unavailable one, and it says so.
 * @param {string} title
 * @returns {string}
 */
export function readingLine(title) {
  return `${str(title)}: reading…`;
}

/**
 * The line a section shows when the command ran but reported nothing. It is
 * never empty either: a section with no rows still says so.
 * @param {string} title
 * @returns {string}
 */
export function emptyLine(title) {
  return `${str(title)}: nothing reported`;
}

/**
 * The window's label, in the order the sections show them.
 * @param {string} kind
 * @returns {string}
 */
export function windowLabel(kind) {
  const text = str(kind);
  if (text === "5h") return "5 hours";
  if (text === "Weekly") return "Weekly";
  if (text === "Monthly") return "Monthly";
  return text || "window";
}

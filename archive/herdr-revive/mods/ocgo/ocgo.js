// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// ocgo: the pure half. No imports, so the mod (QuickJS, via main.js) and the
// node tests run this exact source.
//
// Every decision this console makes is here: what a payload means, what a row
// says, and when a section is "unavailable" rather than empty. main.js only
// turns these results into elements, and format.js only spells them out.
//
// Nothing in this file runs a program, reads a file or writes anything. It is
// handed the text a command printed and answers with a model. The one rule
// that matters: a section that cannot be read says so, in words, and never
// renders as nothing.

/** The fixture contract this reads. */
export const SCHEMA = "ocgo/1";

/**
 * The three commands, and the section each one feeds. The `args` are what the
 * mod runs; the `source` is what the README and the pane name the command.
 * @typedef {object} Command
 * @property {"usage"|"burn"|"capacity"} section
 * @property {string} title the section's heading
 * @property {string[]} args the arguments, after the program name
 * @property {string} source the command a reader can run
 */

/** @type {Command[]} */
export const COMMANDS = [
  { section: "usage", title: "Usage", args: ["usage", "--json"], source: "ocgo usage --json" },
  { section: "burn", title: "Burn", args: ["burn", "--json"], source: "ocgo burn --json" },
  { section: "capacity", title: "Capacity", args: ["capacity", "--json"], source: "ocgo capacity --json" },
];

/** The window kinds, in the order they are shown: shortest first. */
export const WINDOWS = ["5h", "Weekly", "Monthly"];

/**
 * @typedef {object} UsageWindow
 * @property {string} kind the window's label ("5h", "Weekly", "Monthly")
 * @property {number} used how much of the window is used, in percent
 * @property {string} resetsAt when the window resets, as the CLI wrote it
 * @property {string} status what the CLI said about the window ("ok", "rate-limited")
 *
 * @typedef {object} UsageKey
 * @property {string} name the key's environment-variable name
 * @property {string} provider which pool the key belongs to
 * @property {UsageWindow[]} windows the windows this key has
 * @property {string} error what the CLI could not read for this key, if anything
 *
 * @typedef {object} BurnWindow
 * @property {string} kind
 * @property {number} keys how many keys share the window
 * @property {number} percentNow how full the window is now, in percent
 * @property {number} percentProj how full it is projected to get
 * @property {number} plansUsed how many plans the window has spent
 * @property {number} plansProjected how many plans it is projected to spend
 * @property {number} capped how many keys the projection had to cap
 * @property {string} resetsAt
 * @property {number} blackoutNs how long the window is dark, in nanoseconds
 * @property {string} firstDark when the window first goes dark
 * @property {number} peakUtil the highest utilisation the projection saw
 * @property {string} blackoutFrom when the next blackout starts
 * @property {string} blackoutTo when the next blackout ends
 * @property {number} blackoutHours how long the next blackout lasts, in hours
 * @property {number} blackoutSteps how many projected hours are dark
 *
 * @typedef {object} BurnProvider
 * @property {string} provider
 * @property {number} keys how many keys the provider has
 * @property {number} injections how many windows the projection had to inject
 * @property {BurnWindow[]} windows
 *
 * @typedef {object} CapacityWindow
 * @property {string} kind
 * @property {boolean} available whether the provider can serve this window
 * @property {number} headroom the pool's free capacity, as a percent of one
 *   key's window: a pool of six keys can hold more than one window's worth
 * @property {number} headroomPct how much demand the free window still fits
 * @property {number} pctPerHour how fast the window is consumed, per hour
 * @property {number} requestsSupported how many requests the window can still serve
 * @property {number} hoursSupported how many hours of demand the window covers
 * @property {string} exhaustAt when the window runs out
 *
 * @typedef {object} CapacityProvider
 * @property {string} provider
 * @property {number} requests the measured demand
 * @property {number} requestsPerHour the measured demand, per hour
 * @property {CapacityWindow[]} windows
 *
 * @typedef {object} Measured
 * @property {number} sessions how many sessions were measured
 * @property {number} requests how many requests were measured
 * @property {number} reqPerHourPerChat requests per hour, per chat
 * @property {number} chatsPerHour chats per hour
 * @property {number} maxConcurrency the highest number of chats at once
 * @property {string} since when the measurement starts
 *
 * @typedef {object} UsageSection
 * @property {boolean} ok whether the command could be read
 * @property {string} reason why not, when it could not be read
 * @property {UsageKey[]} keys
 *
 * @typedef {object} BurnSection
 * @property {boolean} ok
 * @property {string} reason
 * @property {BurnProvider[]} providers
 *
 * @typedef {object} CapacitySection
 * @property {boolean} ok
 * @property {string} reason
 * @property {CapacityProvider[]} providers
 * @property {Measured} measured
 *
 * @typedef {object} Section
 * @property {boolean} ok
 * @property {string} reason
 */

/**
 * The semantic tone of a reading: "done", "working", "blocked" or "muted".
 * main.js maps the name to a theme colour; this module never names a colour,
 * so the decision can be tested without a theme.
 * @typedef {"done"|"working"|"blocked"|"muted"} Tone
 */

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

/** The first line of some text, cut to a length that fits in a row. */
/** @param {any} text @param {number} max */
function firstLine(text, max) {
  const line = String(text ?? "").split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  return line.length > max ? line.slice(0, max - 1) + "…" : line;
}

/**
 * Parses the text a command printed. A payload that is not JSON is not a
 * reading, and a reading that is not JSON says why in words.
 * @param {string} text
 * @returns {{ok: boolean, value: any, reason: string}}
 */
function parseJson(text) {
  if (typeof text !== "string" || !text.trim()) {
    return { ok: false, value: null, reason: "the command printed nothing" };
  }
  try {
    return { ok: true, value: JSON.parse(text), reason: "" };
  } catch (_e) {
    return { ok: false, value: null, reason: `the output was not JSON: ${firstLine(text, 80)}` };
  }
}

/** An object that is safe to read fields from. */
/** @param {any} value */
function obj(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

/**
 * The reading for a command that could not be run. The pane shows this row;
 * it never shows nothing.
 * @param {string} reason
 * @returns {Section}
 */
export function unavailable(reason) {
  return { ok: false, reason: str(reason) || "the command could not be run" };
}

/**
 * How much of a window is used, as a number a bar can be drawn from: never
 * below zero, never above the window.
 * @param {number} used
 * @returns {number}
 */
export function barPct(used) {
  const n = num(used);
  if (n <= 0) return 0;
  return n >= 100 ? 100 : n;
}

/**
 * The tone of a usage window: a window the CLI calls fine is done, anything
 * else is blocked, because a rate-limited window is not a quiet one.
 * @param {string} status
 * @returns {Tone}
 */
export function toneForStatus(status) {
  return str(status).toLowerCase() === "ok" ? "done" : "blocked";
}

/**
 * The tone of a burn window: a projection past the window is blocked, a
 * window nearly full is working, anything else is done.
 * @param {number} percentNow
 * @param {number} percentProj
 * @returns {Tone}
 */
export function toneForBurn(percentNow, percentProj) {
  if (num(percentProj) > 100) return "blocked";
  if (num(percentNow) >= 90) return "blocked";
  if (num(percentNow) >= 70) return "working";
  return "done";
}

/**
 * The tone of a capacity window: little headroom is blocked, some is working,
 * plenty is done.
 * @param {number} headroom
 * @returns {Tone}
 */
export function toneForHeadroom(headroom) {
  const n = num(headroom);
  if (n <= 0) return "blocked";
  if (n < 25) return "blocked";
  if (n < 60) return "working";
  return "done";
}

/**
 * The windows of a usage key, in the order they are shown: the known kinds
 * first, then anything else the CLI reported, so a new kind is still shown
 * rather than dropped.
 * @param {any} raw
 * @returns {UsageWindow[]}
 */
function usageWindows(raw) {
  const source = obj(raw);
  /** @type {UsageWindow[]} */
  const out = [];
  const kinds = [...WINDOWS, ...Object.keys(source).filter((k) => !WINDOWS.includes(k))];
  for (const kind of kinds) {
    const w = source[kind];
    if (!w || typeof w !== "object") continue;
    out.push({
      kind: str(w.Kind) || kind,
      used: num(w.Used),
      resetsAt: str(w.ResetsAt),
      status: str(w.Status) || "unknown",
    });
  }
  return out;
}

/**
 * One key's reading. A key the CLI could not read still gets a row: its
 * error is the row.
 * @param {any} entry
 * @returns {UsageKey}
 */
function usageKey(entry) {
  const e = obj(entry);
  return {
    name: str(e.Name) || "(unnamed key)",
    provider: str(e.Provider) || "unknown",
    windows: usageWindows(e.Windows),
    error: e.Err ? str(e.Err) : "",
  };
}

/**
 * Reads the output of `ocgo usage --json`.
 * @param {string} text
 * @returns {UsageSection}
 */
export function parseUsage(text) {
  const parsed = parseJson(text);
  if (!parsed.ok) return { ok: false, reason: parsed.reason, keys: [] };
  if (!Array.isArray(parsed.value)) return { ok: false, reason: "the output was not a list of keys", keys: [] };
  return { ok: true, reason: "", keys: parsed.value.map(usageKey) };
}

/**
 * The next blackout in a simulation: the first run of consecutive dark steps,
 * and how much of the horizon is dark in all. Null when nothing in the
 * horizon is dark.
 *
 * The two counts are different on purpose: the run is what a reader waits
 * through, the horizon is what the window loses in total.
 * @param {any[]} steps
 * @returns {{from: string, to: string, hours: number, steps: number}|null}
 */
export function forwardBlackout(steps) {
  if (!Array.isArray(steps)) return null;
  let dark = 0;
  let start = -1;
  for (let i = 0; i < steps.length; i += 1) {
    if (!obj(steps[i]).Blocked) continue;
    dark += 1;
    if (start < 0) start = i;
  }
  if (start < 0) return null;
  let end = start;
  while (end + 1 < steps.length && obj(steps[end + 1]).Blocked) end += 1;
  return {
    from: str(obj(steps[start]).At),
    to: str(obj(steps[end]).At),
    hours: end - start + 1,
    steps: dark,
  };
}

/**
 * One burn window's reading.
 * @param {string} kind
 * @param {any} raw
 * @returns {BurnWindow}
 */
function burnWindow(kind, raw) {
  const w = obj(raw);
  const sim = obj(w.Sim);
  const forward = forwardBlackout(Array.isArray(sim.Steps) ? sim.Steps : null);
  return {
    kind: str(w.Kind) || kind,
    keys: num(w.Keys),
    percentNow: num(w.PercentNow),
    percentProj: num(w.PercentProj),
    plansUsed: num(w.PlansUsed),
    plansProjected: num(w.PlansProjected),
    capped: num(w.Capped),
    resetsAt: str(w.ResetsAt),
    blackoutNs: num(w.Blackout),
    firstDark: str(w.FirstDark),
    peakUtil: num(w.PeakUtil),
    blackoutFrom: forward ? forward.from : "",
    blackoutTo: forward ? forward.to : "",
    blackoutHours: forward ? forward.hours : 0,
    blackoutSteps: forward ? forward.steps : 0,
  };
}

/**
 * Reads the output of `ocgo burn --json`.
 * @param {string} text
 * @returns {BurnSection}
 */
export function parseBurn(text) {
  const parsed = parseJson(text);
  if (!parsed.ok) return { ok: false, reason: parsed.reason, providers: [] };
  if (!Array.isArray(parsed.value)) return { ok: false, reason: "the output was not a list of providers", providers: [] };
  /** @type {BurnProvider[]} */
  const providers = [];
  for (const entry of parsed.value) {
    const p = obj(entry);
    const source = obj(p.Windows);
    /** @type {BurnWindow[]} */
    const windows = [];
    const kinds = [...WINDOWS, ...Object.keys(source).filter((k) => !WINDOWS.includes(k))];
    for (const kind of kinds) {
      if (!source[kind] || typeof source[kind] !== "object") continue;
      windows.push(burnWindow(kind, source[kind]));
    }
    providers.push({
      provider: str(p.Provider) || "unknown",
      keys: num(p.Keys),
      injections: num(p.Injections),
      windows,
    });
  }
  return { ok: true, reason: "", providers };
}

/**
 * One capacity window's reading. The headroom a bar is drawn from is the
 * provider's free share of the window; the projection's own headroom is a
 * multiple of the demand, so the two are kept apart.
 * @param {string} kind
 * @param {any} raw
 * @param {any} headroom
 * @param {any} requestsSupported
 * @param {any} hoursSupported
 * @returns {CapacityWindow}
 */
function capacityWindow(kind, raw, headroom, requestsSupported, hoursSupported) {
  const w = obj(raw);
  return {
    kind: str(w.Kind) || kind,
    available: w.Available === undefined ? true : Boolean(w.Available),
    headroom: num(headroom),
    headroomPct: num(w.HeadroomPct),
    pctPerHour: num(w.PctPerHour),
    requestsSupported: num(requestsSupported),
    hoursSupported: num(hoursSupported),
    exhaustAt: str(w.ExhaustAt),
  };
}

/**
 * The measured demand, as the CLI reported it.
 * @param {any} raw
 * @returns {Measured}
 */
function measured(raw) {
  const m = obj(raw);
  return {
    sessions: num(m.Sessions),
    requests: num(m.Requests),
    reqPerHourPerChat: num(m.ReqPerHourPerChat),
    chatsPerHour: num(m.ChatsPerHour),
    maxConcurrency: num(m.MaxConcurrency),
    since: str(m.Since),
  };
}

/**
 * Reads the output of `ocgo capacity --json`.
 * @param {string} text
 * @returns {CapacitySection}
 */
export function parseCapacity(text) {
  const parsed = parseJson(text);
  if (!parsed.ok) return { ok: false, reason: parsed.reason, providers: [], measured: measured(null) };
  const body = obj(parsed.value);
  if (!Array.isArray(body.capacity)) {
    return { ok: false, reason: "the output had no capacity list", providers: [], measured: measured(body.measured) };
  }
  /** @type {CapacityProvider[]} */
  const providers = [];
  for (const entry of body.capacity) {
    const p = obj(entry);
    const source = obj(p.Projection);
    const headroom = obj(p.Headroom);
    const requests = obj(p.RequestsSupported);
    const hours = obj(p.HoursSupported);
    /** @type {CapacityWindow[]} */
    const windows = [];
    const kinds = [...WINDOWS, ...Object.keys(source).filter((k) => !WINDOWS.includes(k))];
    for (const kind of kinds) {
      if (!source[kind] || typeof source[kind] !== "object") continue;
      windows.push(capacityWindow(kind, source[kind], headroom[kind], requests[kind], hours[kind]));
    }
    providers.push({
      provider: str(p.Provider) || "unknown",
      requests: num(p.Requests),
      requestsPerHour: num(p.RequestsPerHour),
      windows,
    });
  }
  return { ok: true, reason: "", providers, measured: measured(body.measured) };
}


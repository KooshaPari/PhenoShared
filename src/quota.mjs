#!/usr/bin/env node
// src/quota.mjs - koosh.quota-guard
//
// Read-only local quota watcher for Herdr. Zero npm dependencies.
//
// HARD GUARANTEE (see README):
//   * no network access of its own (no fetch, no http, no sockets)
//   * no model API call, no `codex` and no `opencode` invocation
//   * the only subprocesses are `jcode usage --json` (jcode's own local status
//     command, which spends no generation quota) and `herdr` for metadata /
//     notifications. Both are argv-only, spawned with a timeout, failures
//     swallowed.
//
// Modes:
//   --startup            one cheap check per herdr server start (quiet)
//   --check              gather + notify on threshold crossings + refresh badge
//   --status             gather + print plain text, never notifies, never
//                        requires herdr (works outside a pane)
//   --watch --interval N pane UI, compact table, refresh every N seconds, q quits
//
// Exit codes (--check / --status): 0 all sources ok, 1 partial, 2 nothing read.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { resolveStateDir, readSeen, writeSeenAtomic, readBudgets } from './state.mjs';

export const THRESHOLDS = Object.freeze({ warn: 70, hard: 90 });
export const METADATA_SOURCE = 'koosh:quota';
export const METADATA_TTL_MS = 900000;
export const MAX_TOKEN_LEN = 80;
export const MAX_TOKENS = 16;
export const HERDR_CALL_TIMEOUT_MS = 2000;

// ---------------------------------------------------------------------------
// small helpers
// ---------------------------------------------------------------------------

const SQUASH_WS = /\s+/g;

function toNumber(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function homeDir(env = process.env) {
  return env.USERPROFILE || env.HOME || os.homedir();
}

export function parseResetMs(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    if (value > 1e12) return value; // already milliseconds
    if (value > 1e9) return value * 1000; // unix seconds
    return null;
  }
  if (typeof value === 'string') {
    const t = Date.parse(value);
    if (!Number.isNaN(t)) return t;
    const n = Number(value);
    if (Number.isFinite(n)) return parseResetMs(n);
  }
  return null;
}

export function formatResetIn(seconds) {
  const n = toNumber(seconds);
  if (n === null) return 'unknown';
  if (n <= 0) return 'now';
  const total = Math.round(n);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  if (mins > 0) return `${mins}m`;
  return `${total}s`;
}

/** Compact form safe to use as a single metadata token value. */
export function compactTokenValue(value, budget = MAX_TOKEN_LEN) {
  const s = String(value === null || value === undefined ? '' : value)
    .replace(SQUASH_WS, '')
    .replace(/[^\x20-\x7e]/g, '');
  return s.slice(0, budget) || 'unknown';
}

export function windowLabelFromMinutes(minutes) {
  const min = toNumber(minutes);
  if (min === null || min <= 0) return null;
  const days = min / 1440;
  if (Math.abs(days - 7) < 0.05) return '7d';
  if (Math.abs(days - 1) < 0.05) return '1d';
  if (Math.abs(min / 60 - 5) < 0.05) return '5h';
  if (min % 1440 === 0) return `${min / 1440}d`;
  if (min % 60 === 0) return `${min / 60}h`;
  return `${min}m`;
}

export function canonicalProvider(name) {
  const s = String(name === null || name === undefined ? '' : name).toLowerCase();
  if (/opencode[-_ ]?go/.test(s)) return 'opencode-go';
  if (/opencode/.test(s)) return 'opencode';
  if (/codex|openai|chatgpt/.test(s)) return 'openai';
  if (/minimax/.test(s)) return 'minimax';
  if (/copilot|github/.test(s)) return 'copilot';
  if (/anthropic|claude/.test(s)) return 'anthropic';
  if (/gemini|google/.test(s)) return 'google';
  return s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'unknown';
}

export function canonicalWindow(name, minutes) {
  const fromMinutes = windowLabelFromMinutes(minutes);
  if (fromMinutes) return fromMinutes;
  const s = String(name === null || name === undefined ? '' : name).toLowerCase();
  if (/7[-_ ]?d(ay)?/.test(s) || /week/.test(s)) return '7d';
  if (/5[-_ ]?(h|hour)/.test(s)) return '5h';
  if (/24[-_ ]?h|1[-_ ]?d(ay)/.test(s)) return '1d';
  if (/month/.test(s)) return '1mo';
  if (/budget/.test(s)) return 'budget';
  return s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'limit';
}

export function displayProvider(key, original) {
  const map = {
    openai: 'OpenAI',
    'opencode-go': 'OpenCode Go',
    opencode: 'OpenCode',
    minimax: 'MiniMax',
    copilot: 'Copilot',
    anthropic: 'Anthropic',
    google: 'Google',
  };
  if (map[key]) return map[key];
  const cleaned = String(original || key)
    .replace(/\s*\([^)]*\*[^)]*\)/g, '')
    .replace(/\s*\((?:API key|ChatGPT|OAuth)\)/gi, '')
    .trim();
  return cleaned || key;
}

/** Normalise one quota window into the internal shape. Defensive by design. */
export function makeWindow(input) {
  const provider = String(input.provider || 'unknown');
  const providerKey = canonicalProvider(provider);
  const windowKey = canonicalWindow(input.window, input.windowMinutes);
  const percent = toNumber(input.percent);
  const resetsAtMs = parseResetMs(input.resets_at);
  const resetIn =
    input.reset_in ||
    (resetsAtMs !== null ? formatResetIn((resetsAtMs - Date.now()) / 1000) : 'unknown');
  const resetId = input.resets_at !== undefined && input.resets_at !== null
    ? String(input.resets_at)
    : resetsAtMs !== null
      ? String(resetsAtMs)
      : 'none';
  return {
    provider,
    providerKey,
    display: displayProvider(providerKey, provider),
    window: String(input.window || 'limit'),
    windowKey,
    percent: percent === null ? 0 : percent,
    resets_at: resetId === 'none' ? null : resetId,
    resetsAtMs,
    reset_in: String(resetIn),
    source: input.source || 'unknown',
    key: `${providerKey}|${windowKey}|${resetId}`,
  };
}

// ---------------------------------------------------------------------------
// jcode usage --json
// ---------------------------------------------------------------------------
// Two shapes exist in the wild:
//   1. multi-provider: { "providers": [ { provider_name, limits:[...], ... } ] }
//      (this is what `jcode usage --json` prints on this host, 2026-11-21)
//   2. single-provider (as seen in 05-quota-sources.md):
//      { "provider_name": "...", "limits": [...] }
// Both are accepted; anything else throws and becomes a parse-error record.

export function parseJcodeUsage(data) {
  const windows = [];
  const providers = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('jcode usage: not a JSON object');
  }

  let list = null;
  if (Array.isArray(data.providers)) list = data.providers;
  else if (Array.isArray(data.limits) || typeof data.provider_name === 'string') list = [data];
  if (!list) throw new Error('jcode usage: unexpected shape (no providers/limits)');

  for (const p of list) {
    if (!p || typeof p !== 'object') continue;
    const name = typeof p.provider_name === 'string' ? p.provider_name : 'unknown';
    const banked = p.banked_reset && typeof p.banked_reset === 'object' ? p.banked_reset : null;
    providers.push({
      name,
      error: typeof p.error === 'string' ? p.error : null,
      banked: banked
        ? {
            available_count: toNumber(banked.available_count),
            limit_reached: banked.limit_reached === true,
            next_available_at: banked.next_available_at ?? null,
          }
        : null,
    });

    const limits = Array.isArray(p.limits) ? p.limits : [];
    for (const l of limits) {
      if (!l || typeof l !== 'object') continue;
      const pct = toNumber(l.usage_percent);
      if (pct === null) continue; // a limit without a percentage is not actionable
      windows.push(
        makeWindow({
          provider: name,
          window: typeof l.name === 'string' ? l.name : 'limit',
          percent: pct,
          resets_at: l.resets_at ?? null,
          reset_in: typeof l.reset_in === 'string' ? l.reset_in : null,
          source: 'jcode',
        })
      );
    }
  }
  return { providers, windows };
}

// ---------------------------------------------------------------------------
// Codex rollout jsonl
// ---------------------------------------------------------------------------

/**
 * Scan a jsonl blob backwards for the newest payload.rate_limits record whose
 * `primary` is non-null. Newest Codex sessions always write an all-null
 * variant, so a forward scan is wrong.
 */
export function parseCodexLines(text) {
  const lines = String(text === null || text === undefined ? '' : text).split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i].trim();
    if (!line || line.indexOf('"rate_limits"') === -1) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    const payload = obj && obj.payload;
    const rl = payload && payload.rate_limits;
    if (!rl || typeof rl !== 'object') continue;

    const primary = rl.primary;
    if (!primary || typeof primary.used_percent !== 'number') continue;

    const windows = [];
    const slots = [
      ['primary', rl.primary],
      ['secondary', rl.secondary],
    ];
    for (const [slot, val] of slots) {
      if (!val || typeof val.used_percent !== 'number') continue;
      const minutes =
        typeof val.window_minutes === 'number' && Number.isFinite(val.window_minutes)
          ? val.window_minutes
          : null;
      const resetsAtMs = parseResetMs(val.resets_at);
      windows.push(
        makeWindow({
          provider: 'OpenAI (Codex)',
          window: windowLabelFromMinutes(minutes) || slot,
          windowMinutes: minutes,
          percent: val.used_percent,
          resets_at: resetsAtMs !== null ? new Date(resetsAtMs).toISOString() : null,
          reset_in: resetsAtMs !== null ? formatResetIn((resetsAtMs - Date.now()) / 1000) : null,
          source: 'codex-rollout',
        })
      );
    }
    if (!windows.length) continue;
    return {
      windows,
      plan: typeof rl.plan_type === 'string' ? rl.plan_type : null,
      at: typeof obj.timestamp === 'string' ? obj.timestamp : null,
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// merging + thresholds
// ---------------------------------------------------------------------------

/**
 * Collapse the same (provider, window) coming from different sources.
 * jcode is authoritative; otherwise keep the highest percentage.
 */
export function mergeWindows(windows) {
  const bySoftKey = new Map();
  for (const w of windows) {
    if (!w) continue;
    const soft = `${w.providerKey}|${w.windowKey}`;
    const prev = bySoftKey.get(soft);
    if (!prev) {
      bySoftKey.set(soft, w);
      continue;
    }
    if (prev.source === 'jcode' && w.source !== 'jcode') continue;
    if (w.source === 'jcode' || w.percent > prev.percent) bySoftKey.set(soft, w);
  }
  return Array.from(bySoftKey.values()).sort((a, b) => b.percent - a.percent);
}

export function levelFor(percent, thresholds = THRESHOLDS) {
  const pct = toNumber(percent);
  if (pct === null) return 0;
  if (pct >= thresholds.hard) return 2;
  if (pct >= thresholds.warn) return 1;
  return 0;
}

export const LEVEL_NAMES = Object.freeze({ 0: 'ok', 1: 'warn', 2: 'hard' });

const PRUNE_AGE_MS = 30 * 24 * 3600 * 1000;

/**
 * Compare current windows against the seen map.
 *
 * A crossing is recorded only when the level rises (0->warn, warn->hard).
 * Re-running at the same level produces no second notification, which is the
 * "one notification per window" guarantee. A genuine escalation (70 -> 90)
 * still notifies once, because warn and hard mean different things.
 *
 * Entries are pruned once their reset time has passed (window rolled over) or
 * when they are older than 30 days, so the file cannot grow without bound.
 * Entries not in the active set are otherwise retained, so a transient source
 * outage cannot cause a duplicate notification.
 */
export function evaluateCrossings(windows, seen, thresholds = THRESHOLDS, now = Date.now()) {
  const previous = seen && seen.windows && typeof seen.windows === 'object' ? seen.windows : {};
  const next = {};
  const crossings = [];
  const active = new Set();
  const iso = new Date(now).toISOString();

  for (const w of windows) {
    const level = levelFor(w.percent, thresholds);
    const old = previous[w.key];
    const oldLevel = old && Number.isFinite(old.level) ? old.level : 0;
    if (level > oldLevel) {
      crossings.push({
        key: w.key,
        level,
        from: oldLevel,
        label: LEVEL_NAMES[level],
        window: w,
      });
    }
    next[w.key] = {
      level,
      percent: w.percent,
      savedAt: iso,
      resetsAtMs: w.resetsAtMs ?? null,
    };
    active.add(w.key);
  }

  for (const [key, value] of Object.entries(previous)) {
    if (active.has(key)) continue;
    if (!value || typeof value !== 'object') continue;
    const resetsAtMs = toNumber(value.resetsAtMs);
    const expired = resetsAtMs !== null && resetsAtMs + 60000 < now;
    const savedAt = typeof value.savedAt === 'string' ? Date.parse(value.savedAt) : NaN;
    const aged = Number.isNaN(savedAt) || now - savedAt > PRUNE_AGE_MS;
    if (expired || aged) continue; // drop: window is over or state is stale
    next[key] = value; // keep: source temporarily unavailable
  }

  return { crossings, state: { version: 1, windows: next } };
}

// ---------------------------------------------------------------------------
// executable resolution + subprocesses
// ---------------------------------------------------------------------------

export function findExecutable(name, env = process.env) {
  if (!name) return null;
  const isWin = process.platform === 'win32';
  const exts = isWin
    ? String(env.PATHEXT || '.COM;.EXE;.BAT;.CMD')
        .split(';')
        .filter(Boolean)
    : [''];

  const candidatesFor = (p) => {
    if (!isWin) return [p];
    const lower = p.toLowerCase();
    const already = exts.some((e) => lower.endsWith(e.toLowerCase()));
    if (already) return [p];
    const out = [p];
    for (const e of exts) out.push(`${p}${e.toLowerCase()}`);
    return out;
  };

  const hasSep = name.includes('/') || name.includes('\\');
  if (hasSep) {
    const abs = path.resolve(name);
    for (const c of candidatesFor(abs)) if (isFile(c)) return c;
    return null;
  }

  const dirs = String(env.PATH || env.Path || '')
    .split(path.delimiter)
    .filter(Boolean);
  for (const dir of dirs) {
    for (const c of candidatesFor(path.join(dir, name))) {
      if (isFile(c)) return c;
    }
  }
  return null;
}

/** Spawn an argv-only command and capture stdout. Never throws. */
export function runCommand(bin, args, options = {}) {
  const timeoutMs =
    typeof options.timeoutMs === 'number' && options.timeoutMs > 0 ? options.timeoutMs : 8000;
  const env = options.env || process.env;
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(bin, args, {
        env,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (err) {
      resolve({ code: null, stdout: '', stderr: String(err && err.message), error: 'spawn' });
      return;
    }

    let stdout = '';
    let stderr = '';
    let settled = false;
    let timedOut = false;

    const finish = (code, error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, stdout, stderr, error: error || null });
    };

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill();
      } catch {
        /* ignore */
      }
      finish(null, 'timeout');
    }, timeoutMs);

    if (child.stdout) child.stdout.on('data', (b) => { stdout += b.toString('utf8'); });
    if (child.stderr) child.stderr.on('data', (b) => { stderr += b.toString('utf8'); });
    child.on('error', (err) => finish(null, String(err && err.message || 'spawn-error')));
    child.on('close', (code) => finish(timedOut ? null : code, null));
  });
}

/** Fire-and-forget herdr call: 2 s cap, failures swallowed, no retries. */
export function herdrFireAndForget(bin, args, timeoutMs = HERDR_CALL_TIMEOUT_MS) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(bin, args, { windowsHide: true, stdio: 'ignore' });
    } catch {
      resolve(false);
      return;
    }
    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        /* ignore */
      }
      done(false);
    }, timeoutMs);
    child.on('error', () => done(false));
    child.on('close', (code) => done(code === 0));
  });
}

export function buildMetadataArgs(windows, paneId) {
  const top = pickTopWindow(windows);
  if (!top || !paneId) return null;
  const pct = Math.round(top.percent);
  const reset = compactTokenValue(top.reset_in || 'unknown');
  const args = [
    'pane',
    'report-metadata',
    String(paneId),
    '--source',
    METADATA_SOURCE,
    '--token',
    `quota=${pct}%`.slice(0, MAX_TOKEN_LEN),
    '--token',
    `reset=${reset}`.slice(0, MAX_TOKEN_LEN),
    '--ttl-ms',
    String(METADATA_TTL_MS),
  ];
  return args;
}

export function pickTopWindow(windows) {
  let best = null;
  for (const w of windows || []) {
    if (!w) continue;
    if (!best || w.percent > best.percent) best = w;
  }
  return best;
}

export function notificationFor(crossing) {
  const w = crossing.window;
  const pct = Math.round(w.percent);
  const title = `Quota ${pct}% - ${w.display} ${w.windowKey}`;
  const body = `resets in ${w.reset_in}`;
  return { title, body };
}

export function buildNotificationArgs(crossing) {
  const { title, body } = notificationFor(crossing);
  return [
    'notification',
    'show',
    title,
    '--body',
    body,
    '--position',
    'top-right',
    '--sound',
    'request',
  ];
}

function herdrBin(env = process.env) {
  const explicit = String(env.HERDR_BIN_PATH || '').trim();
  return explicit || 'herdr';
}

// ---------------------------------------------------------------------------
// sources
// ---------------------------------------------------------------------------

function readTail(file, maxBytes) {
  const fd = fs.openSync(file, 'r');
  try {
    const { size } = fs.fstatSync(fd);
    const start = Math.max(0, size - maxBytes);
    const len = size - start;
    const buf = Buffer.allocUnsafe(len);
    fs.readSync(fd, buf, 0, len, start);
    return buf.toString('utf8');
  } finally {
    fs.closeSync(fd);
  }
}

function listRollouts(root) {
  const out = [];
  const stack = [root];
  let visited = 0;
  while (stack.length) {
    const dir = stack.pop();
    visited += 1;
    if (visited > 5000) break;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(p);
      } else if (entry.isFile() && /^rollout-.*\.jsonl$/i.test(entry.name)) {
        try {
          const st = fs.statSync(p);
          out.push({ path: p, mtimeMs: st.mtimeMs, size: st.size });
        } catch {
          /* skip unreadable */
        }
      }
    }
  }
  return out;
}

export function sourceJcodeUsage(env, options = {}) {
  if (options.jcodeUsage) {
    try {
      const parsed = parseJcodeUsage(options.jcodeUsage);
      return {
        status: 'ok',
        detail: `${parsed.providers.length} provider(s), ${parsed.windows.length} window(s)`,
        windows: parsed.windows,
        providers: parsed.providers,
      };
    } catch (err) {
      return { status: 'parse-error', detail: err.message, windows: [], providers: [] };
    }
  }

  const bin = findExecutable('jcode', env);
  if (!bin) return { status: 'missing', detail: 'jcode not on PATH', windows: [], providers: [] };

  return runCommand(bin, ['usage', '--json'], {
    env,
    timeoutMs: options.jcodeTimeoutMs ?? 8000,
  }).then((res) => {
    if (res.error === 'timeout') {
      return { status: 'missing', detail: 'jcode usage timed out', windows: [], providers: [] };
    }
    const out = String(res.stdout || '').trim();
    if (!out) {
      return {
        status: 'missing',
        detail: `jcode usage produced no output (exit ${res.code})`,
        windows: [],
        providers: [],
      };
    }
    let data;
    try {
      data = JSON.parse(out);
    } catch {
      return {
        status: 'parse-error',
        detail: 'jcode usage returned invalid JSON',
        windows: [],
        providers: [],
      };
    }
    try {
      const parsed = parseJcodeUsage(data);
      return {
        status: 'ok',
        detail: `${parsed.providers.length} provider(s), ${parsed.windows.length} window(s)`,
        windows: parsed.windows,
        providers: parsed.providers,
      };
    } catch (err) {
      return { status: 'parse-error', detail: err.message, windows: [], providers: [] };
    }
  });
}

export function sourceCodexRollout(env, options = {}) {
  if (typeof options.codexJsonl === 'string') {
    const hit = parseCodexLines(options.codexJsonl);
    if (!hit) return { status: 'ok', detail: 'fixture: no non-null primary', windows: [] };
    return { status: 'ok', detail: 'fixture', windows: hit.windows, plan: hit.plan };
  }

  const root = options.codexSessionsDir || path.join(homeDir(env), '.codex', 'sessions');
  if (!fs.existsSync(root)) {
    return { status: 'missing', detail: 'codex sessions dir absent', windows: [] };
  }

  let files;
  try {
    files = listRollouts(root);
  } catch (err) {
    return { status: 'parse-error', detail: `cannot list sessions: ${err.message}`, windows: [] };
  }
  if (!files.length) return { status: 'missing', detail: 'no rollout-*.jsonl', windows: [] };

  files.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const maxFiles = options.maxFiles ?? 12;
  const tailBytes = options.tailBytes ?? 262144;
  const scan = files.slice(0, maxFiles);
  let unreadable = 0;

  for (const file of scan) {
    let text;
    try {
      text = readTail(file.path, tailBytes);
    } catch {
      unreadable += 1;
      continue;
    }
    const hit = parseCodexLines(text);
    if (hit) {
      return {
        status: 'ok',
        detail: path.basename(file.path),
        windows: hit.windows,
        plan: hit.plan,
        at: hit.at,
      };
    }
  }

  if (unreadable === scan.length) {
    return { status: 'parse-error', detail: 'newest rollouts unreadable', windows: [] };
  }
  return {
    status: 'ok',
    detail: `no non-null rate_limits in newest ${scan.length} rollout(s)`,
    windows: [],
  };
}

export function sourceProviderActivity(env, options = {}) {
  const file =
    options.providerActivityPath || path.join(homeDir(env), '.jcode', 'provider_activity.json');
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    return { status: 'missing', detail: 'provider_activity.json absent', rows: [] };
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { status: 'parse-error', detail: 'provider_activity.json is not JSON', rows: [] };
  }

  const entries =
    data && typeof data.entries === 'object' && data.entries && !Array.isArray(data.entries)
      ? data.entries
      : {};
  const rows = [];
  for (const [key, value] of Object.entries(entries)) {
    const spend = value && typeof value === 'object' ? value.spend : null;
    if (!spend || typeof spend !== 'object') continue;
    rows.push({
      key,
      providerKey: canonicalProvider(key),
      day_date: typeof spend.day_date === 'string' ? spend.day_date : null,
      day_usd: toNumber(spend.day_usd),
      month_usd: toNumber(spend.month_usd),
      all_time_usd: toNumber(spend.all_time_usd),
    });
  }
  if (!rows.length) return { status: 'ok', detail: 'no spend entries', rows: [] };
  rows.sort((a, b) => (b.day_usd ?? 0) - (a.day_usd ?? 0));
  return {
    status: 'ok',
    detail: `${rows.length} spend entr${rows.length === 1 ? 'y' : 'ies'}`,
    rows,
  };
}

export function sourceOpenaiUsage(env, options = {}) {
  const file =
    options.openaiUsagePath || path.join(homeDir(env), '.jcode', 'openai_oauth_usage.json');
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    return { status: 'missing', detail: 'openai_oauth_usage.json absent', accounts: [] };
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { status: 'parse-error', detail: 'openai_oauth_usage.json is not JSON', accounts: [] };
  }

  const accounts =
    data && typeof data.accounts === 'object' && data.accounts && !Array.isArray(data.accounts)
      ? data.accounts
      : {};
  const labels = Object.keys(accounts);
  if (!labels.length) {
    return { status: 'ok', detail: 'no accounts recorded', accounts: [] };
  }

  const rows = labels.map((label) => {
    const acct = accounts[label] && typeof accounts[label] === 'object' ? accounts[label] : {};
    const days = acct.days && typeof acct.days === 'object' && !Array.isArray(acct.days) ? acct.days : {};
    const dayKeys = Object.keys(days).sort();
    const latest = dayKeys.length ? dayKeys[dayKeys.length - 1] : null;
    const day = latest ? days[latest] : null;
    const life = acct.lifetime && typeof acct.lifetime === 'object' ? acct.lifetime : null;
    return {
      label,
      today_date: latest,
      today_usd: day ? toNumber(day.known_usd) : null,
      today_requests: day ? toNumber(day.requests) : null,
      lifetime_usd: life ? toNumber(life.known_usd) : null,
      lifetime_requests: life ? toNumber(life.requests) : null,
      lifetime_input: life ? toNumber(life.input) : null,
      lifetime_output: life ? toNumber(life.output) : null,
      lifetime_cached: life ? toNumber(life.cached) : null,
    };
  });
  rows.sort((a, b) => (b.lifetime_requests ?? 0) - (a.lifetime_requests ?? 0));
  return { status: 'ok', detail: `${rows.length} account(s)`, accounts: rows };
}

function nextLocalMidnightIso(now = new Date()) {
  const d = new Date(now);
  d.setHours(24, 0, 0, 0);
  return d.toISOString();
}

function budgetWindows(providerActivity, stateDir) {
  const budgets = readBudgets(stateDir);
  const windows = [];
  for (const row of providerActivity.rows || []) {
    const budget = budgets[row.providerKey];
    if (!budget || row.day_usd === null) continue;
    windows.push(
      makeWindow({
        provider: row.providerKey,
        window: 'daily budget',
        percent: (row.day_usd / budget) * 100,
        resets_at: nextLocalMidnightIso(),
        reset_in: null,
        source: 'budget',
      })
    );
  }
  return windows;
}

// ---------------------------------------------------------------------------
// collect
// ---------------------------------------------------------------------------

export async function collect(options = {}) {
  const env = options.env || process.env;
  const stateDir = options.stateDir || resolveStateDir(env);

  const sources = {};
  const gathered = await Promise.all([
    sourceJcodeUsage(env, options),
    sourceCodexRollout(env, options),
    sourceProviderActivity(env, options),
    sourceOpenaiUsage(env, options),
  ]);
  sources.jcode = gathered[0];
  sources['codex-rollout'] = gathered[1];
  sources['provider-activity'] = gathered[2];
  sources['openai-usage'] = gathered[3];

  const windows = mergeWindows([
    ...(sources.jcode.windows || []),
    ...(sources['codex-rollout'].windows || []),
    ...budgetWindows(sources['provider-activity'], stateDir),
  ]);

  const seen = readSeen(stateDir);
  const { crossings, state } = evaluateCrossings(windows, seen);

  return {
    at: new Date().toISOString(),
    env,
    stateDir,
    sources,
    windows,
    seen,
    crossings,
    nextState: state,
  };
}

export function exitCodeFor(sources) {
  const statuses = Object.values(sources || {}).map((s) => (s && s.status) || 'missing');
  const ok = statuses.filter((s) => s === 'ok').length;
  if (ok === 0) return 2;
  if (ok === statuses.length) return 0;
  return 1;
}

// ---------------------------------------------------------------------------
// rendering
// ---------------------------------------------------------------------------

function pad(s, width) {
  const str = String(s === null || s === undefined ? '' : s);
  return str.length >= width ? str : str + ' '.repeat(width - str.length);
}

function padStart(s, width) {
  const str = String(s === null || s === undefined ? '' : s);
  return str.length >= width ? str : ' '.repeat(width - str.length) + str;
}

function fmtUsd(v) {
  const n = toNumber(v);
  if (n === null) return '-';
  if (n >= 1000) return `$${n.toFixed(0)}`;
  if (n >= 100) return `$${n.toFixed(1)}`;
  return `$${n.toFixed(2)}`;
}

function fmtTokens(v) {
  const n = toNumber(v);
  if (n === null) return '-';
  if (n >= 1e9) return `${(n / 1e9).toFixed(3)}G`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

const SOURCE_LABELS = {
  jcode: 'jcode',
  'codex-rollout': 'codex-rollout',
  'provider-activity': 'provider-activity',
  'openai-usage': 'openai-usage',
};

export function renderStatus(result, options = {}) {
  const lines = [];
  const header = options.title || 'quota-guard';
  lines.push(`${header}  ${result.at}`);

  lines.push('sources:');
  const labelWidth = 18;
  for (const [key, s] of Object.entries(result.sources)) {
    const status = (s && s.status) || 'missing';
    const detail = (s && s.detail) || '';
    lines.push(`  ${pad(SOURCE_LABELS[key] || key, labelWidth)}${pad(status, 12)}${detail}`);
  }

  lines.push('windows:');
  if (!result.windows.length) {
    lines.push('  (no percentage windows available)');
  } else {
    const providerWidth = Math.max(
      8,
      ...result.windows.map((w) => String(w.display || '').length)
    );
    for (const w of result.windows) {
      const pct = `${w.percent.toFixed(w.percent % 1 === 0 ? 0 : 1)}%`;
      lines.push(
        `  ${pad(w.display, providerWidth)}  ${pad(w.windowKey, 7)}${padStart(pct, 6)}  ` +
          `resets in ${pad(w.reset_in, 10)}[${w.source}]`
      );
    }
  }

  const spendRows = (result.sources['provider-activity'] && result.sources['provider-activity'].rows) || [];
  const usageRows = (result.sources['openai-usage'] && result.sources['openai-usage'].accounts) || [];
  if (spendRows.length || usageRows.length) {
    lines.push('spend:');
    for (const row of spendRows) {
      lines.push(
        `  ${pad(row.providerKey, 14)}day ${padStart(fmtUsd(row.day_usd), 7)}  ` +
          `month ${padStart(fmtUsd(row.month_usd), 8)}  all-time ${padStart(fmtUsd(row.all_time_usd), 8)}` +
          `${row.day_date ? `  (${row.day_date})` : ''}`
      );
    }
    const usageWidth = Math.max(
      14,
      ...usageRows.map((row) => `openai:${row.label}`.length + 2)
    );
    for (const row of usageRows) {
      lines.push(
        `  ${pad(`openai:${row.label}`, usageWidth)}today ${padStart(fmtUsd(row.today_usd), 7)}  ` +
          `lifetime ${padStart(fmtUsd(row.lifetime_usd), 8)}  ` +
          `tok ${fmtTokens(row.lifetime_input)} in / ${fmtTokens(row.lifetime_output)} out`
      );
    }
  }

  lines.push(
    `pending crossings: ${result.crossings.length}   ` +
      `thresholds: warn ${THRESHOLDS.warn}%  hard ${THRESHOLDS.hard}%`
  );
  for (const c of result.crossings) {
    lines.push(`  next notify: ${notificationFor(c).title}  (${notificationFor(c).body})`);
  }

  if (options.footer) lines.push(options.footer);
  return `${lines.join('\n')}\n`;
}

function writeFrame(text, tty) {
  try {
    if (tty) {
      process.stdout.write(`\x1b[2J\x1b[H${text}`);
    } else {
      process.stdout.write(text.endsWith('\n') ? text : `${text}\n`);
    }
  } catch {
    /* a closed pane is not an error */
  }
}

// ---------------------------------------------------------------------------
// actions
// ---------------------------------------------------------------------------

/**
 * Notify on crossings, persist seen state, refresh the pane badge.
 * Returns the notifications that were (or would have been) sent.
 */
export async function applyCrossings(result, options = {}) {
  const env = result.env || process.env;
  const notifications = result.crossings.map((c) => notificationFor(c));

  if (!options.dryRun) {
    const bin = herdrBin(env);
    await Promise.all(
      notifications.map((_, i) =>
        herdrFireAndForget(bin, buildNotificationArgs(result.crossings[i]))
      )
    );
    try {
      writeSeenAtomic(result.stateDir, result.nextState);
    } catch (err) {
      if (options.verbose) {
        process.stderr.write(`quota-guard: cannot write state: ${err.message}\n`);
      }
    }
  }

  await reportMetadata(result.windows, env, options);
  return notifications;
}

export async function reportMetadata(windows, env = process.env, options = {}) {
  const paneId = String(env.HERDR_PANE_ID || '').trim();
  if (!paneId) return false;
  const args = buildMetadataArgs(windows, paneId);
  if (!args || options.dryRun) return false;
  return herdrFireAndForget(herdrBin(env), args);
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

export function parseArgs(argv) {
  const opts = { mode: 'status', interval: null, dryRun: false, json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = String(argv[i]);
    if (a === '--startup') opts.mode = 'startup';
    else if (a === '--check') opts.mode = 'check';
    else if (a === '--status') opts.mode = 'status';
    else if (a === '--watch') opts.mode = 'watch';
    else if (a === '--interval') {
      opts.interval = toNumber(argv[i + 1]);
      i += 1;
    } else if (a.startsWith('--interval=')) {
      opts.interval = toNumber(a.slice('--interval='.length));
    } else if (a === '--state-dir') {
      opts.stateDir = argv[i + 1];
      i += 1;
    } else if (a.startsWith('--state-dir=')) {
      opts.stateDir = a.slice('--state-dir='.length);
    } else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--verbose') opts.verbose = true;
    else if (a === '--help' || a === '-h') opts.help = true;
  }
  return opts;
}

function printHelp() {
  process.stdout.write(
    [
      'koosh.quota-guard',
      '',
      'Usage: node src/quota.mjs [--startup|--check|--status|--watch] [options]',
      '',
      '  --startup             one quiet check (herdr server start)',
      '  --check               check now, notify on threshold crossings',
      '  --status              print quota state, never notifies (works without herdr)',
      '  --watch --interval N  pane table, refresh every N seconds (min 5), q quits',
      '  --state-dir DIR       override state directory',
      '  --dry-run             compute and print, do not call herdr or write state',
      '  --json                machine-readable output (check/status)',
      '',
      'Exit codes: 0 all sources ok, 1 partial, 2 nothing could be read.',
      '',
    ].join('\n')
  );
}

export function serialize(result, notifications) {
  return {
    at: result.at,
    stateDir: result.stateDir,
    sources: Object.fromEntries(
      Object.entries(result.sources).map(([k, v]) => [
        k,
        { status: v.status, detail: v.detail },
      ])
    ),
    windows: result.windows.map((w) => ({
      provider: w.providerKey,
      window: w.windowKey,
      percent: w.percent,
      resets_at: w.resets_at,
      reset_in: w.reset_in,
      source: w.source,
    })),
    spend: (result.sources['provider-activity'] && result.sources['provider-activity'].rows) || [],
    usage: (result.sources['openai-usage'] && result.sources['openai-usage'].accounts) || [],
    pending_crossings: result.crossings.map((c) => ({
      key: c.key,
      level: c.label,
      percent: c.window.percent,
      provider: c.window.providerKey,
      window: c.window.windowKey,
    })),
    notifications: notifications || [],
    exit_code: exitCodeFor(result.sources),
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sleepInterruptible(ms, isStopped) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (isStopped()) return;
    await sleep(Math.min(250, Math.max(0, end - Date.now())));
  }
}

async function runWatch(options = {}) {
  const rawInterval = toNumber(options.interval);
  const intervalSec = Math.max(5, rawInterval === null ? 180 : rawInterval);
  const tty = Boolean(process.stdout.isTTY);
  const watchOnce = options.once === true || process.env.QUOTA_GUARD_WATCH_ONCE === '1';

  let stopped = false;
  const onKey = (buf) => {
    const s = buf.toString('utf8').toLowerCase();
    if (s === 'q' || s === '\u0003' || s === '\u001b') stopped = true;
  };
  const onSigint = () => {
    stopped = true;
  };

  const restore = () => {
    process.removeListener('SIGINT', onSigint);
    if (process.stdin.isTTY) {
      try {
        process.stdin.removeListener('data', onKey);
        if (process.stdin.setRawMode) process.stdin.setRawMode(false);
        process.stdin.pause();
      } catch {
        /* ignore */
      }
    }
  };

  if (process.stdin.isTTY && !watchOnce) {
    try {
      process.stdin.setRawMode(true);
      process.stdin.resume();
      process.stdin.on('data', onKey);
    } catch {
      /* not fatal: we simply lose q-to-quit */
    }
  }
  process.on('SIGINT', onSigint);

  try {
    for (;;) {
      const started = Date.now();
      const result = await collect(options);
      const notifications = await applyCrossings(result, options);
      const footer = tty && !watchOnce
        ? `[q] quit   refresh ${intervalSec}s   notifications ${notifications.length}`
        : `refresh ${intervalSec}s   notifications ${notifications.length}`;
      writeFrame(renderStatus(result, { title: 'quota-guard --watch', footer }), tty);
      if (watchOnce) return exitCodeFor(result.sources);
      await sleepInterruptible(intervalSec * 1000 - (Date.now() - started), () => stopped);
      if (stopped) break;
    }
  } finally {
    restore();
  }
  return 0;
}

export async function main(argv) {
  const options = parseArgs(argv || process.argv.slice(2));
  if (options.help) {
    printHelp();
    return 0;
  }

  if (options.mode === 'watch') return runWatch(options);

  const result = await collect(options);

  if (options.mode === 'status') {
    if (options.json) {
      process.stdout.write(`${JSON.stringify(serialize(result, []), null, 2)}\n`);
    } else {
      writeFrame(renderStatus(result), false);
    }
    return exitCodeFor(result.sources);
  }

  // --check and --startup
  const notifications = await applyCrossings(result, options);
  if (options.mode === 'startup') {
    // Quiet by default; only speak up if nothing at all could be read.
    const code = exitCodeFor(result.sources);
    if (code === 2 && !options.dryRun) {
      process.stderr.write('quota-guard: no quota source could be read\n');
    }
    return code;
  }

  if (options.json) {
    process.stdout.write(`${JSON.stringify(serialize(result, notifications), null, 2)}\n`);
  } else {
    const suffix =
      notifications.length === 0
        ? 'notifications: none (no new threshold crossings)\n'
        : `notifications: ${notifications.length} (${notifications
            .map((n) => n.title)
            .join('; ')})\n`;
    writeFrame(`${renderStatus(result, { title: 'quota-guard --check' })}${suffix}`, false);
  }
  return exitCodeFor(result.sources);
}

// Entrypoint guard: importing this file for tests must not run the CLI.
const thisFile = fileURLToPath(import.meta.url);
const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entry && thisFile.toLowerCase() === entry.toLowerCase()) {
  main(process.argv.slice(2))
    .then((code) => {
      if (typeof code === 'number') process.exitCode = code;
    })
    .catch((err) => {
      try {
        process.stderr.write(`quota-guard: ${(err && err.message) || err}\n`);
      } catch {
        /* ignore */
      }
      process.exitCode = 2;
    });
}

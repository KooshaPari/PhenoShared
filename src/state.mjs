// src/state.mjs
// Mutable state for koosh.quota-guard.
//
// Rules (from 06-plan.md 6):
//   * never write durable state into HERDR_PLUGIN_ROOT
//   * use HERDR_PLUGIN_STATE_DIR when herdr provides it
//   * atomic writes only (temp file in the same directory, then rename)
//
// Outside herdr (--status/--check/self-check) the state dir falls back to a
// per-user location so nothing is ever written into the plugin repo.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

export const STATE_VERSION = 1;

export function resolveStateDir(env = process.env) {
  const explicit = String(env.HERDR_PLUGIN_STATE_DIR || env.QUOTA_GUARD_STATE_DIR || '').trim();
  if (explicit) return path.resolve(explicit);

  if (process.platform === 'win32') {
    const base = env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    return path.join(base, 'herdr-quota-guard', 'state');
  }
  const base = env.XDG_STATE_HOME || path.join(os.homedir(), '.local', 'state');
  return path.join(base, 'herdr-quota-guard');
}

export function seenPath(dir) {
  return path.join(dir, 'seen.json');
}

export function budgetPath(dir) {
  return path.join(dir, 'budget.json');
}

export function emptySeen() {
  return { version: STATE_VERSION, windows: {} };
}

export function readJsonSafe(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function asNumberOrNull(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/**
 * Read seen.json defensively. Any shape problem degrades to an empty map so a
 * corrupt state file can never crash the plugin.
 */
export function readSeen(dir) {
  const raw = readJsonSafe(seenPath(dir));
  const out = emptySeen();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const windows = raw.windows;
  if (!windows || typeof windows !== 'object' || Array.isArray(windows)) return out;
  for (const [key, value] of Object.entries(windows)) {
    if (!value || typeof value !== 'object') continue;
    out.windows[key] = {
      level: Number.isFinite(value.level) ? value.level : 0,
      percent: asNumberOrNull(value.percent),
      savedAt: typeof value.savedAt === 'string' ? value.savedAt : null,
      resetsAtMs: asNumberOrNull(value.resetsAtMs),
    };
  }
  return out;
}

/**
 * Atomic write: write a sibling temp file, fsync, then rename over the target.
 * Windows rename replaces atomically; if it fails transiently we retry once
 * after removing the target. A failed write never leaves a partial seen.json.
 */
export function writeSeenAtomic(dir, state) {
  fs.mkdirSync(dir, { recursive: true });
  const target = seenPath(dir);
  const tmp = path.join(
    dir,
    `.seen.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`
  );
  const windows = state && typeof state === 'object' && state.windows ? state.windows : {};
  const payload = `${JSON.stringify({ version: STATE_VERSION, windows }, null, 2)}\n`;

  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, payload);
    try {
      fs.fsyncSync(fd);
    } catch {
      /* fsync is best-effort on Windows */
    }
  } finally {
    fs.closeSync(fd);
  }

  try {
    fs.renameSync(tmp, target);
  } catch (err) {
    try {
      fs.rmSync(target, { force: true });
      fs.renameSync(tmp, target);
    } catch (err2) {
      try {
        fs.rmSync(tmp, { force: true });
      } catch {
        /* ignore */
      }
      throw err2;
    }
  }
  return target;
}

/**
 * Optional per-provider daily USD budget, in <state>/budget.json.
 * Accepted shapes: {"budgets":{"opencode-go":10}} or {"opencode-go":10}.
 * Without a budget a spend-only source can never produce a percentage.
 */
export function readBudgets(dir) {
  const raw = readJsonSafe(budgetPath(dir));
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const src =
    raw.budgets && typeof raw.budgets === 'object' && !Array.isArray(raw.budgets)
      ? raw.budgets
      : raw;
  const out = {};
  for (const [key, value] of Object.entries(src)) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      out[String(key).toLowerCase()] = value;
    }
  }
  return out;
}

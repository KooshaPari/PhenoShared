#!/usr/bin/env node
// test/self-check.mjs - zero-dependency self check for koosh.quota-guard.
//
// Runs the real parsers against fixtures in test/fixtures/ and asserts:
//   1. both jcode usage shapes parse, and degraded input does not crash
//   2. the codex rollout reader skips trailing all-null records
//   3. threshold transitions fire warn then hard, exactly once each
//   4. a repeat observation at the same level produces no second notification
//      (the "one notification per window" guarantee)
//   5. seen.json round-trips atomically and leaves no temp files
//   6. metadata argv respects herdr's token limits
//
// Usage: node test/self-check.mjs        (exit 0 = pass, 1 = fail)

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  parseJcodeUsage,
  parseCodexLines,
  mergeWindows,
  makeWindow,
  evaluateCrossings,
  levelFor,
  buildMetadataArgs,
  buildNotificationArgs,
  notificationFor,
  exitCodeFor,
  compactTokenValue,
  MAX_TOKEN_LEN,
  MAX_TOKENS,
} from '../src/quota.mjs';

import { readSeen, writeSeenAtomic, seenPath, emptySeen } from '../src/state.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = (name) => fs.readFileSync(path.join(here, 'fixtures', name), 'utf8');
const fixtureJson = (name) => JSON.parse(fixture(name));

let passed = 0;
let failed = 0;

function check(name, fn) {
  try {
    fn();
    passed += 1;
    process.stdout.write(`PASS  ${name}\n`);
  } catch (err) {
    failed += 1;
    process.stdout.write(`FAIL  ${name}\n        ${err && err.message}\n`);
  }
}

// fixed reset so window keys stay stable across a simulated poll sequence
const RESET = '2026-11-24T11:50:24+00:00';

const quotaWindow = (percent, reset = RESET) =>
  makeWindow({
    provider: 'OpenAI (ChatGPT) (f***e@example.invalid)',
    window: '7-day window',
    percent,
    resets_at: reset,
    reset_in: '3d 1h',
    source: 'jcode',
  });

process.stdout.write('koosh.quota-guard self-check\n\n');

// --- 1. jcode usage parsing ------------------------------------------------

check('jcode usage: multi-provider shape parses limits', () => {
  const parsed = parseJcodeUsage(fixtureJson('jcode-usage.multi.json'));
  assert.equal(parsed.providers.length, 3);
  assert.equal(parsed.windows.length, 1);
  const w = parsed.windows[0];
  assert.equal(w.providerKey, 'openai');
  assert.equal(w.windowKey, '7d');
  assert.equal(w.percent, 72);
  assert.equal(w.reset_in, '3d 1h');
  assert.match(w.resets_at, /^2026-11-24T11:50:24/);
  assert.equal(parsed.providers[1].banked.limit_reached, true);
});

check('jcode usage: single-provider flattened shape parses', () => {
  const parsed = parseJcodeUsage(fixtureJson('jcode-usage.single.json'));
  assert.equal(parsed.windows.length, 1);
  assert.equal(parsed.windows[0].percent, 71.5);
  assert.equal(parsed.windows[0].windowKey, '7d');
});

check('jcode usage: missing fields do not crash', () => {
  const parsed = parseJcodeUsage(fixtureJson('jcode-usage.degraded.json'));
  assert.equal(parsed.providers.length, 2);
  assert.equal(parsed.providers[1].error, 'probe failed');
  // null limit skipped, nameless limit skipped, string percent coerced to 12
  assert.equal(parsed.windows.length, 1);
  assert.equal(parsed.windows[0].percent, 12);
});

check('jcode usage: garbage input is rejected, not silently accepted', () => {
  assert.throws(() => parseJcodeUsage(null));
  assert.throws(() => parseJcodeUsage({ hello: 'world' }));
  assert.throws(() => parseJcodeUsage([1, 2, 3]));
});

// --- 2. codex rollout ------------------------------------------------------

check('codex rollout: newest non-null primary wins', () => {
  const hit = parseCodexLines(fixture('codex-rollout.jsonl'));
  assert.ok(hit, 'expected a hit');
  assert.equal(hit.windows.length, 1);
  assert.equal(hit.windows[0].percent, 46);
  assert.equal(hit.windows[0].windowKey, '7d');
  assert.equal(hit.plan, 'pro');
});

check('codex rollout: all-null file yields no window', () => {
  const allNull = fixture('codex-rollout.jsonl')
    .split(/\r?\n/)
    .slice(1)
    .join('\n');
  assert.equal(parseCodexLines(allNull), null);
});

check('codex rollout: malformed lines are skipped', () => {
  const hit = parseCodexLines('{"broken\ntrailing garbage\n');
  assert.equal(hit, null);
});

// --- 3. merge semantics ----------------------------------------------------

check('merge: jcode wins over codex for the same provider+window', () => {
  const jcode = quotaWindow(72);
  const codex = makeWindow({
    provider: 'OpenAI (Codex)',
    window: '7d',
    windowMinutes: 10080,
    percent: 46,
    resets_at: RESET,
    source: 'codex-rollout',
  });
  const merged = mergeWindows([codex, jcode]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].source, 'jcode');
  assert.equal(merged[0].percent, 72);
});

check('merge: highest percentage wins between non-jcode sources', () => {
  const a = makeWindow({ provider: 'X', window: 'w', percent: 10, resets_at: RESET, source: 'a' });
  const b = makeWindow({ provider: 'X', window: 'w', percent: 40, resets_at: RESET, source: 'b' });
  const merged = mergeWindows([a, b]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].percent, 40);
});

// --- 4. thresholds: transitions and one-notification-per-window ------------

check('thresholds: level boundaries are 70 and 90', () => {
  assert.equal(levelFor(0), 0);
  assert.equal(levelFor(69.9), 0);
  assert.equal(levelFor(70), 1);
  assert.equal(levelFor(89.9), 1);
  assert.equal(levelFor(90), 2);
  assert.equal(levelFor(100), 2);
});

check('thresholds: warn then hard, one notification per level per window', () => {
  let seen = emptySeen();

  // below warn: nothing
  let r = evaluateCrossings([quotaWindow(65)], seen);
  assert.equal(r.crossings.length, 0);
  seen = r.state;

  // crosses warn: one notification
  r = evaluateCrossings([quotaWindow(71)], seen);
  assert.equal(r.crossings.length, 1);
  assert.equal(r.crossings[0].label, 'warn');
  seen = r.state;

  // still in warn: no repeat (the core guarantee)
  r = evaluateCrossings([quotaWindow(72)], seen);
  assert.equal(r.crossings.length, 0);
  seen = r.state;

  // crosses hard: one escalation notification
  r = evaluateCrossings([quotaWindow(91)], seen);
  assert.equal(r.crossings.length, 1);
  assert.equal(r.crossings[0].label, 'hard');
  seen = r.state;

  // still hard: no repeat
  r = evaluateCrossings([quotaWindow(95)], seen);
  assert.equal(r.crossings.length, 0);
  seen = r.state;

  // window rolls over (new resets_at): fresh window notifies again, once
  r = evaluateCrossings([quotaWindow(93, '2026-11-25T11:50:24+00:00')], seen);
  assert.equal(r.crossings.length, 1);
  assert.equal(r.crossings[0].label, 'hard');
});

check('thresholds: a first observation above hard notifies once, not twice', () => {
  const r = evaluateCrossings([quotaWindow(97)], emptySeen());
  assert.equal(r.crossings.length, 1);
  assert.equal(r.crossings[0].level, 2);
});

check('thresholds: a transient source outage cannot cause a duplicate', () => {
  let seen = emptySeen();
  seen = evaluateCrossings([quotaWindow(88)], seen).state;
  const before = Object.keys(seen.windows).length;
  // source disappears for one poll, then returns at the same level
  seen = evaluateCrossings([], seen).state;
  assert.equal(Object.keys(seen.windows).length, before, 'entry must be retained');
  const r = evaluateCrossings([quotaWindow(88)], seen);
  assert.equal(r.crossings.length, 0);
});

check('thresholds: expired windows are pruned', () => {
  const past = new Date(Date.now() - 3600 * 1000).toISOString();
  const stale = makeWindow({
    provider: 'X',
    window: 'w',
    percent: 95,
    resets_at: past,
    source: 'jcode',
  });
  const seen = evaluateCrossings([stale], emptySeen()).state;
  assert.equal(Object.keys(seen.windows).length, 1);
  const next = evaluateCrossings([], seen).state;
  assert.equal(Object.keys(next.windows).length, 0);
});

// --- 5. state round-trip ---------------------------------------------------

check('state: atomic write round-trips and leaves no temp files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quota-guard-check-'));
  try {
    const state = {
      version: 1,
      windows: {
        'openai|7d|x': { level: 2, percent: 91, savedAt: new Date().toISOString(), resetsAtMs: Date.now() + 1e6 },
      },
    };
    writeSeenAtomic(dir, state);
    writeSeenAtomic(dir, state); // second write must replace, not append
    const round = readSeen(dir);
    assert.deepEqual(Object.keys(round.windows), ['openai|7d|x']);
    assert.equal(round.windows['openai|7d|x'].level, 2);
    assert.equal(round.windows['openai|7d|x'].resetsAtMs, state.windows['openai|7d|x'].resetsAtMs);

    const leftovers = fs.readdirSync(dir).filter((n) => n.endsWith('.tmp'));
    assert.deepEqual(leftovers, []);

    const raw = JSON.parse(fs.readFileSync(seenPath(dir), 'utf8'));
    assert.equal(raw.version, 1);
    assert.equal(Object.keys(raw.windows).length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

check('state: a corrupt seen.json degrades to empty', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quota-guard-check-'));
  try {
    fs.writeFileSync(seenPath(dir), '{ this is not json');
    const seen = readSeen(dir);
    assert.deepEqual(seen.windows, {});
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// --- 6. herdr argv shapes --------------------------------------------------

check('metadata: token count and token length fit herdr limits', () => {
  const windows = [quotaWindow(92.4)];
  const args = buildMetadataArgs(windows, 'wJ:p5G');
  assert.ok(args, 'expected argv');
  const tokenIdx = [];
  args.forEach((a, i) => {
    if (a === '--token') tokenIdx.push(i);
  });
  assert.ok(tokenIdx.length <= MAX_TOKENS, `token count ${tokenIdx.length} > ${MAX_TOKENS}`);
  for (const i of tokenIdx) {
    const value = args[i + 1];
    assert.ok(value.length <= MAX_TOKEN_LEN, `token too long: ${value}`);
  }
  assert.ok(args.includes('--source'));
  assert.equal(args[args.indexOf('--source') + 1], 'koosh:quota');
  assert.ok(args.includes('--ttl-ms'));
  assert.equal(args[args.indexOf('--ttl-ms') + 1], '900000');
  assert.ok(args.includes('quota=92%'), 'rounded percentage token');
  const resetToken = args[tokenIdx[1] + 1];
  assert.match(resetToken, /^reset=\S+$/);
});

check('metadata: no top window or no pane means no argv', () => {
  assert.equal(buildMetadataArgs([], 'pane'), null);
  assert.equal(buildMetadataArgs([quotaWindow(80)], ''), null);
});

check('notification: title/body/position/sound shape', () => {
  const w = quotaWindow(92.4);
  const crossing = { window: w, level: 2, label: 'hard' };
  const n = notificationFor(crossing);
  assert.equal(n.title, 'Quota 92% - OpenAI 7d');
  assert.equal(n.body, 'resets in 3d 1h');
  const args = buildNotificationArgs(crossing);
  assert.deepEqual(args.slice(0, 3), ['notification', 'show', 'Quota 92% - OpenAI 7d']);
  assert.equal(args[args.indexOf('--position') + 1], 'top-right');
  assert.equal(args[args.indexOf('--sound') + 1], 'request');
  assert.equal(args[args.indexOf('--body') + 1], 'resets in 3d 1h');
});

check('metadata: long reset text is compacted under 80 chars', () => {
  const long = '1d '.repeat(60);
  const v = compactTokenValue(long);
  assert.ok(v.length <= MAX_TOKEN_LEN);
  assert.ok(!/\s/.test(v));
});

// --- 7. exit codes ---------------------------------------------------------

check('exit codes: 0 all ok, 1 partial, 2 nothing read', () => {
  assert.equal(
    exitCodeFor({ a: { status: 'ok' }, b: { status: 'ok' } }),
    0
  );
  assert.equal(
    exitCodeFor({ a: { status: 'ok' }, b: { status: 'missing' } }),
    1
  );
  assert.equal(
    exitCodeFor({ a: { status: 'missing' }, b: { status: 'parse-error' } }),
    2
  );
});

// --- report ----------------------------------------------------------------

process.stdout.write(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exitCode = 1;

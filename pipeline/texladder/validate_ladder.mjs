// Khronos glTF-Validator over the shipped set AFTER the texture ladder.
//
// Uses the same validator package and the same SHIPPED/LABELS lists as
// pipeline/consumer_validation/01_validator.mjs, but writes to
// out/t72b/texladder/ so the pre-ladder reports under
// out/t72b/consumer_validation/ (which CONSUMER_VALIDATION_2026-11-24.md cites as
// evidence for the previous bytes) are not overwritten.
//
//   node pipeline/texladder/validate_ladder.mjs

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CONSUMER, SHIPPED, LABELS } from '../consumer_validation/lib.mjs';

const require = createRequire(path.join(CONSUMER, 'noop.cjs'));
const validator = require(path.join(CONSUMER, 'gltf-validator'));

const OUTDIR = path.join(ROOT, 'out', 't72b', 'texladder');
fs.mkdirSync(OUTDIR, { recursive: true });
const SEVERITY = { 0: 'error', 1: 'warning', 2: 'info', 3: 'hint' };

const summary = {
  validator:
    'gltf-validator ' +
    require(path.join(CONSUMER, 'gltf-validator', 'package.json')).version,
  node: process.version,
  run_at: new Date().toISOString(),
  scope: 'post texture ladder (2026-11-25)',
  files: [],
};

for (const rel of SHIPPED) {
  const bytes = new Uint8Array(fs.readFileSync(path.join(ROOT, rel)));
  const label = LABELS[rel];
  const report = await validator.validateBytes(bytes, {
    uri: path.basename(rel),
    maxIssues: 100000,
  });
  fs.writeFileSync(
    path.join(OUTDIR, `validator_${label}.json`),
    JSON.stringify(report, null, 2) + '\n'
  );
  const issues = report.issues || {};
  const entry = {
    label,
    file: rel,
    bytes: bytes.length,
    numErrors: issues.numErrors ?? 0,
    numWarnings: issues.numWarnings ?? 0,
    numInfos: issues.numInfos ?? 0,
    numHints: issues.numHints ?? 0,
    truncated: issues.truncated === true,
    messages: (issues.messages || []).map((m) => ({
      severity: SEVERITY[m.severity] ?? String(m.severity),
      code: m.code,
      pointer: m.pointer || '',
      message: m.message,
    })),
  };
  summary.files.push(entry);
  console.log(
    `${label.padEnd(15)} ${String(bytes.length).padStart(9)} B  errors=${entry.numErrors} ` +
      `warnings=${entry.numWarnings} infos=${entry.numInfos} hints=${entry.numHints}`
  );
  for (const m of entry.messages) {
    if (m.severity === 'error' || m.severity === 'warning') {
      console.log(`   [${m.severity}] ${m.code} @ ${m.pointer}: ${m.message}`);
    }
  }
}

fs.writeFileSync(
  path.join(OUTDIR, 'validator_summary.json'),
  JSON.stringify(summary, null, 2) + '\n'
);
console.log('\nwrote', path.join(OUTDIR, 'validator_summary.json'));

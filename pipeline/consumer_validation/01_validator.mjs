// STEP 1: official Khronos glTF-Validator over every shipped GLB.
//
// The validator is the npm package `gltf-validator` (2.0.0-dev.3.10), which is
// the same Dart-compiled engine behind the web validator at
// https://github.khronos.org/glTF-Validator/ . Nothing is installed globally.
//
// Output: out/t72b/consumer_validation/validator_<label>.json (full report,
// unedited) plus validator_summary.json for the report table.

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CONSUMER, SHIPPED, LABELS, writeJson, ensureOutdir, OUTDIR } from './lib.mjs';

const require = createRequire(path.join(CONSUMER, 'noop.cjs'));
const validator = require(path.join(CONSUMER, 'gltf-validator'));

const SEVERITY = { 0: 'error', 1: 'warning', 2: 'info', 3: 'hint' };

ensureOutdir();

const summary = {
  validator: 'gltf-validator ' + require(path.join(CONSUMER, 'gltf-validator', 'package.json')).version,
  node: process.version,
  run_at: new Date().toISOString(),
  files: [],
};

for (const rel of SHIPPED) {
  const abs = path.join(ROOT, rel);
  const label = LABELS[rel];
  const bytes = new Uint8Array(fs.readFileSync(abs));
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
    // issues from `info`
    validatorInfo: report.info || null,
    messages: (issues.messages || []).map((m) => ({
      severity: SEVERITY[m.severity] ?? String(m.severity),
      code: m.code,
      pointer: m.pointer || '',
      message: m.message,
      offset: m.offset,
    })),
  };
  summary.files.push(entry);

  console.log(
    `${label.padEnd(15)} errors=${entry.numErrors} warnings=${entry.numWarnings} ` +
      `infos=${entry.numInfos} hints=${entry.numHints}`
  );
  for (const m of entry.messages) {
    if (m.severity === 'error' || m.severity === 'warning') {
      console.log(`   [${m.severity}] ${m.code} @ ${m.pointer}: ${m.message}`);
    }
  }
}

writeJson('validator_summary.json', summary);
console.log('\nwrote', path.join(OUTDIR, 'validator_summary.json'));

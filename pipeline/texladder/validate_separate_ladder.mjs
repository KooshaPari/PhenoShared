// Validate every ladder GLB with the installed Khronos glTF-Validator.
// Requires 0 errors and 0 warnings for each file.
//
//   node pipeline/texladder/validate_separate_ladder.mjs

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CONSUMER } from '../consumer_validation/lib.mjs';

const require = createRequire(path.join(CONSUMER, 'noop.cjs'));
const validator = require(path.join(CONSUMER, 'gltf-validator'));
const OUTDIR = path.join(ROOT, 'out', 't72b', 'texladder');
const GLS = path.join(OUTDIR, 'glbs');
const files = fs.readdirSync(GLS).filter((f) => f.endsWith('.glb')).sort();
if (files.length !== 8) {
  throw new Error(`expected 8 ladder GLBs, found ${files.length}`);
}
const SEVERITY = { 0: 'error', 1: 'warning', 2: 'info', 3: 'hint' };
const summary = {
  validator: 'gltf-validator ' + require(path.join(CONSUMER, 'gltf-validator', 'package.json')).version,
  node: process.version,
  run_at: new Date().toISOString(),
  scope: 'separate T72B texture ladder GLBs',
  requirement: '0 errors and 0 warnings per file',
  files: [],
};
let failed = 0;
for (const file of files) {
  const bytes = new Uint8Array(fs.readFileSync(path.join(GLS, file)));
  const report = await validator.validateBytes(bytes, { uri: file, maxIssues: 100000 });
  const label = path.basename(file, '.glb');
  fs.writeFileSync(
    path.join(OUTDIR, `validator_separate_${label}.json`),
    JSON.stringify(report, null, 2) + '\n'
  );
  const issues = report.issues || {};
  const errs = issues.numErrors ?? 0;
  const warns = issues.numWarnings ?? 0;
  if (errs || warns) failed++;
  const entry = {
    label,
    file: path.join('out/t72b/texladder/glbs', file),
    bytes: bytes.length,
    numErrors: errs,
    numWarnings: warns,
    numInfos: issues.numInfos ?? 0,
    numHints: issues.numHints ?? 0,
    truncated: issues.truncated === true,
    messages: (issues.messages || []).map((m) => ({
      severity: SEVERITY[m.severity] ?? String(m.severity),
      code: m.code,
      pointer: m.pointer || '',
      message: m.message,
    })),
    pass: errs === 0 && warns === 0,
  };
  summary.files.push(entry);
  console.log(`${label.padEnd(15)} ${String(bytes.length).padStart(9)} B  errors=${errs} warnings=${warns} ${entry.pass ? 'PASS' : 'FAIL'}`);
  for (const m of entry.messages) {
    if (m.severity === 'error' || m.severity === 'warning') {
      console.log(`   [${m.severity}] ${m.code} @ ${m.pointer}: ${m.message}`);
    }
  }
}
summary.pass = failed === 0;
fs.writeFileSync(
  path.join(OUTDIR, 'validator_separate_summary.json'),
  JSON.stringify(summary, null, 2) + '\n'
);
console.log(`\n${files.length} files, ${failed} failures -> ${path.relative(ROOT, path.join(OUTDIR, 'validator_separate_summary.json'))}`);
process.exit(failed ? 1 : 0);

// ROUND 2: official Khronos glTF-Validator over every new GLB.
//
// The shipped eight were already measured at 0 errors / 0 warnings
// (CONSUMER_VALIDATION_2026-11-24.md). ROUND 2 adds artefacts, so the same
// validator, from the same install (tools/consumer/node_modules, nothing global),
// is run over every GLB this round produced. The bar is unchanged: 0 errors and
// 0 warnings, otherwise the GLB does not count as a finished level.
//
// Enumerates the files from disk so a newly added variant cannot be forgotten.
//
// Run:
//   node pipeline\round2_validate_2026_11_25.mjs

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CONSUMER } from './consumer_validation/lib.mjs';

const require = createRequire(path.join(CONSUMER, 'noop.cjs'));
const validator = require(path.join(CONSUMER, 'gltf-validator'));
const version = require(path.join(CONSUMER, 'gltf-validator', 'package.json')).version;

const EXP = path.join(ROOT, 'out', 't72b', 'round2');
const OUTDIR = path.join(EXP, 'validator');
const SEVERITY = { 0: 'error', 1: 'warning', 2: 'info', 3: 'hint' };

function walk(dir, filter) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) out.push(...walk(p, filter));
    else if (filter(p)) out.push(p);
  }
  return out;
}

const groups = {
  // the deliverable levels: 10 meshoptimizer LODs, 15 voxel normal variants
  meshopt_levels: walk(path.join(EXP, 'meshopt'), (p) =>
    /lod_(sa|se)_\d+[\\/]lod_\d+\.glb$/i.test(p)),
  voxel_normals: walk(path.join(EXP, 'normals', 'glb'), (p) => /\.glb$/i.test(p)),
  // intermediates, validated as well: a bad part would explain a bad level
  meshopt_parts: walk(path.join(EXP, 'meshopt', 'parts'), (p) => /\.glb$/i.test(p)),
};

fs.mkdirSync(OUTDIR, { recursive: true });

const summary = {
  validator: 'gltf-validator ' + version,
  node: process.version,
  run_at: new Date().toISOString(),
  criteria: '0 errors, 0 warnings on every file',
  groups: {},
  totals: { files: 0, errors: 0, warnings: 0, infos: 0, hints: 0 },
  failures: [],
};

for (const [group, files] of Object.entries(groups)) {
  files.sort();
  summary.groups[group] = [];
  for (const abs of files) {
    const rel = path.relative(ROOT, abs);
    const label = path.basename(path.dirname(abs)) + '/' + path.basename(abs);
    const bytes = new Uint8Array(fs.readFileSync(abs));
    const report = await validator.validateBytes(bytes, {
      uri: path.basename(abs),
      maxIssues: 100000,
    });
    const safe = rel.replace(/[\\/]/g, '__');
    fs.writeFileSync(path.join(OUTDIR, `validator_${safe}.json`),
      JSON.stringify(report, null, 2) + '\n');

    const issues = report.issues || {};
    const entry = {
      group,
      file: rel,
      bytes: bytes.length,
      numErrors: issues.numErrors ?? 0,
      numWarnings: issues.numWarnings ?? 0,
      numInfos: issues.numInfos ?? 0,
      numHints: issues.numHints ?? 0,
      truncated: issues.truncated === true,
      extensionsUsed: report.info?.extensionsUsed || [],
      messages: (issues.messages || []).map((m) => ({
        severity: SEVERITY[m.severity] ?? String(m.severity),
        code: m.code,
        pointer: m.pointer || '',
        message: m.message,
      })),
    };
    summary.groups[group].push(entry);
    summary.totals.files += 1;
    summary.totals.errors += entry.numErrors;
    summary.totals.warnings += entry.numWarnings;
    summary.totals.infos += entry.numInfos;
    summary.totals.hints += entry.numHints;
    if (entry.numErrors || entry.numWarnings) summary.failures.push(entry);

    console.log(`${label.padEnd(34)} errors=${entry.numErrors} warnings=${entry.numWarnings} `
      + `infos=${entry.numInfos} hints=${entry.numHints} ext=${entry.extensionsUsed.join(',') || '-'}`);
    for (const m of entry.messages) {
      if (m.severity === 'error' || m.severity === 'warning') {
        console.log(`   [${m.severity}] ${m.code} @ ${m.pointer}: ${m.message}`);
      }
    }
  }
}

fs.writeFileSync(path.join(EXP, 'validator_round2.json'),
  JSON.stringify(summary, null, 2) + '\n');

console.log(`\n${summary.totals.files} files: ${summary.totals.errors} errors, `
  + `${summary.totals.warnings} warnings, ${summary.totals.infos} infos, ${summary.totals.hints} hints`);
console.log('wrote', path.join('out', 't72b', 'round2', 'validator_round2.json'));
process.exit(summary.totals.errors || summary.totals.warnings ? 1 : 0);

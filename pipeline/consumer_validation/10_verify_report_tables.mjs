// Verify that every table row in out/t72b/consumer_validation/tables.md appears
// verbatim in CONSUMER_VALIDATION_2026-11-24.md, so the hand-assembled report
// cannot drift from the generated evidence.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, OUTDIR } from './lib.mjs';

const tables = fs.readFileSync(path.join(OUTDIR, 'tables.md'), 'utf8').split('\n');
const report = fs.readFileSync(path.join(ROOT, 'CONSUMER_VALIDATION_2026-11-24.md'), 'utf8');

const rows = tables.filter((l) => l.startsWith('|'));
let missing = 0;
for (const row of rows) {
  if (!report.includes(row)) {
    missing += 1;
    console.log('MISSING: ' + row);
  }
}
console.log(`table rows checked: ${rows.length}, missing from report: ${missing}`);
if (missing > 0) process.exitCode = 1;

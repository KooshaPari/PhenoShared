// Surgical repair of zero-length TANGENT vectors.
//
// Two shipped files carry one TANGENT whose xyz is (0,0,0):
//   out/t72b/lod_10000/lod_10000.glb        (COL_10000) vertex 8747
//   out/t72b/lod_col_5000/lod_5000.glb      (COL_5000)  vertex 2544
// Both vertices belong to exactly one triangle whose UV determinant is ~1e-9 to
// ~1e-11, i.e. a UV-degenerate triangle, so Blender's tangent solver had no
// gradient to work with and wrote a null vector. The Khronos validator rejects
// that with ACCESSOR_VECTOR3_NON_UNIT.
//
// Repair policy, minimal by construction:
//   - only the xyz of those TANGENT elements may change;
//   - replacement = average of the unit tangents of the other vertices of the
//     incident triangles, projected into the plane perpendicular to the vertex
//     NORMAL and normalised (falling back to the UV gradient of the least
//     degenerate incident triangle, then to an arbitrary perpendicular axis);
//   - w (handedness) is preserved;
//   - every other accessor is verified byte-identical afterwards.
//
// Run: node pipeline\consumer_validation\06_fix_zero_tangents.mjs [--dry-run]

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, SHIPPED, LABELS, LABELS as _L, writeJson } from './lib.mjs';

const DRY = process.argv.includes('--dry-run');
const TARGETS = ['out/t72b/lod_10000/lod_10000.glb', 'out/t72b/lod_col_5000/lod_5000.glb'];

const COMPONENT = {
  5120: { size: 1, read: (b, o) => b.readInt8(o), write: (b, v, o) => b.writeInt8(v, o), norm: 127 },
  5121: { size: 1, read: (b, o) => b.readUInt8(o), write: (b, v, o) => b.writeUInt8(v, o), norm: 255 },
  5122: { size: 2, read: (b, o) => b.readInt16LE(o), write: (b, v, o) => b.writeInt16LE(v, o), norm: 32767 },
  5123: { size: 2, read: (b, o) => b.readUInt16LE(o), write: (b, v, o) => b.writeUInt16LE(v, o), norm: 65535 },
  5125: { size: 4, read: (b, o) => b.readUInt32LE(o), write: (b, v, o) => b.writeUInt32LE(v, o), norm: 4294967295 },
  5126: { size: 4, read: (b, o) => b.readFloatLE(o), write: (b, v, o) => b.writeFloatLE(v, o), norm: 1 },
};
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function parseGlb(buf) {
  const jsonLength = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);
  if (jsonType !== 0x4e4f534a) throw new Error('first chunk is not JSON');
  const json = JSON.parse(buf.subarray(20, 20 + jsonLength).toString('utf8'));
  const binHeaderOffset = 20 + jsonLength;
  const binLength = buf.readUInt32LE(binHeaderOffset);
  const binType = buf.readUInt32LE(binHeaderOffset + 4);
  if (binType !== 0x004e4942) throw new Error('second chunk is not BIN');
  return { json, jsonLength, jsonChunk: buf.subarray(12, binHeaderOffset + 8), binOffset: binHeaderOffset + 8, binLength };
}

function accessorRange(glb, accessorIndex) {
  const acc = glb.json.accessors[accessorIndex];
  const bv = glb.json.bufferViews[acc.bufferView];
  const comp = COMPONENT[acc.componentType];
  const n = NCOMP[acc.type];
  const stride = bv.byteStride || comp.size * n;
  const start = glb.binOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
  return { acc, bv, comp, n, stride, start, end: start + stride * (acc.count - 1) + comp.size * n };
}

function readVec(glb, range, index) {
  const out = [];
  const base = range.start + range.stride * index;
  const scale = range.acc.normalized ? 1 / range.comp.norm : 1;
  for (let c = 0; c < range.n; c++) out.push(range.comp.read(glb.buf, base + c * range.comp.size) * scale);
  return out;
}

function sha(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

const record = { run_at: new Date().toISOString(), dry_run: DRY, files: [] };

for (const rel of TARGETS) {
  const abs = path.join(ROOT, rel);
  const original = fs.readFileSync(abs);
  const buf = Buffer.from(original); // working copy
  const glb = parseGlb(buf);
  glb.buf = buf;

  const prim = glb.json.meshes[0].primitives[0];
  const tangentAcc = prim.attributes.TANGENT;
  const normalAcc = prim.attributes.NORMAL;
  const uvAcc = prim.attributes.TEXCOORD_1 ?? prim.attributes.TEXCOORD_0;
  const idxAcc = prim.indices;

  const tR = accessorRange(glb, tangentAcc);
  const nR = accessorRange(glb, normalAcc);
  const uR = accessorRange(glb, uvAcc);
  const iR = accessorRange(glb, idxAcc);

  const indices = [];
  for (let i = 0; i < iR.acc.count; i++) {
    indices.push(iR.comp.read(buf, iR.start + iR.comp.size * i));
  }

  // Every accessor slice hash, to prove nothing else moved.
  const before = glb.json.accessors.map((_, i) => {
    const r = accessorRange(glb, i);
    return { accessor: i, range: [r.start, r.end], sha256: sha(buf.subarray(r.start, r.end)) };
  });

  const entry = { label: LABELS[rel], file: rel, bytes: original.length, sha256_before: sha(original), fixes: [] };

  for (let v = 0; v < tR.acc.count; v++) {
    const t = readVec(glb, tR, v);
    const len = Math.hypot(t[0], t[1], t[2]);
    if (len > 1e-6) continue;

    // Incident triangles.
    const tris = [];
    for (let tri = 0; tri < indices.length / 3; tri++) {
      const o = [indices[tri * 3], indices[tri * 3 + 1], indices[tri * 3 + 2]];
      if (o.includes(v)) tris.push({ tri, o });
    }

    // Candidate 1: average of the unit tangents of the other vertices.
    let cand = [0, 0, 0];
    let used = null;
    for (const { o } of tris) {
      for (const other of o) {
        if (other === v) continue;
        const ot = readVec(glb, tR, other);
        const ol = Math.hypot(ot[0], ot[1], ot[2]);
        if (ol < 1e-6) continue;
        cand[0] += ot[0] / ol;
        cand[1] += ot[1] / ol;
        cand[2] += ot[2] / ol;
      }
    }
    if (Math.hypot(...cand) > 1e-6) used = 'neighbour-average';

    // Candidate 2: UV gradient of the least degenerate incident triangle.
    if (!used) {
      let best = null;
      for (const { o } of tris) {
        const [A, B, C] = o;
        const ua = readVec(glb, uR, A);
        const ub = readVec(glb, uR, B);
        const uc = readVec(glb, uR, C);
        const det = (ub[0] - ua[0]) * (uc[1] - ua[1]) - (ub[1] - ua[1]) * (uc[0] - ua[0]);
        if (!best || Math.abs(det) > Math.abs(best.det)) best = { det, o, ua, ub, uc };
      }
      if (best && Math.abs(best.det) > 0) {
        const [A, B, C] = best.o;
        const pa = readVec(glb, accessorRange(glb, prim.attributes.POSITION), A);
        const pb = readVec(glb, accessorRange(glb, prim.attributes.POSITION), B);
        const pc = readVec(glb, accessorRange(glb, prim.attributes.POSITION), C);
        const e1 = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
        const e2 = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
        const du1 = best.ub[0] - best.ua[0];
        const dv1 = best.ub[1] - best.ua[1];
        const du2 = best.uc[0] - best.ua[0];
        const dv2 = best.uc[1] - best.ua[1];
        const r = 1 / best.det;
        cand = [
          (e1[0] * dv2 - e2[0] * dv1) * r,
          (e1[1] * dv2 - e2[1] * dv1) * r,
          (e1[2] * dv2 - e2[2] * dv1) * r,
        ];
        if (Math.hypot(...cand) > 1e-6) used = 'uv-gradient';
      }
    }

    // Project onto the plane perpendicular to the vertex normal, normalise.
    const nrm = readVec(glb, nR, v);
    const nl = Math.hypot(...nrm) || 1;
    const nhat = nrm.map((x) => x / nl);
    let dot = cand[0] * nhat[0] + cand[1] * nhat[1] + cand[2] * nhat[2];
    let proj = [cand[0] - dot * nhat[0], cand[1] - dot * nhat[1], cand[2] - dot * nhat[2]];
    if (Math.hypot(...proj) < 1e-6) {
      // Candidate 3: any axis perpendicular to the normal.
      const ax = Math.abs(nhat[0]) < Math.abs(nhat[1]) ? (Math.abs(nhat[0]) < Math.abs(nhat[2]) ? [1, 0, 0] : [0, 0, 1]) : Math.abs(nhat[1]) < Math.abs(nhat[2]) ? [0, 1, 0] : [0, 0, 1];
      proj = [
        nhat[1] * ax[2] - nhat[2] * ax[1],
        nhat[2] * ax[0] - nhat[0] * ax[2],
        nhat[0] * ax[1] - nhat[1] * ax[0],
      ];
      used = 'arbitrary-perpendicular';
    }
    const pl = Math.hypot(...proj);
    const fixed = proj.map((x) => x / pl);
    const w = readVec(glb, tR, v)[3];

    const base = tR.start + tR.stride * v;
    for (let c = 0; c < 3; c++) tR.comp.write(buf, fixed[c], base + c * tR.comp.size);

    entry.fixes.push({
      vertex: v,
      before: t,
      after: [fixed[0], fixed[1], fixed[2], w],
      method: used,
      triangles: tris.map((x) => x.tri),
    });
  }

  // --- verification ---
  const after = glb.json.accessors.map((_, i) => {
    const r = accessorRange(glb, i);
    return { accessor: i, range: [r.start, r.end], sha256: sha(buf.subarray(r.start, r.end)) };
  });
  entry.accessorsUnchanged = before
    .filter((b) => b.accessor !== tangentAcc)
    .every((b) => after[b.accessor].sha256 === b.sha256);
  entry.tangentAccessorChanged = before[tangentAcc].sha256 !== after[tangentAcc].sha256;

  let diffBytes = 0;
  const diffOffsets = [];
  for (let i = 0; i < original.length; i++) {
    if (original[i] !== buf[i]) {
      diffBytes += 1;
      diffOffsets.push(i);
    }
  }
  entry.diffBytes = diffBytes;
  entry.diffOffsets = diffOffsets;
  entry.jsonChunkUnchanged = sha(original.subarray(12, glb.binOffset)) === sha(buf.subarray(12, glb.binOffset));
  entry.sizeUnchanged = original.length === buf.length;
  entry.sha256_after = sha(buf);

  if (!DRY && entry.fixes.length) {
    if (!entry.accessorsUnchanged || !entry.jsonChunkUnchanged || !entry.sizeUnchanged) {
      throw new Error(`refusing to write ${rel}: verification failed`);
    }
    fs.writeFileSync(abs, buf);
  }

  record.files.push(entry);
  console.log(
    `${entry.label}: fixes=${entry.fixes.length} diffBytes=${diffBytes} ` +
      `otherAccessorsIdentical=${entry.accessorsUnchanged} jsonIdentical=${entry.jsonChunkUnchanged} ` +
      `sizeSame=${entry.sizeUnchanged}${DRY ? ' (dry run)' : ''}`
  );
  for (const f of entry.fixes) {
    console.log(
      `  vertex ${f.vertex} ${JSON.stringify(f.before)} -> ${JSON.stringify(f.after.map((x) => +x.toFixed(6)))} via ${f.method}`
    );
  }
}

const recordPath = path.join(
  ROOT,
  'out',
  't72b',
  'consumer_validation',
  DRY ? 'zero_tangent_fix_dryrun.json' : 'zero_tangent_fix_2026_11_24.json'
);

const totalFixes = record.files.reduce((a, f) => a + f.fixes.length, 0);
if (!DRY && totalFixes === 0 && fs.existsSync(recordPath)) {
  // The repair is already applied. Re-running must not replace the record of what
  // was changed with an empty one.
  console.log('\nnothing to fix (already repaired). Existing record left untouched:');
  console.log(recordPath);
} else {
  writeJson(path.basename(recordPath), record);
  console.log('\nwrote ' + recordPath);
}

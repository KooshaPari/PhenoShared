// Emit the report tables from the JSON evidence so the Markdown cannot drift
// from the measurements.
//
// Output: out/t72b/consumer_validation/tables.md

import fs from 'node:fs';
import path from 'node:path';
import { OUTDIR, LABELS, SHIPPED, readJson } from './lib.mjs';

const val = readJson('validator_summary.json');
const three = readJson('three_loader.json');
const gt = readJson('gltf_transform.json');
const edge = readJson('edge_cases.json');
const fix = readJson('zero_tangent_fix_2026_11_24.json');

const blenderCurrent = {
  COL_10000: { tris: 9935, verts: 16588 },
  COL_5000: { tris: 4937, verts: 10049 },
  VOX_10000: { tris: 9999, verts: 29378 },
  VOX_5000: { tris: 4998, verts: 14713 },
  VOX_2000: { tris: 1998, verts: 5906 },
  VOX_1000: { tris: 998, verts: 2910 },
  VOX_500: { tris: 498, verts: 1404 },
  GLTFPACK_10000: { tris: 9999, verts: 29221 },
  // as recorded in blender_counts_repair_2026_11_24.txt, i.e. measured on the
  // 07:38 exports that were superseded by the 08:57-09:08 re-exports
  PREVIOUS_COMMITTED: {
    COL_10000: { tris: 9935, verts: 16588 },
    COL_5000: { tris: 4937, verts: 10049 },
    VOX_10000: { tris: 9997, verts: 29391 },
    VOX_5000: { tris: 4999, verts: 14720 },
    VOX_2000: { tris: 1998, verts: 5910 },
    VOX_1000: { tris: 998, verts: 2906 },
    VOX_500: { tris: 498, verts: 1416 },
    GLTFPACK_10000: { tris: 9997, verts: 29191 },
  },
};

const order = SHIPPED.map((r) => LABELS[r]);
const byLabel = (arr) => Object.fromEntries(arr.map((x) => [x.label, x]));

const V = byLabel(val.files);
const T = byLabel(three.files);
const G = byLabel(gt.files);
const E = byLabel(edge.files);

const lines = [];
const p = (s = '') => lines.push(s);
// A literal | inside a cell would split it, so escape it.
const esc = (v) => String(v).replace(/\|/g, '\\|');
// Report PBR factors at 2 decimals; the raw float noise is in the JSON.
const f2 = (v) => String(+Number(v).toFixed(2));

// ---------------------------------------------------------------- Table 1
p('### Table 1 - Khronos glTF-Validator, per shipped file');
p();
p('| Level | File bytes | Errors | Warnings | Infos | Hints |');
p('|---|---:|---:|---:|---:|---:|');
for (const l of order) {
  const v = V[l];
  p(`| ${l} | ${v.bytes.toLocaleString('en-US')} | ${v.numErrors} | ${v.numWarnings} | ${v.numInfos} | ${v.numHints} |`);
}
p();
p(`Validator: ${val.validator}; Node ${val.node}. Run ${val.run_at}.`);
p();
p('Validator messages, verbatim, after the tangent repair:');
p();
p('| Level | Severity | Code | Pointer | Message |');
p('|---|---|---|---|---|');
for (const l of order) {
  for (const m of V[l].messages) {
    p(`| ${l} | ${m.severity} | \`${m.code}\` | \`${m.pointer}\` | ${m.message} |`);
  }
}
p();
p('Validator messages, verbatim, before the tangent repair (measured against the');
p('pre-fix bytes recovered with `git show HEAD:<path>`):');
p();
p('| Level | Severity | Code | Pointer | Message |');
p('|---|---|---|---|---|');
for (const f of ['COL_10000', 'COL_5000']) {
  const pre = JSON.parse(
    fs.readFileSync(path.join(OUTDIR, 'prefix', `validator_prefix_${f}.json`), 'utf8')
  );
  for (const m of pre.issues.messages) {
    const sev = ['error', 'warning', 'info', 'hint'][m.severity];
    p(`| ${f} | ${sev} | \`${m.code}\` | \`${m.pointer}\` | ${m.message} |`);
  }
}

// ---------------------------------------------------------------- Table 2
p();
p('### Table 2 - real loader results');
p();
p(
  '| Level | three.js parses | three tris | GLTFLoader meshes/prims | three bbox diag | glTF-Transform parses | GT tris | GT verts | Blender tris (shipped bytes) | Blender verts | Previous committed Blender tris |'
);
p('|---|---|---:|---|---:|---|---:|---:|---:|---:|---:|');
for (const l of order) {
  const t = T[l];
  const g = G[l];
  const b = blenderCurrent[l];
  const old = blenderCurrent.PREVIOUS_COMMITTED[l];
  p(
    `| ${l} | ${t.parsed ? 'yes' : 'NO'} | ${t.triangleCount_loaded} | ${t.meshCount_loaded}/${t.primitiveCount_loaded} | ` +
      `${t.bbox ? t.bbox.diagonal.toFixed(4) : '-'} | ${g.parsed ? 'yes' : 'NO'} | ${g.triangles} | ${g.vertices} | ` +
      `${b.tris} | ${b.verts} | ${old.tris === b.tris && old.verts === b.verts ? 'same' : `${old.tris} / ${old.verts} (stale)`} |`
  );
}
p();
p('three.js GLTFLoader extension requirements (timings are measured separately in');
p('09_parse_timing.mjs, because per-file first-parse time is not stable across runs):');
p();
p('| Level | extensionsUsed | extensionsRequired | meshopt decoder needed |');
p('|---|---|---|---|');
for (const l of order) {
  const t = T[l];
  const req = (t.extensionsRequired || []).join(', ') || 'none';
  p(
    `| ${l} | ${(t.extensionsUsed || []).join(', ') || 'none'} | ${req} | ` +
      `${(t.extensionsRequired || []).includes('EXT_meshopt_compression') ? 'yes' : 'no'} |`
  );
}
p();
p('Materials and textures as the loaders resolved them:');
p();
p('| Level | material | metalness | roughness | baseColorTexture | normalTexture (UV set) | texture resolved | image bytes | external URIs |');
p('|---|---|---:|---:|---|---|---|---:|---|');
for (const l of order) {
  const t = T[l];
  const g = G[l];
  const m = g.materials[0];
  const mat = t.materials[0];
  const normal = m.normalTexture;
  p(
    `| ${l} | \`${m.name}\` | ${f2(m.metallicFactor)} | ${f2(m.roughnessFactor)} | ${m.baseColorTexture ? 'yes' : 'none'} | ` +
      `${normal ? esc(normal.texture + ' (texCoord ' + normal.texCoord + ')') : 'none'} | ${mat.textures.normalMap.resolved ? 'yes ' + mat.textures.normalMap.width + 'x' + mat.textures.normalMap.height : 'no'} | ` +
      `${normal ? normal.imageBytes.toLocaleString('en-US') : 0} | ${t.externalUris.length} |`
  );
}

// ---------------------------------------------------------------- Table 3
p();
p('### Table 3 - edge cases (geometry as three.js reports it after dequantisation)');
p();
p(
  '| Level | NaN/Inf pos | NaN/Inf nrm | NaN/Inf tan | zero-length normals | zero-length tangents | ' +
    'max \\|normal\\|-1 | max \\|tangent xyz\\|-1 | tris with repeated index | exactly-zero-area tris | ' +
    'UV tris with \\|det\\| < 1e-9 | TEXCOORD_0 == TEXCOORD_1 |'
);
p('|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|');
for (const l of order) {
  const e = E[l];
  const g = e.geometry;
  const nan = g.nanInf;
  const uv = g.uvZeroAreaTriangles;
  p(
    `| ${l} | ${nan.position?.nan ?? 0}/${nan.position?.inf ?? 0} | ${nan.normal?.nan ?? 0}/${nan.normal?.inf ?? 0} | ` +
      `${nan.tangent?.nan ?? 0}/${nan.tangent?.inf ?? 0} | ${g.normals.zeroLength} | ${g.tangents.zeroLengthXyz} | ` +
      `${g.normals.maxLengthDeviation.toExponential(2)} | ${g.tangents.maxLengthDeviation.toExponential(2)} | ` +
      `${g.degenerateTriangles.repeatedIndex} | ${g.degenerateTriangles.exactZeroArea} | ${uv.uvBelow1e9 ?? 0} | ${g.uvSetsIdentical} |`
  );
}
p();
p('Bounding box against HIGH (`assets/sketchfab/t72b_tank_only.glb`, 10.8038 x 3.4787 x 5.4813, diagonal 12.6043):');
p();
p('| Level | bbox size (x, y, z) | diagonal | diagonal delta vs HIGH | per-axis size delta % | min-corner delta (x, y, z) |');
p('|---|---|---:|---:|---|---|');
for (const l of order) {
  const e = E[l];
  const g = e.geometry;
  const b = e.bboxVsHigh;
  p(
    `| ${l} | ${g.bboxSize.map((v) => v.toFixed(4)).join(', ')} | ${g.bboxDiagonal.toFixed(4)} | ` +
      `${b.diagonalDeltaPct > 0 ? '+' : ''}${b.diagonalDeltaPct}% | ` +
      `${b.perAxisDeltaPct.map((v) => (v > 0 ? '+' : '') + v).join(', ')} | ` +
      `${b.minDelta.map((v) => (v > 0 ? '+' : '') + v).join(', ')} |`
  );
}
p();
p('Packaging:');
p();
p('| Level | file bytes | JSON chunk | BIN chunk | JSON share | chunk count | buffers | images | textures | materials | accessors | glTF version | generator (verbatim) | self-contained |');
p('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|---|');
for (const l of order) {
  const c = E[l].container;
  p(
    `| ${l} | ${E[l].bytes.toLocaleString('en-US')} | ${c.jsonChunkBytes.toLocaleString('en-US')} | ${c.binChunkBytes.toLocaleString('en-US')} | ` +
      `${c.jsonSharePct}% | ${c.chunkCount} | ${c.bufferCount} | ${c.imageCount} | ${c.textureCount} | ${c.materialCount} | ${c.accessorCount} | ` +
      `${c.asset.version} | \`${c.asset.generator}\` | ${E[l].texturesAllEmbedded && E[l].dependencyCount === 0 ? 'yes' : 'no'} |`
  );
}
p();
p('Vertex attribute layout (from glTF-Transform, per primitive):');
p();
p('| Level | attributes | index type | primitive mode |');
p('|---|---|---|---|');
for (const l of order) {
  const prim = G[l].primitiveDetails[0];
  const attrs = prim.attributes
    .map((a) => `${a.semantic} ${a.type}/${a.componentType}${a.normalized ? ' normalized' : ''}`)
    .join('; ');
  p(`| ${l} | ${attrs} | ${prim.indices ? 'indexed, ' + prim.indices / 3 + ' tris' : 'non-indexed'} | ${prim.mode} (TRIANGLES) |`);
}
p();
p('Tangent repair record:');
p();
p('| Level | sha256 before | sha256 after | vertices repaired | changed bytes | other accessors identical | JSON chunk identical | size identical |');
p('|---|---|---|---|---:|---|---|---|');
for (const f of fix.files) {
  p(
    `| ${f.label} | \`${f.sha256_before}\` | \`${f.sha256_after}\` | ${f.fixes.map((x) => x.vertex).join(', ')} | ${f.diffBytes} | ` +
      `${f.accessorsUnchanged} | ${f.jsonChunkUnchanged} | ${f.sizeUnchanged} |`
  );
}

const out = path.join(OUTDIR, 'tables.md');
fs.writeFileSync(out, lines.join('\n') + '\n');
console.log('wrote', out);

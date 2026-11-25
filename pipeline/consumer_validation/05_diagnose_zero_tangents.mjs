// Diagnostic: locate every zero-length TANGENT in the shipped GLBs and describe
// the vertex and the triangles that reference it.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SHIPPED, LABELS, loadGLTFLoader, loadMeshoptDecoder } from './lib.mjs';

globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });

const { GLTFLoader } = await loadGLTFLoader();
const { MeshoptDecoder } = await loadMeshoptDecoder();
await MeshoptDecoder.ready;

for (const rel of SHIPPED) {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  const gltf = await new Promise((res, rej) => {
    const l = new GLTFLoader();
    l.setMeshoptDecoder(MeshoptDecoder);
    l.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej);
  });
  let mesh;
  gltf.scene.traverse((o) => {
    if (o.isMesh) mesh = o;
  });
  const a = mesh.geometry.attributes;
  const t = a.tangent;
  if (!t) {
    console.log(`=== ${LABELS[rel]} === no TANGENT attribute`);
    continue;
  }
  const bad = [];
  for (let i = 0; i < t.count; i++) {
    if (Math.hypot(t.getX(i), t.getY(i), t.getZ(i)) < 1e-6) bad.push(i);
  }
  console.log(`=== ${LABELS[rel]} === zero-length tangents: ${bad.length} ${JSON.stringify(bad)}`);
  if (!bad.length) continue;
  const n = a.normal;
  const p = a.position;
  const uv = a.uv;
  const uv1 = a.uv1;
  const idx = mesh.geometry.index.array;
  for (const v of bad) {
    console.log(
      `  vertex ${v} pos ${[p.getX(v), p.getY(v), p.getZ(v)].map((x) => +x.toFixed(5)).join(',')} ` +
        `normal ${[n.getX(v), n.getY(v), n.getZ(v)].map((x) => +x.toFixed(5)).join(',')} ` +
        `uv ${[uv.getX(v), uv.getY(v)].map((x) => +x.toFixed(6)).join(',')} ` +
        `uv1 ${[uv1.getX(v), uv1.getY(v)].map((x) => +x.toFixed(6)).join(',')} ` +
        `tangentW ${t.getW(v)}`
    );
    let refs = 0;
    for (let tri = 0; tri < idx.length / 3; tri++) {
      const o = [idx[tri * 3], idx[tri * 3 + 1], idx[tri * 3 + 2]];
      if (!o.includes(v)) continue;
      refs += 1;
      const [A, B, C] = o;
      const e1 = [uv.getX(B) - uv.getX(A), uv.getY(B) - uv.getY(A)];
      const e2 = [uv.getX(C) - uv.getX(A), uv.getY(C) - uv.getY(A)];
      const det = e1[0] * e2[1] - e1[1] * e2[0];
      const lens = o.map((x) => Math.hypot(t.getX(x), t.getY(x), t.getZ(x)));
      const px = Math.hypot(
        p.getX(B) - p.getX(A),
        p.getY(B) - p.getY(A),
        p.getZ(B) - p.getZ(A)
      ) * Math.hypot(p.getX(C) - p.getX(A), p.getY(C) - p.getY(A), p.getZ(C) - p.getZ(A));
      console.log(
        `    tri ${tri} indices ${JSON.stringify(o)} uvDet ${det.toExponential(3)} ` +
          `tangentLengths ${lens.map((x) => x.toExponential(2)).join(',')} edgeProduct ${px.toExponential(3)}`
      );
    }
    console.log(`    referenced by ${refs} triangle(s)`);
  }
}

// Derived packaging numbers for the report: image share, geometry bytes, and
// the byte cost of the duplicate/unused TEXCOORD_0 set.
import { readJson } from './lib.mjs';

const gt = readJson('gltf_transform.json');
const edge = readJson('edge_cases.json');
const E = Object.fromEntries(edge.files.map((f) => [f.label, f]));

for (const f of gt.files) {
  const e = E[f.label];
  const img = f.materials[0].normalTexture.imageBytes;
  const total = e.bytes;
  const bin = e.container.binChunkBytes;
  const uvDup = f.vertices * 8; // one VEC2 float32 set
  console.log(
    `${f.label.padEnd(15)} file=${total} image=${img} imageShare=${((img / total) * 100).toFixed(1)}% ` +
      `binMinusImage=${bin - img} duplicateUV0Bytes=${uvDup} duplicateUV0Share=${((uvDup / total) * 100).toFixed(1)}%`
  );
}

// Post-ladder consumer re-check: three.js GLTFLoader + glTF-Transform + structural
// assertions about the texture set.
//
// This is the same pair of independent parsers used in
// CONSUMER_VALIDATION_2026-11-24.md, re-run on the changed bytes, plus the checks the
// texture ladder itself has to pass:
//   * exactly one image per file, image/png, and its sha256 is NOT either of the two
//     images embedded in the source asset (those two are gone from every LOD, which is
//     what "the two deleted texture artefacts are gone from the file" means here);
//   * no baseColorTexture / occlusionTexture / emissiveTexture / metallicRoughnessTexture
//     on any material: the normal map is bound to `normalTexture`, not to a base colour;
//   * the PNG inside the file really is the image the material samples;
//   * triangle counts unchanged from the pre-ladder validation.
//
//   node pipeline/texladder/check_ladder.mjs

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  ROOT,
  SHIPPED,
  LABELS,
  HIGH_SOURCE,
  loadThree,
  loadGLTFLoader,
  loadMeshoptDecoder,
  loadGltfTransform,
  loadGltfTransformExtensions,
} from '../consumer_validation/lib.mjs';

globalThis.self = globalThis;
globalThis.createImageBitmap = async (blob) => {
  const buf = Buffer.from(await blob.arrayBuffer());
  let width = 0, height = 0;
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    width = buf.readUInt32BE(16);
    height = buf.readUInt32BE(20);
  }
  return { width, height, close() {} };
};

const THREE = await loadThree();
const { GLTFLoader } = await loadGLTFLoader();
const { MeshoptDecoder } = await loadMeshoptDecoder();
await MeshoptDecoder.ready;
const core = await loadGltfTransform();
const ext = await loadGltfTransformExtensions();

const EXPECTED_DIM = {
  COL_10000: 1024, COL_5000: 1024, VOX_10000: 1024, VOX_5000: 1024,
  VOX_2000: 512, VOX_1000: 512, VOX_500: 256, GLTFPACK_10000: 1024,
};
// from CONSUMER_VALIDATION_2026-11-24.md table 2, unchanged by a texture swap
const EXPECTED_TRIS = {
  COL_10000: 9935, COL_5000: 4937, VOX_10000: 9999, VOX_5000: 4998,
  VOX_2000: 1998, VOX_1000: 998, VOX_500: 498, GLTFPACK_10000: 9999,
};

const pngInfo = (b) => {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) {
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), bitDepth: b[24], colorType: b[25] };
  }
  return null;
};

// the source asset's two embedded images, by sha256
const sourceHashes = new Set();
{
  const buf = fs.readFileSync(path.join(ROOT, HIGH_SOURCE));
  const jsonLen = buf.readUInt32LE(12);
  const js = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  for (const im of js.images || []) {
    const bv = js.bufferViews[im.bufferView];
    const s = binStart + (bv.byteOffset || 0);
    sourceHashes.add(crypto.createHash('sha256').update(buf.subarray(s, s + bv.byteLength)).digest('hex'));
  }
}

const parseThree = (buf) =>
  new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', resolve, reject);
  });

const io = new core.NodeIO().registerExtensions(ext.ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
});

const out = {
  three: THREE.REVISION,
  node: process.version,
  run_at: new Date().toISOString(),
  source_image_sha256: [...sourceHashes],
  files: [],
};

let failures = 0;
for (const rel of SHIPPED) {
  const label = LABELS[rel];
  const buf = fs.readFileSync(path.join(ROOT, rel));
  const e = { label, file: rel, bytes: buf.length, checks: {}, messages: [] };
  const fail = (m) => { failures++; e.messages.push('FAIL ' + m); };

  // --- three.js load + triangle count
  let tris = 0;
  try {
    const gltf = await parseThree(buf);
    gltf.scene.traverse((o) => {
      if (o.isMesh && o.geometry && o.geometry.index) tris += o.geometry.index.count / 3;
    });
    e.checks.three_parses = true;
  } catch (err) {
    e.checks.three_parses = false;
    fail('three.js parse: ' + err.message);
  }
  e.checks.three_tris = tris;
  if (EXPECTED_TRIS[label] !== tris) fail(`three.js tris ${tris} != ${EXPECTED_TRIS[label]}`);

  // --- glTF-Transform load + material/image graph
  const doc = await io.read(path.join(ROOT, rel));
  const root = doc.getRoot();
  const mats = root.listMaterials();
  e.checks.materials = mats.map((m) => ({
    name: m.getName(),
    baseColorTexture: !!m.getBaseColorTexture(),
    baseColorFactor: m.getBaseColorFactor(),
    metallicRoughnessTexture: !!m.getMetallicRoughnessTexture(),
    normalTexture: !!m.getNormalTexture(),
    normalScale: m.getNormalScale ? m.getNormalScale() : null,
    occlusionTexture: !!m.getOcclusionTexture(),
    emissiveTexture: !!m.getEmissiveTexture(),
    texCoord: m.getNormalTextureInfo() ? m.getNormalTextureInfo().getTexCoord() : null,
  }));
  const imgs = root.listTextures();
  e.checks.textures = imgs.map((t) => {
    const bits = t.getImage();
    const dims = pngInfo(Buffer.from(bits));
    return {
      name: t.getName(),
      mime: t.getMimeType(),
      bytes: bits.byteLength,
      dims,
      sha256: crypto.createHash('sha256').update(Buffer.from(bits)).digest('hex'),
    };
  });

  if (imgs.length !== 1) fail(`expected 1 image, found ${imgs.length}`);
  const t0 = e.checks.textures[0];
  if (t0) {
    if (t0.mime !== 'image/png') fail('image mime ' + t0.mime);
    if (!t0.dims || t0.dims.width !== EXPECTED_DIM[label] || t0.dims.height !== EXPECTED_DIM[label]) {
      fail(`image dims ${JSON.stringify(t0.dims)} != ${EXPECTED_DIM[label]}^2`);
    }
    if (sourceHashes.has(t0.sha256)) fail('embedded image is one of the source asset images');
  }
  for (const m of e.checks.materials) {
    if (m.baseColorTexture) fail(`${m.name}: has a baseColorTexture`);
    if (m.metallicRoughnessTexture) fail(`${m.name}: has a metallicRoughnessTexture`);
    if (m.occlusionTexture) fail(`${m.name}: has an occlusionTexture`);
    if (m.emissiveTexture) fail(`${m.name}: has an emissiveTexture`);
    if (!m.normalTexture) fail(`${m.name}: no normalTexture`);
    if (m.texCoord !== 1) fail(`${m.name}: normalTexture texCoord ${m.texCoord} != 1`);
  }

  e.checks.texture_bound_to_normal = e.checks.materials.every((m) => m.normalTexture);
  e.checks.pass = e.messages.length === 0;
  out.files.push(e);
  console.log(
    `${label.padEnd(15)} three=${e.checks.three_parses ? 'ok' : 'FAIL'} tris=${tris} ` +
      `img=${t0 ? `${t0.dims.width}x${t0.dims.height} ${t0.bytes}B` : 'none'} ` +
      `baseColorTex=${e.checks.materials[0] ? e.checks.materials[0].baseColorTexture : '?'} ` +
      `${e.checks.pass ? 'PASS' : 'FAIL'}`
  );
  for (const m of e.messages) console.log('   ' + m);
}

const dest = path.join(ROOT, 'out', 't72b', 'texladder', 'check_ladder.json');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(out, null, 2) + '\n');
console.log(`\n${out.files.length} files, ${failures} failed checks -> ${path.relative(ROOT, dest)}`);
process.exit(failures ? 1 : 0);

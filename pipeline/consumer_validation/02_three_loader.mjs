// STEP 2a: three.js GLTFLoader smoke test.
//
// three.js r187 GLTFLoader parsing each shipped GLB from an ArrayBuffer. This is
// a real, engine-grade glTF loader (the one most web engines ship), used
// unmodified; only the two browser globals it needs for texture decode are
// stubbed, and the stubs are reported so nothing is silently faked.
//
// Output: out/t72b/consumer_validation/three_loader.json

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SHIPPED, LABELS, writeJson, loadThree, loadGLTFLoader, loadMeshoptDecoder } from './lib.mjs';

// --- browser globals three.js expects -------------------------------------
// `self` is referenced by a few three modules; ImageBitmap decode is not
// available in Node, so createImageBitmap returns a placeholder bitmap. That is
// the ONLY synthetic part of this test: it proves the loader reached the point
// of handing a decoded image to a texture, not that the PNG pixels are correct.
let imageBitmapCalls = 0;
const imageBitmapSizes = [];
globalThis.self = globalThis;
globalThis.createImageBitmap = async (blob) => {
  imageBitmapCalls += 1;
  const buf = Buffer.from(await blob.arrayBuffer());
  // Read the PNG IHDR so the reported size is the real one, not a placeholder.
  let width = 0;
  let height = 0;
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    width = buf.readUInt32BE(16);
    height = buf.readUInt32BE(20);
  }
  imageBitmapSizes.push({ bytes: buf.length, width, height });
  return { width, height, close() {} };
};

const THREE = await loadThree();
const { GLTFLoader } = await loadGLTFLoader();
const { MeshoptDecoder } = await loadMeshoptDecoder();
await MeshoptDecoder.ready;

const results = {
  loader: 'three.js ' + THREE.REVISION + ' GLTFLoader',
  node: process.version,
  stubs: [
    'globalThis.self = globalThis',
    'globalThis.createImageBitmap -> reads PNG IHDR for width/height, no pixel decode',
  ],
  run_at: new Date().toISOString(),
  files: [],
};

function parse(buf) {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', resolve, reject);
  });
}

for (const rel of SHIPPED) {
  const abs = path.join(ROOT, rel);
  const label = LABELS[rel];
  const buf = fs.readFileSync(abs);
  const entry = { label, file: rel, bytes: buf.length };
  imageBitmapCalls = 0;
  imageBitmapSizes.length = 0;

  let gltf;
  const t0 = process.hrtime.bigint();
  try {
    gltf = await parse(buf);
    entry.parsed = true;
  } catch (err) {
    entry.parsed = false;
    entry.error_name = err && err.name;
    entry.error_message = err && err.message;
    entry.error_stack_head = err && err.stack ? String(err.stack).split('\n').slice(0, 4).join('\n') : null;
  }
  entry.parse_ms = Number((process.hrtime.bigint() - t0) / 1000000n);

  if (entry.parsed) {
    const json = gltf.parser.json;
    entry.asset = { version: json.asset.version, generator: json.asset.generator };
    entry.extensionsUsed = json.extensionsUsed || [];
    entry.extensionsRequired = json.extensionsRequired || [];
    entry.meshCount_json = (json.meshes || []).length;
    entry.primitiveCount_json = (json.meshes || []).reduce((a, m) => a + m.primitives.length, 0);
    entry.nodeCount_json = (json.nodes || []).length;
    entry.materialCount_json = (json.materials || []).length;
    entry.imageCount_json = (json.images || []).length;
    entry.textureCount_json = (json.textures || []).length;

    // Scene graph walk: counts and bbox as three.js computes them.
    const scene = gltf.scene;
    scene.updateMatrixWorld(true);
    let meshCount = 0;
    let primCount = 0;
    let tris = 0;
    let verts = 0;
    let indexedPrims = 0;
    const attrSets = new Set();
    for (const obj of scene.children.length ? scene.children : [scene]) {
      obj.traverse((o) => {
        if (!o.isMesh && !o.isSkinnedMesh) return;
        meshCount += 1;
        const g = o.geometry;
        if (g.index) {
          indexedPrims += 1;
          tris += g.index.count / 3;
        } else if (g.attributes.position) {
          tris += g.attributes.position.count / 3;
        }
        if (g.attributes.position) verts += g.attributes.position.count;
        primCount += g.groups && g.groups.length > 1 ? g.groups.length : 1;
        attrSets.add(Object.keys(g.attributes).sort().join(','));
      });
    }
    entry.meshCount_loaded = meshCount;
    entry.primitiveCount_loaded = primCount;
    entry.triangleCount_loaded = tris;
    entry.triangleCount_json = (json.meshes || []).reduce(
      (a, m) =>
        a +
        m.primitives.reduce((b, p) => {
          const n = p.indices != null ? json.accessors[p.indices].count : json.accessors[p.attributes.POSITION].count;
          return b + n / 3;
        }, 0),
      0
    );
    entry.vertexCount_loaded = verts;
    entry.indexedPrimitives = indexedPrims;
    entry.geometryAttributeSets = [...attrSets];

    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    entry.bbox = {
      min: box.min.toArray(),
      max: box.max.toArray(),
      size: size.toArray(),
      diagonal: Math.hypot(size.x, size.y, size.z),
      empty: box.isEmpty(),
    };

    // Materials and textures.
    const mats = [];
    const seenMat = new Set();
    for (const obj of (scene.children.length ? scene.children : [scene])) {
      obj.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        if (seenMat.has(o.material)) return;
        seenMat.add(o.material);
        const m = o.material;
        const slots = {};
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) {
          if (m[k]) {
            slots[k] = {
              resolved: !!m[k].image,
              width: m[k].image ? m[k].image.width : null,
              height: m[k].image ? m[k].image.height : null,
              colorSpace: m[k].colorSpace,
              flipY: m[k].flipY,
            };
          }
        }
        mats.push({
          name: m.name,
          type: m.type,
          metalness: m.metalness,
          roughness: m.roughness,
          vertexColors: m.vertexColors,
          normalScale: m.normalScale ? m.normalScale.toArray() : null,
          textures: slots,
        });
      });
    }
    entry.materials = mats;

    // External dependencies: anything in buffers/images that is a non-data URI
    // would need to be fetched from disk or network.
    const external = [];
    for (const [i, b] of (json.buffers || []).entries()) {
      if (b.uri && !b.uri.startsWith('data:')) external.push(`/buffers/${i}: ${b.uri}`);
    }
    for (const [i, im] of (json.images || []).entries()) {
      if (im.uri && !im.uri.startsWith('data:')) external.push(`/images/${i}: ${im.uri}`);
    }
    entry.externalUris = external;
    entry.selfContained = external.length === 0;
    entry.imageBitmapsDecoded = imageBitmapCalls;
    entry.imageBitmapSizes = imageBitmapSizes.slice();
  }

  results.files.push(entry);
  console.log(
    `${label.padEnd(15)} parsed=${entry.parsed} tris=${entry.triangleCount_loaded ?? '-'} ` +
      `meshes=${entry.meshCount_loaded ?? '-'} bboxDiag=${entry.bbox ? entry.bbox.diagonal.toFixed(4) : '-'} ` +
      `ext=${(entry.extensionsUsed || []).join(',') || '-'}` +
      (entry.parsed ? '' : ` :: ${entry.error_name}: ${entry.error_message}`)
  );
}

writeJson('three_loader.json', results);
console.log('\nwrote out/t72b/consumer_validation/three_loader.json');

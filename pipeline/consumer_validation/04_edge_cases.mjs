// STEP 3: edge cases and packaging, measured on what a real consumer sees.
//
// Geometry is taken from three.js after GLTFLoader has dequantised and
// applied the node hierarchy (i.e. exactly the floats an engine would vertex-
// process). Container layout, JSON-level index integrity and asset metadata are
// read from the raw GLB bytes.
//
// Output: out/t72b/consumer_validation/edge_cases.json

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SHIPPED, LABELS, readJson, writeJson, loadThree, loadGLTFLoader, loadMeshoptDecoder } from './lib.mjs';

const gt = readJson('gltf_transform.json');
const HIGH = gt.high_source.bbox;

globalThis.self = globalThis;
globalThis.createImageBitmap = async (blob) => {
  const buf = Buffer.from(await blob.arrayBuffer());
  const width = buf.length > 24 ? buf.readUInt32BE(16) : 0;
  const height = buf.length > 24 ? buf.readUInt32BE(20) : 0;
  return { width, height, close() {} };
};

const THREE = await loadThree();
const { GLTFLoader } = await loadGLTFLoader();
const { MeshoptDecoder } = await loadMeshoptDecoder();
await MeshoptDecoder.ready;

// ---------------------------------------------------------------- container
function readContainer(buf) {
  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  const length = buf.readUInt32LE(8);
  const chunks = [];
  let off = 12;
  while (off + 8 <= buf.length) {
    const chunkLength = buf.readUInt32LE(off);
    const chunkType = buf.readUInt32LE(off + 4);
    const typeName = Buffer.from(buf.subarray(off + 4, off + 8)).toString('ascii');
    chunks.push({ offset: off, chunkLength, chunkType, chunkTypeHex: chunkType.toString(16), type: typeName, dataOffset: off + 8 });
    off += 8 + chunkLength + ((4 - (chunkLength % 4)) % 4);
  }
  const JSON_TYPE = 0x4e4f534a; // 'JSON'
  const BIN_TYPE = 0x004e4942; // 'BIN\0'
  const jsonChunk = chunks.find((c) => c.chunkType === JSON_TYPE);
  const binChunk = chunks.find((c) => c.chunkType === BIN_TYPE);
  const json = JSON.parse(buf.subarray(jsonChunk.dataOffset, jsonChunk.dataOffset + jsonChunk.chunkLength).toString('utf8'));
  return {
    magicOk: magic === 0x46546c67,
    version,
    declaredLength: length,
    actualLength: buf.length,
    lengthMatches: length === buf.length,
    chunkCount: chunks.length,
    chunks: chunks.map((c) => ({ type: c.type, length: c.chunkLength })),
    jsonChunkBytes: jsonChunk ? jsonChunk.chunkLength : 0,
    binChunkBytes: binChunk ? binChunk.chunkLength : 0,
    overheadBytes: buf.length - (jsonChunk ? jsonChunk.chunkLength : 0) - (binChunk ? binChunk.chunkLength : 0),
    json,
  };
}

// ---------------------------------------------------------------- geometry
function parse(buf) {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', resolve, reject);
  });
}

function collectMeshes(scene) {
  const out = [];
  for (const child of scene.children.length ? scene.children : [scene]) {
    child.traverse((o) => {
      if (o.isMesh) out.push(o);
    });
  }
  return out;
}

function checkFloatArray(arr) {
  let nan = 0;
  let inf = 0;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (Number.isNaN(v)) nan += 1;
    else if (!Number.isFinite(v)) inf += 1;
  }
  return { nan, inf };
}

const results = {
  note: 'geometry read through three.js GLTFLoader after dequantisation; container/JSON read from raw bytes',
  high_bbox: HIGH,
  run_at: new Date().toISOString(),
  files: [],
};

for (const rel of SHIPPED) {
  const abs = path.join(ROOT, rel);
  const label = LABELS[rel];
  const buf = fs.readFileSync(abs);
  const c = readContainer(buf);
  const json = c.json;
  const entry = { label, file: rel, bytes: buf.length };

  entry.container = {
    magicOk: c.magicOk,
    glbVersion: c.version,
    declaredLength: c.declaredLength,
    actualLength: c.actualLength,
    lengthMatches: c.lengthMatches,
    chunkCount: c.chunkCount,
    chunks: c.chunks,
    jsonChunkBytes: c.jsonChunkBytes,
    binChunkBytes: c.binChunkBytes,
    jsonSharePct: +((c.jsonChunkBytes / buf.length) * 100).toFixed(2),
    binSharePct: +((c.binChunkBytes / buf.length) * 100).toFixed(2),
    overheadBytes: c.overheadBytes,
    asset: json.asset,
    extensionsUsed: json.extensionsUsed || [],
    extensionsRequired: json.extensionsRequired || [],
    bufferCount: (json.buffers || []).length,
    bufferViewCount: (json.bufferViews || []).length,
    imageCount: (json.images || []).length,
    textureCount: (json.textures || []).length,
    materialCount: (json.materials || []).length,
    samplerCount: (json.samplers || []).length,
    accessorCount: (json.accessors || []).length,
  };

  // --- JSON index integrity (dangling references) ---
  const errs = [];
  const imgCount = (json.images || []).length;
  const texCount = (json.textures || []).length;
  const bvCount = (json.bufferViews || []).length;
  const accCount = (json.accessors || []).length;
  for (const [i, b] of (json.buffers || []).entries()) {
    if (b.uri && !b.uri.startsWith('data:')) errs.push(`buffers[${i}].uri is external: ${b.uri}`);
  }
  for (const [i, im] of (json.images || []).entries()) {
    if (im.uri && !im.uri.startsWith('data:')) errs.push(`images[${i}].uri is external: ${im.uri}`);
    if (im.bufferView != null && im.bufferView >= bvCount) errs.push(`images[${i}].bufferView ${im.bufferView} out of range (${bvCount})`);
    if (im.bufferView == null && !im.uri) errs.push(`images[${i}] has neither bufferView nor uri`);
  }
  for (const [i, t] of (json.textures || []).entries()) {
    if (t.source != null && t.source >= imgCount) errs.push(`textures[${i}].source ${t.source} out of range (${imgCount})`);
    if (t.sampler != null && t.sampler >= (json.samplers || []).length)
      errs.push(`textures[${i}].sampler ${t.sampler} out of range`);
  }
  const matRefs = [];
  for (const [i, m] of (json.materials || []).entries()) {
    for (const slotName of ['baseColorTexture', 'metallicRoughnessTexture', 'emissiveTexture', 'occlusionTexture', 'normalTexture']) {
      const src = slotName === 'baseColorTexture' || slotName === 'metallicRoughnessTexture' ? (m.pbrMetallicRoughness || {})[slotName] : m[slotName];
      if (!src) continue;
      matRefs.push({ material: i, slot: slotName, texture: src.index, texCoord: src.texCoord ?? 0 });
      if (src.index == null || src.index >= texCount) errs.push(`materials[${i}].${slotName}.index ${src.index} out of range (${texCount})`);
    }
  }
  for (const [i, m] of (json.meshes || []).entries()) {
    for (const [p, prim] of m.primitives.entries()) {
      if (prim.indices != null && prim.indices >= accCount) errs.push(`meshes[${i}].primitives[${p}].indices out of range`);
      for (const [sem, ai] of Object.entries(prim.attributes)) if (ai >= accCount) errs.push(`meshes[${i}].primitives[${p}].${sem} accessor ${ai} out of range`);
      if (prim.material != null && prim.material >= (json.materials || []).length) errs.push(`meshes[${i}].primitives[${p}].material out of range`);
      if (prim.mode != null && prim.mode !== 4) errs.push(`meshes[${i}].primitives[${p}].mode ${prim.mode} is not TRIANGLES`);
    }
  }
  entry.jsonIndexErrors = errs;
  entry.jsonIndexOk = errs.length === 0;
  entry.materialTextureBindings = matRefs;
  entry.texturesAllEmbedded = (json.images || []).every((im) => im.bufferView != null);
  entry.dependencyCount = (json.buffers || []).filter((b) => b.uri && !b.uri.startsWith('data:')).length +
    (json.images || []).filter((im) => im.uri && !im.uri.startsWith('data:')).length;

  // --- geometry ---
  const gltf = await parse(buf);
  const meshes = collectMeshes(gltf.scene);
  entry.meshCount = meshes.length;

  const geo = { nanInf: {}, normals: {}, tangents: {}, uvs: {}, degenerate: {}, bbox: {} };
  let totalTris = 0;
  let totalVerts = 0;
  const bbox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  const normalLenBad = { zero: 0, nonUnit: 0, maxDeviation: 0 };
  const tangentBad = { zeroXyz: 0, nonUnitXyz: 0, wNotPm1: 0, maxDeviation: 0 };
  let degenerateExact = 0;
  let degenerateTiny = 0;
  let repeatedIndex = 0;
  const uvSets = {};
  const uvZeroArea = {};
  let uvIdentity = null;

  for (const m of meshes) {
    const g = m.geometry;
    const pos = g.attributes.position;
    if (!pos) continue;
    totalVerts += pos.count;
    m.updateMatrixWorld(true);
    const wm = m.matrixWorld.elements; // column-major

    // three.js stores KHR_mesh_quantization data as raw integer arrays with a
    // `normalized` flag, so Array readbacks are quantised. getX/getY/getZ apply
    // the normalisation factor, which is what the renderer actually uses.
    const worldPos = new Float64Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      worldPos[i * 3] = wm[0] * x + wm[4] * y + wm[8] * z + wm[12];
      worldPos[i * 3 + 1] = wm[1] * x + wm[5] * y + wm[9] * z + wm[13];
      worldPos[i * 3 + 2] = wm[2] * x + wm[6] * y + wm[10] * z + wm[14];
    }

    geo.nanInf.position = geo.nanInf.position || { nan: 0, inf: 0 };
    const pChk = checkFloatArray(worldPos);
    geo.nanInf.position.nan += pChk.nan;
    geo.nanInf.position.inf += pChk.inf;

    // bbox from actual vertices (not accessor min/max, not the loader's box)
    for (let i = 0; i < worldPos.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = worldPos[i + k];
        if (v < bbox.min[k]) bbox.min[k] = v;
        if (v > bbox.max[k]) bbox.max[k] = v;
      }
    }

    if (g.attributes.normal) {
      geo.nanInf.normal = geo.nanInf.normal || { nan: 0, inf: 0 };
      const na = g.attributes.normal;
      const deq = new Float64Array(na.count * 3);
      for (let i = 0; i < na.count; i++) {
        deq[i * 3] = na.getX(i);
        deq[i * 3 + 1] = na.getY(i);
        deq[i * 3 + 2] = na.getZ(i);
      }
      const nChk = checkFloatArray(deq);
      geo.nanInf.normal.nan += nChk.nan;
      geo.nanInf.normal.inf += nChk.inf;
      for (let i = 0; i < deq.length; i += 3) {
        const len = Math.hypot(deq[i], deq[i + 1], deq[i + 2]);
        if (len === 0) normalLenBad.zero += 1;
        const dev = Math.abs(len - 1);
        if (dev > 1e-3) normalLenBad.nonUnit += 1;
        if (dev > normalLenBad.maxDeviation) normalLenBad.maxDeviation = dev;
      }
    } else {
      geo.normals.absent = true;
    }

    if (g.attributes.tangent) {
      geo.nanInf.tangent = geo.nanInf.tangent || { nan: 0, inf: 0 };
      const ta = g.attributes.tangent;
      const deq = new Float64Array(ta.count * 4);
      for (let i = 0; i < ta.count; i++) {
        deq[i * 4] = ta.getX(i);
        deq[i * 4 + 1] = ta.getY(i);
        deq[i * 4 + 2] = ta.getZ(i);
        deq[i * 4 + 3] = ta.getW(i);
      }
      const tChk = checkFloatArray(deq);
      geo.nanInf.tangent.nan += tChk.nan;
      geo.nanInf.tangent.inf += tChk.inf;
      for (let i = 0; i < deq.length; i += 4) {
        const len = Math.hypot(deq[i], deq[i + 1], deq[i + 2]);
        if (len === 0) tangentBad.zeroXyz += 1;
        const dev = Math.abs(len - 1);
        if (dev > 1e-3) tangentBad.nonUnitXyz += 1;
        if (dev > tangentBad.maxDeviation) tangentBad.maxDeviation = dev;
        if (Math.abs(Math.abs(deq[i + 3]) - 1) > 1e-3) tangentBad.wNotPm1 += 1;
      }
    } else {
      geo.tangents.absent = true;
    }

    const uvArrays = {};
    for (const name of Object.keys(g.attributes)) {
      if (!name.startsWith('uv')) continue;
      const uv = g.attributes[name];
      const a = new Float64Array(uv.count * 2);
      for (let i = 0; i < uv.count; i++) {
        a[i * 2] = uv.getX(i);
        a[i * 2 + 1] = uv.getY(i);
      }
      uvArrays[name] = a;
      if (!uvSets[name]) {
        uvSets[name] = { present: true, count: 0, min: [Infinity, Infinity], max: [-Infinity, -Infinity], nan: 0 };
      }
      uvSets[name].count += uv.count;
      for (let i = 0; i < a.length; i += 2) {
        if (Number.isNaN(a[i]) || Number.isNaN(a[i + 1])) uvSets[name].nan += 1;
        if (a[i] < uvSets[name].min[0]) uvSets[name].min[0] = a[i];
        if (a[i + 1] < uvSets[name].min[1]) uvSets[name].min[1] = a[i + 1];
        if (a[i] > uvSets[name].max[0]) uvSets[name].max[0] = a[i];
        if (a[i + 1] > uvSets[name].max[1]) uvSets[name].max[1] = a[i + 1];
      }
    }

    // Triangles: index or implicit, plus degeneracy. Positions are world space.
    const idx = g.index ? g.index.array : null;
    const nTri = idx ? idx.length / 3 : pos.count / 3;
    totalTris += nTri;
    const uv0 = uvArrays.uv ?? null;
    uvZeroArea.uv = uvZeroArea.uv ?? 0;
    uvZeroArea.uv1 = uvZeroArea.uv1 ?? 0;
    const uv1 = uvArrays.uv1 ?? null;

    for (let t = 0; t < nTri; t++) {
      const i0 = idx ? idx[t * 3] : t * 3;
      const i1 = idx ? idx[t * 3 + 1] : t * 3 + 1;
      const i2 = idx ? idx[t * 3 + 2] : t * 3 + 2;
      if (i0 === i1 || i1 === i2 || i0 === i2) {
        repeatedIndex += 1;
        continue;
      }
      const ax = worldPos[i1 * 3] - worldPos[i0 * 3];
      const ay = worldPos[i1 * 3 + 1] - worldPos[i0 * 3 + 1];
      const az = worldPos[i1 * 3 + 2] - worldPos[i0 * 3 + 2];
      const bx = worldPos[i2 * 3] - worldPos[i0 * 3];
      const by = worldPos[i2 * 3 + 1] - worldPos[i0 * 3 + 1];
      const bz = worldPos[i2 * 3 + 2] - worldPos[i0 * 3 + 2];
      const cx = ay * bz - az * by;
      const cy = az * bx - ax * bz;
      const cz = ax * by - ay * bx;
      const area2 = Math.hypot(cx, cy, cz);
      if (area2 === 0) degenerateExact += 1;
      if (area2 < 1e-12) degenerateTiny += 1;
      if (uv0) {
        const u0x = uv0[i0 * 2], u0y = uv0[i0 * 2 + 1];
        const e1x = uv0[i1 * 2] - u0x, e1y = uv0[i1 * 2 + 1] - u0y;
        const e2x = uv0[i2 * 2] - u0x, e2y = uv0[i2 * 2 + 1] - u0y;
        const det = Math.abs(e1x * e2y - e1y * e2x);
        if (det === 0) uvZeroArea.uv += 1;
        if (det < 1e-9) uvZeroArea.uvBelow1e9 = (uvZeroArea.uvBelow1e9 ?? 0) + 1;
        if (det < 1e-6) uvZeroArea.uvBelow1e6 = (uvZeroArea.uvBelow1e6 ?? 0) + 1;
      }
      if (uv1) {
        const u0x = uv1[i0 * 2], u0y = uv1[i0 * 2 + 1];
        const e1x = uv1[i1 * 2] - u0x, e1y = uv1[i1 * 2 + 1] - u0y;
        const e2x = uv1[i2 * 2] - u0x, e2y = uv1[i2 * 2 + 1] - u0y;
        const det = Math.abs(e1x * e2y - e1y * e2x);
        if (det === 0) uvZeroArea.uv1 += 1;
        if (det < 1e-9) uvZeroArea.uv1Below1e9 = (uvZeroArea.uv1Below1e9 ?? 0) + 1;
        if (det < 1e-6) uvZeroArea.uv1Below1e6 = (uvZeroArea.uv1Below1e6 ?? 0) + 1;
      }
    }

    // Are TEXCOORD_0 and TEXCOORD_1 the same values?
    if (uv0 && uv1) {
      let same = uv0.length === uv1.length;
      if (same) {
        for (let i = 0; i < uv0.length; i++) {
          if (uv0[i] !== uv1[i]) {
            same = false;
            break;
          }
        }
      }
      uvIdentity = uvIdentity === null ? same : uvIdentity && same;
    }
  }

  entry.geometry = {
    triangles: totalTris,
    vertices: totalVerts,
    nanInf: geo.nanInf,
    normals: {
      present: !geo.normals.absent,
      zeroLength: normalLenBad.zero,
      nonUnitGt1e3: normalLenBad.nonUnit,
      maxLengthDeviation: normalLenBad.maxDeviation,
    },
    tangents: {
      present: !geo.tangents.absent,
      zeroLengthXyz: tangentBad.zeroXyz,
      nonUnitXyzGt1e3: tangentBad.nonUnitXyz,
      wNotPlusMinusOne: tangentBad.wNotPm1,
      maxLengthDeviation: tangentBad.maxDeviation,
      neededByNormalMap: entry.materialTextureBindings.some((b) => b.slot === 'normalTexture'),
    },
    degenerateTriangles: { exactZeroArea: degenerateExact, below1e12: degenerateTiny, repeatedIndex },
    uvSets,
    uvZeroAreaTriangles: uvZeroArea,
    uvSetsIdentical: uvIdentity,
    bbox,
  };

  entry.geometry.bboxSize = [bbox.max[0] - bbox.min[0], bbox.max[1] - bbox.min[1], bbox.max[2] - bbox.min[2]];
  entry.geometry.bboxDiagonal = Math.hypot(...entry.geometry.bboxSize);
  entry.bboxVsHigh = {
    highSize: HIGH.size,
    highDiagonal: gt.high_source.diagonal,
    diagonalDeltaPct: +(((entry.geometry.bboxDiagonal - gt.high_source.diagonal) / gt.high_source.diagonal) * 100).toFixed(3),
    perAxisDelta: [0, 1, 2].map((k) => +(entry.geometry.bboxSize[k] - HIGH.size[k]).toFixed(4)),
    perAxisDeltaPct: [0, 1, 2].map((k) => +(((entry.geometry.bboxSize[k] - HIGH.size[k]) / HIGH.size[k]) * 100).toFixed(3)),
    minDelta: [0, 1, 2].map((k) => +(bbox.min[k] - HIGH.min[k]).toFixed(4)),
    maxDelta: [0, 1, 2].map((k) => +(bbox.max[k] - HIGH.max[k]).toFixed(4)),
  };

  results.files.push(entry);
  const g2 = entry.geometry;
  console.log(
    `${label.padEnd(15)} tris=${g2.triangles} nan=${JSON.stringify(geo.nanInf)} ` +
      `normZero=${g2.normals.zeroLength} normDev=${g2.normals.maxLengthDeviation.toExponential(2)} ` +
      `tanZero=${g2.tangents.zeroLengthXyz} degen0=${g2.degenerateTriangles.exactZeroArea} ` +
      `uvIdentical=${g2.uvSetsIdentical} jsonIdxOk=${entry.jsonIndexOk} diagDelta=${entry.bboxVsHigh.diagonalDeltaPct}%`
  );
}

writeJson('edge_cases.json', results);
console.log('\nwrote out/t72b/consumer_validation/edge_cases.json');

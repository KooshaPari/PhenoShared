// STEP 2b / STEP 3 structural: glTF-Transform (Don McCurdy's asset-pipeline
// library, the one behind Needle, Poly Haven, model-viewer tooling) reading
// every shipped GLB and reporting the document graph as that library sees it.
//
// This is a second, independent consumer: different parser, different
// accessor implementation, and it decompresses EXT_meshopt_compression itself.
//
// Output: out/t72b/consumer_validation/gltf_transform.json

import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT,
  SHIPPED,
  LABELS,
  HIGH_SOURCE,
  writeJson,
  loadGltfTransform,
  loadGltfTransformExtensions,
  loadMeshoptDecoder,
} from './lib.mjs';

const { NodeIO } = await loadGltfTransform();
const { ALL_EXTENSIONS } = await loadGltfTransformExtensions();
const { MeshoptDecoder } = await loadMeshoptDecoder();
await MeshoptDecoder.ready;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
});

const results = {
  library: '@gltf-transform/core NodeIO + ALL_EXTENSIONS + three meshopt decoder',
  node: process.version,
  run_at: new Date().toISOString(),
  files: [],
};

function readAbs(abs) {
  return io.readBinary(new Uint8Array(fs.readFileSync(abs)));
}

// HIGH reference bbox, computed once from the source scene.
{
  const doc = await readAbs(path.join(ROOT, HIGH_SOURCE));
  const scene = doc.getRoot().listScenes()[0];
  const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  // glTF-Transform computes world matrices for us via node.getWorldMatrix().
  for (const node of scene.listChildren()) {
    node.traverse((n) => {
      const mesh = n.getMesh();
      if (!mesh) return;
      const wm = n.getWorldMatrix();
      for (const prim of mesh.listPrimitives()) {
        const pos = prim.getAttribute('POSITION');
        if (!pos) continue;
        const arr = pos.getArray();
        const stride = pos.getElementSize();
        const min = pos.getMin([]);
        const max = pos.getMax([]);
        // Transform the 8 corners of the accessor AABB into world space.
        for (let c = 0; c < 8; c++) {
          const p = [
            c & 1 ? max[0] : min[0],
            c & 2 ? max[1] : min[1],
            c & 4 ? max[2] : min[2],
            1,
          ];
          const w = [
            wm[0] * p[0] + wm[4] * p[1] + wm[8] * p[2] + wm[12],
            wm[1] * p[0] + wm[5] * p[1] + wm[9] * p[2] + wm[13],
            wm[2] * p[0] + wm[6] * p[1] + wm[10] * p[2] + wm[14],
          ];
          for (let k = 0; k < 3; k++) {
            if (w[k] < box.min[k]) box.min[k] = w[k];
            if (w[k] > box.max[k]) box.max[k] = w[k];
          }
        }
        void arr;
        void stride;
      }
    });
  }
  const size = [box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]];
  results.high_source = {
    file: HIGH_SOURCE,
    method: 'glTF-Transform POSITION accessor min/max x world matrix, per primitive',
    bbox: { min: box.min, max: box.max, size },
    diagonal: Math.hypot(size[0], size[1], size[2]),
  };
  console.log(
    `HIGH source bbox size ${size.map((v) => v.toFixed(4)).join(' x ')} diagonal ${results.high_source.diagonal.toFixed(4)}`
  );
}

for (const rel of SHIPPED) {
  const abs = path.join(ROOT, rel);
  const label = LABELS[rel];
  const entry = { label, file: rel, bytes: fs.statSync(abs).size };

  let doc;
  const t0 = process.hrtime.bigint();
  try {
    doc = await readAbs(abs);
    entry.parsed = true;
  } catch (err) {
    entry.parsed = false;
    entry.error_name = err && err.name;
    entry.error_message = err && err.message;
    entry.error_stack_head = err && err.stack ? String(err.stack).split('\n').slice(0, 5).join('\n') : null;
  }
  entry.parse_ms = Number((process.hrtime.bigint() - t0) / 1000000n);

  if (entry.parsed) {
    const root = doc.getRoot();
    const scene = root.listScenes()[0];
    entry.asset = root.getAsset();
    entry.extensionsUsed = root.listExtensionsUsed().map((e) => e.extensionName);
    entry.extensionsRequired = root.listExtensionsRequired().map((e) => e.extensionName);

    // Counts from the document graph, independent of the validator.
    let prims = 0;
    let tris = 0;
    let verts = 0;
    let instances = 0;
    const primReports = [];
    for (const node of scene.listChildren()) {
      node.traverse((n) => {
        const mesh = n.getMesh();
        if (!mesh) return;
        instances += 1;
        for (const prim of mesh.listPrimitives()) {
          prims += 1;
          const idx = prim.getIndices();
          const pos = prim.getAttribute('POSITION');
          const nTris = idx ? idx.getCount() / 3 : pos.getCount() / 3;
          tris += nTris;
          verts += pos.getCount();
          primReports.push({
            mesh: mesh.getName(),
            node: n.getName(),
            mode: prim.getMode(),
            vertices: pos.getCount(),
            indices: idx ? idx.getCount() : null,
            triangles: nTris,
            attributes: prim.listSemantics().map((sem) => {
              const a = prim.getAttribute(sem);
              return {
                semantic: sem,
                type: a.getType(),
                componentType: a.getComponentType(),
                normalized: a.getNormalized(),
                count: a.getCount(),
                elementSize: a.getElementSize(),
                min: a.getMin([]),
                max: a.getMax([]),
              };
            }),
            material: prim.getMaterial() ? prim.getMaterial().getName() : null,
          });
        }
      });
    }
    entry.meshInstances = instances;
    entry.primitives = prims;
    entry.triangles = tris;
    entry.vertices = verts;
    entry.primitiveDetails = primReports;

    // Materials: slot bindings, texCoord indices, and whether the referenced
    // texture actually carries image bytes.
    entry.materials = root.listMaterials().map((m) => {
      const slot = (tex, info) => {
        if (!tex) return null;
        const img = tex.getImage();
        return {
          texture: tex.getName() || null,
          mimeType: tex.getMimeType(),
          texCoord: info ? info.getTexCoord() : null,
          sampler: info
            ? { magFilter: info.getMagFilter(), minFilter: info.getMinFilter(), wrapS: info.getWrapS(), wrapT: info.getWrapT() }
            : null,
          imageBytes: img ? img.byteLength : 0,
          source: tex.getURI() ? 'uri:' + tex.getURI() : 'bufferView',
        };
      };
      return {
        name: m.getName(),
        baseColorFactor: m.getBaseColorFactor(),
        metallicFactor: m.getMetallicFactor(),
        roughnessFactor: m.getRoughnessFactor(),
        baseColorTexture: slot(m.getBaseColorTexture(), m.getBaseColorTextureInfo()),
        normalTexture: m.getNormalTexture()
          ? { ...slot(m.getNormalTexture(), m.getNormalTextureInfo()), scale: m.getNormalScale() }
          : null,
        emissiveTexture: slot(m.getEmissiveTexture(), m.getEmissiveTextureInfo()),
        occlusionTexture: m.getOcclusionTexture()
          ? { ...slot(m.getOcclusionTexture(), m.getOcclusionTextureInfo()), strength: m.getOcclusionStrength() }
          : null,
        metallicRoughnessTexture: slot(m.getMetallicRoughnessTexture(), m.getMetallicRoughnessTextureInfo()),
      };
    });

    entry.textures = root.listTextures().map((t) => ({
      name: t.getName() || null,
      mimeType: t.getMimeType(),
      uri: t.getURI() || null,
      imageBytes: t.getImage() ? t.getImage().byteLength : 0,
    }));

    // Dependency accounting: only the document's own buffers/images can be
    // external in glTF, and glTF-Transform exposes each as a URI.
    const externalUris = [];
    for (const b of root.listBuffers()) if (b.getURI()) externalUris.push('buffer: ' + b.getURI());
    for (const t of root.listTextures()) if (t.getURI()) externalUris.push('texture: ' + t.getURI());
    entry.externalUris = externalUris;
    entry.selfContained = externalUris.length === 0;
    entry.dependencyCount = externalUris.length;

    // World bbox from this library's own transforms.
    const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    for (const node of scene.listChildren()) {
      node.traverse((n) => {
        const mesh = n.getMesh();
        if (!mesh) return;
        const wm = n.getWorldMatrix();
        for (const prim of mesh.listPrimitives()) {
          const pos = prim.getAttribute('POSITION');
          if (!pos) continue;
          const min = pos.getMin([]);
          const max = pos.getMax([]);
          for (let c = 0; c < 8; c++) {
            const p = [c & 1 ? max[0] : min[0], c & 2 ? max[1] : min[1], c & 4 ? max[2] : min[2]];
            const w = [
              wm[0] * p[0] + wm[4] * p[1] + wm[8] * p[2] + wm[12],
              wm[1] * p[0] + wm[5] * p[1] + wm[9] * p[2] + wm[13],
              wm[2] * p[0] + wm[6] * p[1] + wm[10] * p[2] + wm[14],
            ];
            for (let k = 0; k < 3; k++) {
              if (w[k] < box.min[k]) box.min[k] = w[k];
              if (w[k] > box.max[k]) box.max[k] = w[k];
            }
          }
        }
      });
    }
    const size = [box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]];
    entry.bboxAccessorAabb = { min: box.min, max: box.max, size };
    entry.bboxDiagonalAccessorAabb = Math.hypot(size[0], size[1], size[2]);
  }

  results.files.push(entry);
  console.log(
    `${label.padEnd(15)} parsed=${entry.parsed} tris=${entry.triangles ?? '-'} prims=${entry.primitives ?? '-'} ` +
      `verts=${entry.vertices ?? '-'} bboxDiag=${entry.bboxDiagonalAccessorAabb ? entry.bboxDiagonalAccessorAabb.toFixed(4) : '-'}` +
      (entry.parsed ? '' : ` :: ${entry.error_name}: ${entry.error_message}`)
  );
}

writeJson('gltf_transform.json', results);
console.log('\nwrote out/t72b/consumer_validation/gltf_transform.json');

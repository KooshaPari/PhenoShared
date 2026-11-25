// Shared helpers for the 2026-11-24 consumer validation.
//
// The third-party consumers (Khronos glTF-Validator, three.js GLTFLoader,
// glTF-Transform) are installed under tools/consumer/node_modules, which is
// gitignored. These scripts therefore resolve them by absolute path instead of
// relying on a node_modules directory next to this file.
//
// Setup (once):
//   cd tools\consumer && npm init -y && npm install gltf-validator three @gltf-transform/core
//
// Run:
//   node pipeline\consumer_validation\01_validator.mjs
//   node pipeline\consumer_validation\02_three_loader.mjs
//   node pipeline\consumer_validation\03_gltf_transform.mjs
//   node pipeline\consumer_validation\04_edge_cases.mjs

import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

export const ROOT = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
export const CONSUMER = process.env.CONSUMER_DIR
  ? path.resolve(process.env.CONSUMER_DIR)
  : path.join(ROOT, 'tools', 'consumer', 'node_modules');
export const OUTDIR = path.join(ROOT, 'out', 't72b', 'consumer_validation');

// The shipped set: every .glb under out/t72b that git tracks. The raw sources
// under assets/sketchfab and the pre-fix baseline copies are excluded, exactly
// as the task asks.
export const SHIPPED = [
  'out/t72b/lod_10000/lod_10000.glb',
  'out/t72b/lod_col_5000/lod_5000.glb',
  'out/t72b/lod_vox_10000/lod_10000.glb',
  'out/t72b/lod_vox_5000/lod_5000.glb',
  'out/t72b/lod_vox_2000/lod_2000.glb',
  'out/t72b/lod_vox_1000/lod_1000.glb',
  'out/t72b/lod_vox_500/lod_500.glb',
  'out/t72b/gltfpack/t72b_10k.glb',
];

export const HIGH_SOURCE = 'assets/sketchfab/t72b_tank_only.glb';

// Short display name per file, matching the level labels used in T72B_REPORT.md.
export const LABELS = {
  'out/t72b/lod_10000/lod_10000.glb': 'COL_10000',
  'out/t72b/lod_col_5000/lod_5000.glb': 'COL_5000',
  'out/t72b/lod_vox_10000/lod_10000.glb': 'VOX_10000',
  'out/t72b/lod_vox_5000/lod_5000.glb': 'VOX_5000',
  'out/t72b/lod_vox_2000/lod_2000.glb': 'VOX_2000',
  'out/t72b/lod_vox_1000/lod_1000.glb': 'VOX_1000',
  'out/t72b/lod_vox_500/lod_500.glb': 'VOX_500',
  'out/t72b/gltfpack/t72b_10k.glb': 'GLTFPACK_10000',
};

export function ensureOutdir() {
  fs.mkdirSync(OUTDIR, { recursive: true });
}

export function writeJson(name, value) {
  ensureOutdir();
  const p = path.join(OUTDIR, name);
  fs.writeFileSync(p, JSON.stringify(value, null, 2) + '\n');
  return p;
}

export function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(OUTDIR, name), 'utf8'));
}

function nm(spec) {
  return pathToFileURL(path.join(CONSUMER, spec)).href;
}

export async function loadThree() {
  return import(nm('three/build/three.module.js'));
}
export async function loadGLTFLoader() {
  return import(nm('three/examples/jsm/loaders/GLTFLoader.js'));
}
export async function loadMeshoptDecoder() {
  return import(nm('three/examples/jsm/libs/meshopt_decoder.module.js'));
}
export async function loadGltfTransform() {
  return import(nm('@gltf-transform/core/dist/index.js'));
}
export async function loadGltfTransformExtensions() {
  return import(nm('@gltf-transform/extensions/dist/index.js'));
}

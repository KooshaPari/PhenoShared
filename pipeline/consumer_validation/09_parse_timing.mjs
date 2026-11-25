// Is the 64 ms first-parse cost warm-up or real? Parse COL_10000 three times and
// compare with a 998-triangle file parsed three times.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadGLTFLoader } from './lib.mjs';

globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const { GLTFLoader } = await loadGLTFLoader();

for (const rel of ['out/t72b/lod_10000/lod_10000.glb', 'out/t72b/lod_vox_1000/lod_1000.glb']) {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  const times = [];
  for (let i = 0; i < 3; i++) {
    const t0 = process.hrtime.bigint();
    await new Promise((res, rej) => {
      const l = new GLTFLoader();
      l.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej);
    });
    times.push(Number((process.hrtime.bigint() - t0) / 1000000n));
  }
  console.log(rel, 'parse ms x3:', times.join(', '));
}

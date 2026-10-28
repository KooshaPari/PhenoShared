import { build } from 'esbuild';
import { mkdir,copyFile } from 'node:fs/promises';
await mkdir(new URL('../dist/',import.meta.url),{recursive:true});
await build({entryPoints:[new URL('../src/app.jsx',import.meta.url).pathname],bundle:true,outdir:new URL('../dist/',import.meta.url).pathname,format:'esm',platform:'browser',minify:true,define:{'process.env.NODE_ENV':'"production"'}});
await copyFile(new URL('../src/index.html',import.meta.url),new URL('../dist/index.html',import.meta.url));

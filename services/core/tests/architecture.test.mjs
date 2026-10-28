import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir,readFile } from 'node:fs/promises';
import { resolve,dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../src/',import.meta.url));
async function files(dir){const out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,e.name);if(e.isDirectory())out.push(...await files(p));else if(p.endsWith('.mjs'))out.push(p);}return out;}
test('architecture fitness: inward dependencies, no core SQL, no production test imports and no cycles',async()=>{
  const graph=new Map();
  for(const path of await files(root)){
    const source=await readFile(path,'utf8');
    const imports=[...source.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g)].map(m=>m[1]);
    if(path.includes('/domain/'))assert.equal(imports.length,0,'domain must be pure: '+path);
    if(path.endsWith('/application.mjs')){
      assert.ok(!/\b(?:SELECT|INSERT|UPDATE|DELETE)\s+(?:\*|INTO|FROM|basket_v1)/.test(source),'application must use repository port');
      assert.ok(imports.every(x=>!x.includes('adapters/') && !['pg','node:http','node:fs'].includes(x)), 'application cannot import infrastructure');
    }
    assert.ok(imports.every(x=>!x.includes('/tests/') && !x.includes('support.mjs') && !x.includes('pglite')),'production cannot import fixtures');
    graph.set(path,imports.filter(x=>x.startsWith('.')).map(x=>resolve(dirname(path),x)).filter(x=>x.startsWith(root)));
  }
  const visited=new Set(),active=new Set();
  function visit(path){assert.ok(!active.has(path),'dependency cycle at '+path);if(visited.has(path))return;active.add(path);for(const next of graph.get(path)||[])visit(next);active.delete(path);visited.add(path);}
  for(const path of graph.keys())visit(path);
});

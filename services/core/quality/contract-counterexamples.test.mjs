// Audit counterexamples only: passing here proves a conflict exists, not approval.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import Ajv from 'ajv';
const schema=async name=>JSON.parse(await readFile(new URL('../../../specification/contracts/v1/'+name+'.schema.json',import.meta.url),'utf8'));
const ajv=new Ajv({strict:false});
test('CD-001: a 2049-codepoint note is valid input and invalid unchanged response',async()=>{
 const [create,patch,watch]=await Promise.all(['WatchCreate','WatchPatch','Watch'].map(schema));
 for(const notes of ['x'.repeat(2049),'😀'.repeat(2049)]){
  assert.equal(ajv.compile(create.properties.notes)(notes),true);
  assert.equal(ajv.compile(patch.properties.notes)(notes),true);
  assert.equal(ajv.compile(watch.properties.notes)(notes),false);
 }
 for(const n of [2047,2048])assert.equal(ajv.compile(watch.properties.notes)('x'.repeat(n)),true);
});
test('CD-002: a 257-codepoint manual source title cannot round trip unchanged',async()=>{
 const [create,watch]=await Promise.all(['WatchCreate','Watch'].map(schema));
 for(const title of ['x'.repeat(257),'😀'.repeat(257)]){
  assert.equal(ajv.compile(create.properties.manual_title)(title),true);
  assert.equal(ajv.compile(watch.properties.title)(title),false);
 }
 for(const n of [255,256])assert.equal(ajv.compile(watch.properties.title)('x'.repeat(n)),true);
});
test('CR-003: follow request depends on a version absent from retailer read DTO',async()=>{
 const [follow,retailer]=await Promise.all(['FollowRequest','Retailer'].map(schema));
 assert.ok(follow.required.includes('expected_version'));
 assert.equal(follow.properties.expected_version.minimum,0);
 assert.equal(Object.hasOwn(retailer.properties,'follow_version'),false);
 assert.equal(Object.hasOwn(retailer.properties,'sale_delivery'),false);
 assert.equal(retailer.additionalProperties,false);
});

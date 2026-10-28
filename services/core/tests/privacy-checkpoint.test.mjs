import test from 'node:test';
import assert from 'node:assert/strict';
import {privacyLedgerCheckpoint,verifyPrivacyLedgerCheckpoint} from '../../worker/privacy-ledger.mjs';
import {applyAccountTombstones} from '../../worker/privacy.mjs';
const fence=(subject)=>({version:1,scope:'account',subject_ref:subject.repeat(64),operation_id:'00000000-0000-4000-8000-000000000001',effective_at:'2026-10-09T00:00:00Z',auth_tag:'a'.repeat(64)});
test('independent checkpoint detects missing, stale, changed and duplicate fence sets',()=>{
 const rows=[fence('1'),fence('2')],checkpoint=privacyLedgerCheckpoint(rows);
 assert.deepEqual(verifyPrivacyLedgerCheckpoint([...rows].reverse(),checkpoint),checkpoint);
 for(const candidate of [[],[rows[0]],[...rows,{...fence('3')}],[rows[0],{...rows[1],effective_at:'2026-10-08T00:00:00Z'}]])assert.throws(()=>verifyPrivacyLedgerCheckpoint(candidate,checkpoint),/checkpoint mismatch/);
 assert.throws(()=>privacyLedgerCheckpoint([rows[0],rows[0]]),/duplicate/);
 assert.throws(()=>verifyPrivacyLedgerCheckpoint(rows,{...checkpoint,fence_count:-1}),/checkpoint required/);
});
test('restore rejects missing or rolled-back completeness checkpoint before database access',async()=>{
 let touched=false;const restored={transaction:async()=>{touched=true;throw Error('unexpected database access');}};
 const checkpoint=privacyLedgerCheckpoint([fence('1')]);
 await assert.rejects(applyAccountTombstones(restored,{ledger:{list:async()=>[]},requireCheckpoint:true}),/checkpoint required/);
 await assert.rejects(applyAccountTombstones(restored,{ledger:{list:async()=>[]},checkpoint,requireCheckpoint:true}),/checkpoint mismatch/);
 await assert.rejects(applyAccountTombstones(restored,{ledger:{list:async()=>[fence('1'),fence('1')]}}),/Duplicate restore privacy fence/);
 assert.equal(touched,false);
});

#!/usr/bin/env node
'use strict';
/** Single-writer, file-backed replay lab. Synthetic commands only. Not PostgreSQL,
 * a production queue, a daemon, an authenticated API or a real email sender.
 * A process restart reuses the committed journal and command hashes.
 */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {initialState,command,validateState}=require('../.compiled/state.js');
function replay(commandFile,stateFile){
 const parent=path.dirname(stateFile);fs.mkdirSync(parent,{recursive:true});
 const lock=stateFile+'.lock';let fd;
 try{fd=fs.openSync(lock,'wx',0o600);}catch{throw new Error('Replay store is locked. Inspect any interrupted writer before removing its lock.');}
 try{
  const bytes=fs.readFileSync(commandFile);if(bytes.length>1000000)throw new Error('Command fixture exceeds 1 MB.');
  const input=JSON.parse(bytes);if(input.profile!=='synthetic-replay'||!Array.isArray(input.commands)||input.commands.length>1000)throw new Error('Explicit synthetic replay manifest required.');
  let doc=fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile)):{format:'basket-replay-store-v1',workspace:initialState(),receipts:{}};
  if(doc.format!=='basket-replay-store-v1')throw new Error('Unknown replay store format.');validateState(doc.workspace);
  const allowed=new Set(['observe','fail','time','reminders','digest','dispatch','scenario']);let applied=0,duplicates=0;
  for(const row of input.commands){
   if(typeof row.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(row.id)||!row.command||!allowed.has(row.command.type))throw new Error('Invalid or unsupported fixture command.');
   const hash=crypto.createHash('sha256').update(JSON.stringify(row.command)).digest('hex');const old=doc.receipts[row.id];
   if(old){if(old.hash!==hash)throw new Error('Idempotency conflict: same command ID, different payload.');duplicates++;continue;}
   const next=command(doc.workspace,row.command);validateState(next);
   doc={...doc,workspace:next,receipts:{...doc.receipts,[row.id]:{hash,revision:next.revision}}};
   const tmp=stateFile+'.tmp';const w=fs.openSync(tmp,'w',0o600);try{fs.writeFileSync(w,JSON.stringify(doc));fs.fsyncSync(w);}finally{fs.closeSync(w);}fs.renameSync(tmp,stateFile);
   // Directory sync is supported on POSIX; no portable Windows crash-durability claim.
   try{const d=fs.openSync(parent,'r');try{fs.fsyncSync(d);}finally{fs.closeSync(d);}}catch{}
   applied++;
  }
  return {profile:'synthetic-replay',applied,duplicates,committedCommands:Object.keys(doc.receipts).length,logicalPreviews:doc.workspace.alerts.length,emailSent:0,liveRequests:0,revision:doc.workspace.revision};
 }finally{if(fd!==undefined)fs.closeSync(fd);fs.unlinkSync(lock);}
}
if(require.main===module){try{const [cmd,store]=process.argv.slice(2);if(!cmd||!store)throw new Error('Usage: node worker/replay.cjs fixtures/replay.json /path/to/lab-state.json');console.log(JSON.stringify(replay(path.resolve(cmd),path.resolve(store)),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={replay};

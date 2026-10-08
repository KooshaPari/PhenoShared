// Fresh synthetic native PostgreSQL per reset. Credentials remain in memory;
// common fixture seeding is shared with the embedded lane, not reimplemented.
import pg from 'pg';
import {randomBytes,randomUUID} from 'node:crypto';
import {testEnvironment} from '../tests/support.mjs';
import {nativeDatabase,assertRuntimeRole} from '../src/database.mjs';
import {workerDatabase,assertWorkerRole} from '../../worker/database.mjs';
export function qaConnection(text) {
 const url=new URL(text||'http://unconfigured');
 if(!['postgres:','postgresql:'].includes(url.protocol)||url.hostname!=='127.0.0.1'||url.search||url.hash
 ||!/^shopping_home_qa_[a-z0-9_]+$/.test(url.pathname.slice(1)))throw Error('isolated_native_qa_configuration_required');
 return url;
}
export async function nativeAlphaEnvironment(fixture,previous,options={}) {
 if(fixture?.data_class!=='synthetic_test_only')throw Error('synthetic_fixture_required');
 const controlURL=qaConnection(process.env.CORE_QA_ADMIN_DATABASE_URL);
 const suffix=randomUUID().replaceAll('-','');
 const databaseName='shopping_home_qa_alpha_'+suffix;
 const apiLogin='basket_qa_runtime_alpha_'+suffix,workerLogin='basket_worker_qa_alpha_'+suffix,sinkLogin='basket_sink_qa_alpha_'+suffix;
 const roleNames=[apiLogin,workerLogin,sinkLogin];
 const control=new pg.Client({connectionString:controlURL.href,connectionTimeoutMillis:4000});
 await control.connect();
 let adminPool,adminClient,workerPool,api,env,createdDatabase=false,closed=false;
 const createdRoles=[];
 async function cleanup() {
  if(closed)return;closed=true;
  await env?.nativeResilience?.close();
  if(env)await new Promise(resolve=>env.server.close(resolve));
  if(api)await api.close();if(workerPool)await workerPool.end();if(adminClient)adminClient.release();if(adminPool)await adminPool.end();
  try {
   if(createdDatabase)await control.query('DROP DATABASE "'+databaseName+'"');
   for(const name of [...createdRoles].reverse())await control.query('DROP ROLE "'+name+'"');
  }finally{await control.end();}
 }
 try {
  const urls=[];
  for(const name of roleNames){
   const password=randomBytes(32).toString('base64url');
   // Both identifier and password are generated from bounded ASCII alphabets.
   await control.query(`CREATE ROLE "${name}" LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION INHERIT PASSWORD '${password}'`);
   createdRoles.push(name);const url=new URL(controlURL);url.username=name;url.password=password;url.pathname='/'+databaseName;urls.push(url.href);
  }
  await control.query('CREATE DATABASE "'+databaseName+'"');createdDatabase=true;
  const adminURL=new URL(controlURL);adminURL.pathname='/'+databaseName;
  adminPool=new pg.Pool({connectionString:adminURL.href,max:8,connectionTimeoutMillis:4000});
  adminClient=await adminPool.connect();
  const facade={waitReady:Promise.resolve(),query:(sql,args)=>adminClient.query(sql,args),
   async exec(sql){const result=await adminClient.query(sql);return Array.isArray(result)?result:[result];},
   async transaction(fn){const client=await adminPool.connect();try{await client.query('BEGIN');const value=await fn(client);await client.query('COMMIT');return value;}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}},
   close:()=>adminPool.end()};
  api=nativeDatabase(urls[0]);workerPool=new pg.Pool({connectionString:urls[1],max:8,connectionTimeoutMillis:4000});
  const workerAdapter=workerDatabase(workerPool);
  env=await testEnvironment(fixture,undefined,{...options,database:facade,apiAdapter:api,workerAdapter,workers:true,preserveExternalDatabase:true});
  await facade.query(`GRANT basket_api TO "${apiLogin}"; GRANT basket_worker TO "${workerLogin}"`);
  // Provider acceptance is recorded separately from app transactions. Restricted
  // sink login has no basket_v1 access, recipient or real email capability.
  await facade.query(`CREATE SCHEMA shopping_home_qa_sink;
   CREATE TABLE shopping_home_qa_sink.submission(id uuid PRIMARY KEY,delivery_key text NOT NULL,payload jsonb NOT NULL,state text NOT NULL,created_at timestamptz NOT NULL DEFAULT statement_timestamp());
   REVOKE ALL ON SCHEMA shopping_home_qa_sink FROM PUBLIC;
   GRANT USAGE ON SCHEMA shopping_home_qa_sink TO "${sinkLogin}";
   GRANT SELECT,INSERT ON shopping_home_qa_sink.submission TO "${sinkLogin}"`);
  // Corroborate a real native restricted connection for each runtime boundary.
  await api.transaction(assertRuntimeRole);await workerAdapter.transaction(assertWorkerRole);
  const clients=await Promise.all([workerPool.connect(),workerPool.connect()]);
  try{const pids=await Promise.all(clients.map(client=>client.query('SELECT pg_backend_pid() AS pid')));if(pids[0].rows[0].pid===pids[1].rows[0].pid)throw Error('distinct_native_connections_required');}
  finally{for(const client of clients)client.release();}
  env.native={databaseName,adminURL:adminURL.href,runtimeURL:urls[0],workerURL:urls[1],sinkURL:urls[2],roleNames};
  env.close=cleanup;
  return env;
 }catch(error){try{await cleanup();}catch(cleanupError){console.error(JSON.stringify({lane:'native-alpha-resilience',event:'cleanup_failed',type:cleanupError.name,code:/^[A-Z0-9]{5}$/.test(cleanupError.code||'')?cleanupError.code:null}));}throw error;}
}

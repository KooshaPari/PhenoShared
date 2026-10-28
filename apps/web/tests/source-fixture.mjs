// Candidate synthetic setup only. Ingestion and trusted binding use actual worker commands.
import {testEnvironment} from '../../../services/core/tests/support.mjs';
import {bindWatchContext,ingestObservation} from '../../../services/worker/source.mjs';
export async function sourceEnvironment(){
 const observed_at=new Date(Date.now()-1000).toISOString();
 const env=await testEnvironment({actors:['alice','bob','anonymous'],clock:observed_at,sources:[{id:'qualified-source',retailer:'Synthetic Source Retailer'}],watches:[{alias:'qualified-item',owner:'alice',variant:'qualified-M',tracking:'confirmed',currency:'USD',any_drop:true,price_minor:10000,stock:'in_stock',accepted_at:observed_at,version:1}],wallet:[]},undefined,{workers:true});
 try{const binding={watchId:env.id('qualified-item'),ownerId:env.id('alice'),local_variant_id:env.id('qualified-M'),context_fingerprint:'client-qualified-context',audience:'public',region:'US',currency:'USD'};
 await env.workerAdapter.transaction(async tx=>{await tx.query('SET LOCAL ROLE basket_source_worker');await tx.query("SELECT set_config('app.user_id',$1,true)",[binding.ownerId]);await bindWatchContext(tx,binding);});
 const input={watch_owner_id:binding.ownerId,local_variant_id:binding.local_variant_id,policy_id:env.id('qualified-source'),context_fingerprint:binding.context_fingerprint,audience:'public',region:'US',currency:'USD',price_minor:9000,stock:'in_stock',variant:'qualified-M',variant_specific:true,observed_at,method:'test_fixture',receipt_key:'client-qualified-public',evidence_ref:'synthetic-client-qualified-public'};
 const accepted=await ingestObservation(env.workerAdapter,input,{now:observed_at});
 if(accepted.decision!=='accepted')throw new Error('Synthetic source command was not accepted');
 // A different private shopping context must not overwrite the bound public price.
 const privateObservation=await ingestObservation(env.workerAdapter,{...input,audience:'private',owner_id:binding.ownerId,context_fingerprint:'client-private-context',price_minor:8000,receipt_key:'client-private-context',evidence_ref:'synthetic-private-context'},{now:observed_at});
 if(privateObservation.decision!=='accepted')throw new Error('Synthetic private source command was not accepted');
 return {...env,binding,observed_at};
 }catch(error){await env.close();throw error;}
}

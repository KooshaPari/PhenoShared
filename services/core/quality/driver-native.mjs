// Same application/protocol dispatch with real restricted PostgreSQL and processes.
import {createDispatcher,runDriver} from '../tests/driver.mjs';
import {nativeAlphaEnvironment,qaConnection} from './native-alpha-environment.mjs';
import {nativePrivacyAction} from './native-privacy.mjs';
import {nativeResilienceAction} from './native-resilience.mjs';
export function parseNativeArguments(args){
 if(!Array.isArray(args)||args.length!==1||typeof args[0]!=='string'||args[0].length>1024||!args[0].startsWith('--qa-control-url='))throw Error('explicit_qa_control_url_required');
 const url=qaConnection(args[0].slice('--qa-control-url='.length));
 if(url.password||!url.username||!url.port)throw Error('secretless_explicit_qa_control_required');
 return {adminURL:url.href};
}
export function createNativeDispatcher({adminURL}={}){qaConnection(adminURL);return createDispatcher({environmentFactory:nativeAlphaEnvironment,options:{captureResolution:true,adminURL},extraHelpers:[nativePrivacyAction,nativeResilienceAction],resetResult:{database_kind:'native PostgreSQL; fresh database and distinct restricted API/worker/sink logins'}});}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1])await runDriver(createNativeDispatcher(parseNativeArguments(process.argv.slice(2))));

// Same application/protocol dispatch with real restricted PostgreSQL and processes.
import {createDispatcher,runDriver} from '../tests/driver.mjs';
import {nativeAlphaEnvironment} from './native-alpha-environment.mjs';
import {nativeResilienceAction} from './native-resilience.mjs';
export function createNativeDispatcher(){return createDispatcher({environmentFactory:nativeAlphaEnvironment,extraHelpers:[nativeResilienceAction],resetResult:{database_kind:'native PostgreSQL; fresh database and distinct restricted API/worker/sink logins'}});}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1])await runDriver(createNativeDispatcher());

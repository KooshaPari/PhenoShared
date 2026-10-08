import test from 'node:test';
import assert from 'node:assert/strict';
import {qaConnection,nativeAlphaEnvironment} from './native-alpha-environment.mjs';
import {parseNativeArguments} from './driver-native.mjs';
import {createResilience} from './native-resilience.mjs';
test('native driver rejects cloud, non-QA, unix and malformed targets before connecting',()=>{
 for(const target of [undefined,'postgres://test@database.example/shopping_home_qa_test','postgres://test@127.0.0.1/production','postgres://test@localhost/shopping_home_qa_test','file:///shopping_home_qa_test','postgres://test@127.0.0.1/shopping_home_qa_test?host=database.example','postgres://test@127.0.0.1/shopping_home_qa_test?sslkey=/private/key','postgres://test@127.0.0.1/shopping_home_qa_%2fprod'])assert.throws(()=>qaConnection(target));
 assert.equal(qaConnection('postgres://synthetic@127.0.0.1:5432/shopping_home_qa_control').pathname,'/shopping_home_qa_control');
});
test('native factory cannot consume real data or embedded fault environment',async()=>{
 await assert.rejects(nativeAlphaEnvironment({data_class:'private'}),/synthetic_fixture_required/);
 assert.throws(()=>createResilience({}),/native_environment_required/);
});

test('native CLI requires one explicit bounded secretless loopback QA URL',()=>{
 const arg='--qa-control-url=postgres://postgres@127.0.0.1:55432/shopping_home_qa_ci';
 assert.equal(parseNativeArguments([arg]).adminURL,'postgres://postgres@127.0.0.1:55432/shopping_home_qa_ci');
 for(const args of [[],[arg,arg],[arg,'--unknown'],['--unknown=x'],['--qa-control-url=postgres://postgres@cloud.example:5432/shopping_home_qa_ci'],['--qa-control-url=postgres://postgres:secret@127.0.0.1:55432/shopping_home_qa_ci'],['--qa-control-url=postgres://postgres@127.0.0.1/shopping_home_qa_ci'],['--qa-control-url='+ 'x'.repeat(1024)]])assert.throws(()=>parseNativeArguments(args));
});

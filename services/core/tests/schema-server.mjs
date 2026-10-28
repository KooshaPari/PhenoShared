// Private subprocess harness. Its stdout is a pipe containing synthetic-only
// credentials, never a CI log or public endpoint. Caller must redact failures.
import { readFile } from 'node:fs/promises';
import { testEnvironment } from './support.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
const env=await testEnvironment(fixture);
await env.admin.query('INSERT INTO basket_v1.user_preferences(owner_id,settings,version) VALUES($1,$2,1)',[env.id('alice'),{timezone:'America/Los_Angeles',locale:'en-US',wishlist_sort:'recent',email_enabled:false,digest_local_hour:9,quiet_hours_start:null,quiet_hours_end:null}]);
process.stdout.write(JSON.stringify({origin:env.origin,token:env.tokens.get('alice'),watch:env.id('watch-a')})+'\n');
let closing=false;
async function close(){if(closing)return;closing=true;await env.close();process.exit(0);}
process.on('SIGTERM',close);process.on('SIGINT',close);

// Private subprocess harness. Its stdout is a pipe containing synthetic-only
// credentials, never a CI log or public endpoint. Caller must redact failures.
import { readFile } from 'node:fs/promises';
import { testEnvironment } from './support.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
const env=await testEnvironment(fixture);
process.stdout.write(JSON.stringify({origin:env.origin,token:env.tokens.get('alice'),watch:env.id('watch-a')})+'\n');
let closing=false;
async function close(){if(closing)return;closing=true;await env.close();process.exit(0);}
process.on('SIGTERM',close);process.on('SIGINT',close);

import { nativeDatabase } from './database.mjs';
import { encryptionAdapter } from './adapters/encryption.mjs';
import { createCoreServer } from './service.mjs';
if (!process.env.CORE_DATABASE_URL) throw new Error('CORE_DATABASE_URL is required; no public or in-memory fallback');
const db=nativeDatabase(process.env.CORE_DATABASE_URL);
const ports={};
if(process.env.CORE_ENCRYPTION_KEY){
  if(!/^[a-f0-9]{64}$/i.test(process.env.CORE_ENCRYPTION_KEY))throw new Error('CORE_ENCRYPTION_KEY must encode exactly 32 bytes');
  ports.encryption=encryptionAdapter(Buffer.from(process.env.CORE_ENCRYPTION_KEY,'hex'),process.env.CORE_ENCRYPTION_KEY_ID||'core-v1');
}
const server=createCoreServer(db,ports);
// Deliberately loopback-only until deployment/security qualification.
server.listen(Number(process.env.CORE_PORT||8081),'127.0.0.1',()=>console.log('Core candidate listening on loopback'));
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(async()=>{await db.close();process.exit(0)}));

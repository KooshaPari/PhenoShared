import { nativeDatabase } from './database.mjs';
import { createCoreServer } from './service.mjs';
if (!process.env.CORE_DATABASE_URL) throw new Error('CORE_DATABASE_URL is required; no public or in-memory fallback');
const db=nativeDatabase(process.env.CORE_DATABASE_URL);
const server=createCoreServer(db);
// Deliberately loopback-only until deployment/security qualification.
server.listen(Number(process.env.CORE_PORT||8081),'127.0.0.1',()=>console.log('Core candidate listening on loopback'));
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(async()=>{await db.close();process.exit(0)}));

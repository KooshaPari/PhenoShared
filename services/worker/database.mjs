// Private worker boundary. No runtime role creation or credentials are implicit.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

export async function bootstrapWorkers(admin) {
  const sql=(await Promise.all(['007_source_worker.sql','008_alert_worker.sql','009_wallet_worker.sql','012_alert_context_state.sql','016_source_leases.sql','018_source_privacy_fence.sql'].map(name=>
    readFile(new URL('../../db/migrations/'+name,import.meta.url),'utf8')))).join('\n');
  await admin.query('BEGIN');
  try {
    await admin.query(sql);
    await admin.query(`DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='basket_worker') THEN
      CREATE ROLE basket_worker NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF; END $$;
    GRANT basket_source_worker,basket_alert_worker,basket_wallet_worker,basket_sales_worker TO basket_worker;
    GRANT SELECT,INSERT,UPDATE ON basket_v1.watch_source_context TO basket_source_worker;
    CREATE TABLE basket_v1.worker_migration_receipt(version text PRIMARY KEY,sha256 text NOT NULL);
    REVOKE ALL ON basket_v1.worker_migration_receipt FROM PUBLIC`);
    await admin.query('INSERT INTO basket_v1.worker_migration_receipt VALUES($1,$2)',
      ['worker-access-0.4',createHash('sha256').update(sql).digest('hex')]);
    await admin.query('COMMIT');
  } catch(e) {await admin.query('ROLLBACK');throw e;}
}

export async function assertWorkerRole(tx) {
  const r=(await tx.query(`SELECT r.rolsuper,r.rolbypassrls,
    pg_has_role(current_user,'basket_worker','USAGE') AS worker_role,
    pg_has_role(current_user,'basket_api','MEMBER') AS api_role,
    has_schema_privilege(current_user,'basket_v1','CREATE') AS schema_create,
    has_table_privilege(current_user,'basket_v1.app_session','SELECT') OR
    has_table_privilege(current_user,'basket_v1.wallet_secret','SELECT') AS sensitive_read,
    EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='basket_v1' AND c.relowner=r.oid) AS table_owner
    FROM pg_roles r WHERE r.rolname=current_user`)).rows[0];
  if(!r || r.rolsuper || r.rolbypassrls || !r.worker_role || r.api_role || r.schema_create || r.sensitive_read || r.table_owner)
    throw new Error('Unsafe worker database role');
}

export function workerDatabase(pool) {
  return {async transaction(fn) {
    const c=await pool.connect();let broken=false;
    try {
      await c.query('BEGIN');await assertWorkerRole(c);
      await c.query("SET LOCAL statement_timeout='5s'");
      await c.query("SET LOCAL lock_timeout='3s'");
      const result=await fn(c);await c.query('COMMIT');return result;
    } catch(e){try{await c.query('ROLLBACK');}catch{broken=true;}throw e;}
    finally{c.release(broken);}
  },close:()=>pool.end()};
}

import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

export async function bootstrap(db) {
  const original = await readFile(new URL('../../../specification/db/v1/001_foundation.reference.sql', import.meta.url), 'utf8');
  let addon = (await Promise.all(['002_core_access.sql','003_wallet_capture_access.sql','004_deletion_requests.sql','005_preferences_access.sql','006_retailer_catalogue.sql','010_wallet_vault.sql','011_watch_source_projection.sql','013_account_privacy.sql','014_sales_follow.sql','015_outbound_attribution.sql','017_alert_read.sql','018_wallet_secret_write.sql'].map(name=>readFile(new URL('../../../db/migrations/'+name,import.meta.url),'utf8')))).join('\n');
  const addonHash=createHash('sha256').update(addon).digest('hex');
  if ((await db.query("SELECT to_regnamespace('basket_v1') AS existing")).rows[0].existing)
    throw new Error('Bootstrap requires a fresh database; existing schema was preserved.');
  const existingRole=(await db.query(`SELECT rolsuper,rolbypassrls,rolcreatedb,rolcreaterole,rolcanlogin,rolinherit,rolreplication,
    EXISTS(SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid) AS memberships
    FROM pg_roles WHERE rolname='basket_api'`)).rows[0];
  if(existingRole){
    if(Object.values(existingRole).some(Boolean))throw new Error('Existing API role has unsafe attributes');
    addon=addon.replace('CREATE ROLE basket_api NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;', '-- Existing cluster API role validated; privileges remain database scoped.');
  }
  // Original protected reference is consumed unchanged, with its outer transaction
  // moved around both files so a failed access migration leaves neither half installed.
  if (!original.includes('\nBEGIN;\n') || !original.endsWith('COMMIT;\n')) throw new Error('Unexpected reference transaction format');
  const body = original.replace('\nBEGIN;\n', '\n').slice(0, -'COMMIT;\n'.length);
  await db.query('BEGIN');
  try {
    await db.query(body + '\n' + addon);
    await db.query(`CREATE TABLE basket_v1.core_migration_receipt
      (version text PRIMARY KEY, reference_sha256 text NOT NULL, access_sha256 text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
    await db.query('INSERT INTO basket_v1.core_migration_receipt(version,reference_sha256,access_sha256) VALUES ($1,$2,$3)',
      ['core-access-0.8', createHash('sha256').update(original).digest('hex'), addonHash]);
    await db.query('COMMIT');
  } catch (e) { await db.query('ROLLBACK'); throw e; }
}

export async function assertRuntimeRole(db) {
  const role=(await db.query(`SELECT r.rolsuper,r.rolbypassrls,
    pg_has_role(current_user,'basket_api','USAGE') AS api_role,
    has_schema_privilege(current_user,'basket_v1','CREATE') AS schema_create,
    has_table_privilege(current_user,'basket_v1.app_session','SELECT') OR
    has_table_privilege(current_user,'basket_v1.wallet_secret','SELECT') OR
    has_table_privilege(current_user,'basket_v1.operator_grant','SELECT') AS sensitive_read,
    EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='basket_v1' AND c.relowner=r.oid) AS table_owner
    FROM pg_roles r WHERE r.rolname=current_user`)).rows[0];
  if (!role || role.rolsuper || role.rolbypassrls || !role.api_role || role.schema_create || role.sensitive_read || role.table_owner)
    throw new Error('Unsafe runtime database role');
}

export function nativeDatabase(connectionString) {
  const pool = new pg.Pool({connectionString, max: 8, connectionTimeoutMillis: 5000});
  return {
    async transaction(fn) {
      const c = await pool.connect();
      let broken = false;
      try {
        await c.query('BEGIN');
        await assertRuntimeRole(c);
        await c.query("SET LOCAL statement_timeout='5s'");
        await c.query("SET LOCAL lock_timeout='3s'");
        const out = await fn(c);
        await c.query('COMMIT');
        return out;
      } catch (e) { try { await c.query('ROLLBACK'); } catch { broken=true; } throw e; }
      finally { c.release(broken); }
    },
    close: () => pool.end()
  };
}


// Outbound persistence port. Must be constructed with the authenticated,
// tenant-bound transaction; it never owns a pool or opens another connection.
const watchSelect = `SELECT w.*,c.manual_title,c.selected_variant FROM basket_v1.watch w
 JOIN basket_v1.capture c ON c.id=w.capture_id AND c.owner_id=w.owner_id`;
export function postgresRepository(db) {
  return {
    async watch(id) { return (await db.query(watchSelect+" WHERE w.id=$1 AND w.lifecycle<>'deleted'",[id])).rows[0]; },
    async list(cursor,limit) { return (await db.query(watchSelect+" WHERE w.lifecycle<>'deleted' AND ($1::uuid IS NULL OR w.id>$1::uuid) ORDER BY w.id LIMIT $2",[cursor,limit])).rows; },
    async capture(id) { return (await db.query('SELECT * FROM basket_v1.capture WHERE id=$1',[id])).rows[0]; },
    async revoke(hash,owner) { await db.query('SELECT basket_v1.revoke_session($1,$2)',[hash,owner]); },
    async lockReceipt(owner,operation,key) { await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[owner+':'+operation+':'+key]); },
    async priorReceipt(owner,operation,key) { return (await db.query('SELECT * FROM basket_v1.command_receipt WHERE owner_id=$1 AND operation=$2 AND idempotency_key=$3',[owner,operation,key])).rows[0]; },
    async saveReceipt(owner,operation,key,hash,result) { await db.query('INSERT INTO basket_v1.command_receipt(owner_id,operation,idempotency_key,request_hash,status,response) VALUES($1,$2,$3,$4,$5,$6)',[owner,operation,key,hash,result.status,result.body]); },
    async createWatch({id,owner,body,title}) {
      return (await db.query(`INSERT INTO basket_v1.watch
        (id,owner_id,capture_id,local_variant_id,rule,rule_version,lifecycle,tracking,currency,notes,version,created_at,display_title)
        VALUES($1,$2,$3,$4,$5,1,'active',$6,$7,$8,1,statement_timestamp(),$9)
        ON CONFLICT DO NOTHING RETURNING id`,[id,owner,body.capture_id,body.local_variant_id,body.rule,
        body.local_variant_id?'confirmed':'manual_only',body.rule.currency,body.notes??null,title])).rows.length>0;
    },
    async updateWatch({id,body,row,ruleChanged}) {
      return (await db.query(`UPDATE basket_v1.watch SET notes=$1,rule=$2,lifecycle=$3,
        rule_version=rule_version+$4,version=version+1 WHERE id=$5 AND version=$6 RETURNING id`,
        [body.notes??row.notes,body.rule??row.rule,body.lifecycle??row.lifecycle,ruleChanged?1:0,id,body.expected_version])).rows.length>0;
    },
    async audit({id,owner,action,resource}) { await db.query(`INSERT INTO basket_v1.audit_event
      (id,actor_id,subject_owner_id,action,resource_ref,redacted_metadata,occurred_at)
      VALUES($1,$2,$2,$3,$4,'{}',statement_timestamp())`,[id,owner,action,resource]); }
  };
}

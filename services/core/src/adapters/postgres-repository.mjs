// Outbound persistence port. Must be constructed with the authenticated,
// tenant-bound transaction; it never owns a pool or opens another connection.
const watchSelect = `SELECT w.*,c.manual_title,c.selected_variant,s.* FROM basket_v1.watch w
 JOIN basket_v1.capture c ON c.id=w.capture_id AND c.owner_id=w.owner_id
 LEFT JOIN LATERAL basket_v1.read_owned_watch_source(w.id) s ON true`;
export function postgresRepository(db) {
  return {
    async requestAccountDeletion({owner,version,key,hash,subject,operation}){return (await db.query('SELECT * FROM basket_v1.request_account_deletion($1,$2,$3,$4,$5,$6)',[owner,version,key,hash,subject,operation])).rows[0];},
    async listAlerts(cursor,limit){return (await db.query(`SELECT e.*,o.state AS delivery_state,o.redacted_payload FROM basket_v1.alert_episode e JOIN LATERAL (SELECT state,redacted_payload FROM basket_v1.notification_outbox n WHERE n.episode_id=e.id AND n.owner_id=e.owner_id ORDER BY CASE n.state WHEN 'unknown' THEN 0 WHEN 'pending' THEN 1 WHEN 'failed' THEN 2 WHEN 'accepted' THEN 3 WHEN 'delivered' THEN 4 ELSE 5 END,n.id LIMIT 1) o ON true WHERE ($1::uuid IS NULL OR e.id>$1) ORDER BY e.id LIMIT $2`,[cursor,limit])).rows;},
    async listRetailers(owner,cursor,limit) {
      return (await db.query(`SELECT r.id,r.name,r.cohorts,r.price_stock_status,r.sale_status,
        f.following,f.membership_declared,f.card_type_declared FROM basket_v1.retailer r
        LEFT JOIN basket_v1.retailer_follow f ON f.retailer_id=r.id AND f.owner_id=$1
        WHERE ($2::uuid IS NULL OR r.id>$2::uuid) ORDER BY r.id LIMIT $3`,[owner,cursor,limit])).rows;
    },
    async preferences(owner) { return (await db.query('SELECT * FROM basket_v1.user_preferences WHERE owner_id=$1',[owner])).rows[0]; },
    async updatePreferences(owner,settings,expectedVersion) {
      return (await db.query(`UPDATE basket_v1.user_preferences SET settings=$1,version=version+1
        WHERE owner_id=$2 AND version=$3 RETURNING *`,[settings,owner,expectedVersion])).rows[0];
    },
    async operation(id) { return (await db.query('SELECT * FROM basket_v1.operation WHERE id=$1',[id])).rows[0]; },
    async requestDeletion({owner,kind,id,version,operation,key,hash,subject,privacy,tombstone,job}) {
      return (await db.query('SELECT * FROM basket_v1.request_resource_deletion($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
        [owner,kind,id,version,operation,key,hash,subject,privacy,tombstone,job])).rows[0];
    },
    async listWallet(cursor,limit) { return (await db.query("SELECT * FROM basket_v1.wallet_item WHERE deletion_requested_at IS NULL AND ($1::uuid IS NULL OR id>$1::uuid) ORDER BY id LIMIT $2",[cursor,limit])).rows; },
    async wallet(id) { return (await db.query('SELECT * FROM basket_v1.wallet_item WHERE id=$1 AND deletion_requested_at IS NULL',[id])).rows[0]; },
    async walletSecret(id,owner,version) { return (await db.query('SELECT basket_v1.read_owned_wallet_secret($1,$2,$3) AS ciphertext',[id,owner,version])).rows[0].ciphertext; },
    async writeWalletSecret(id,owner,version,ciphertext,keyId) {
      return (await db.query('SELECT basket_v1.write_owned_wallet_secret($1,$2,$3,$4,$5) AS written',[id,owner,version,ciphertext,keyId])).rows[0].written;
    },
    async retailerExists(id) { return (await db.query('SELECT id FROM basket_v1.retailer WHERE id=$1',[id])).rows.length>0; },
    async createWallet({id,owner,body,hasCode=false}) {
      return (await db.query(`INSERT INTO basket_v1.wallet_item
        (id,owner_id,retailer_id,kind,primary_value,amount_minor,currency,percent_bps,has_code,expiry_precision,expiry_instant,
         expiry_date,expiry_timezone,timezone_assumed,terms,status,source,value_origin,reminder_days,muted,version,reminder_schedule_revision,created_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$19,$9,$10,$11,$12,$13,$14,$15,'user_entered',$16,$17,$18,1,1,statement_timestamp()) RETURNING *`,
        [id,owner,body.retailer_id,body.kind,body.primary_value,body.amount?.amount_minor??null,body.amount?.currency??null,
         body.percent_bps,body.expiry.precision,body.expiry.instant,body.expiry.date,body.expiry.timezone,body.expiry.timezone_assumed,
         body.terms,body.status,body.value_origin,JSON.stringify(body.reminder_days),body.muted,hasCode])).rows[0];
    },
    async updateWallet({id,body,expectedVersion,scheduleChanged}) {
      return (await db.query(`UPDATE basket_v1.wallet_item SET retailer_id=$1,kind=$2,primary_value=$3,amount_minor=$4,currency=$5,
        percent_bps=$6,expiry_precision=$7,expiry_instant=$8,expiry_date=$9,expiry_timezone=$10,timezone_assumed=$11,
        terms=$12,status=$13,value_origin=$14,reminder_days=$15,muted=$16,version=version+1,
        has_code=$20,reminder_schedule_revision=reminder_schedule_revision+$17 WHERE id=$18 AND version=$19 AND deletion_requested_at IS NULL RETURNING *`,
        [body.retailer_id,body.kind,body.primary_value,body.amount?.amount_minor??null,body.amount?.currency??null,body.percent_bps,
         body.expiry.precision,body.expiry.instant,body.expiry.date,body.expiry.timezone,body.expiry.timezone_assumed,body.terms,
         body.status,body.value_origin,JSON.stringify(body.reminder_days),body.muted,scheduleChanged?1:0,id,expectedVersion,body.has_code])).rows[0];
    },
    async walletRevision({id,owner,snapshot}) { await db.query(`INSERT INTO basket_v1.wallet_revision
      (id,wallet_item_id,owner_id,version,redacted_snapshot,changed_at) VALUES($1,$2,$3,$4,$5,statement_timestamp())`,
      [id,snapshot.id,owner,snapshot.version,snapshot]); },
    async createCapture({id,owner,body,ciphertext,resolution}) {
      return (await db.query(`INSERT INTO basket_v1.capture
        (id,owner_id,original_url_ciphertext,source_type,status,selected_variant,manual_title,version,created_at,capture_channel,sanitized_hops,failure_code,resolved_canonical_url)
        VALUES($1,$2,$3,$4,'manual_only',$5,$6,1,statement_timestamp(),$7,$8,$9,$10) RETURNING *`,
        [id,owner,ciphertext,body.source_type,body.selection,body.manual_title??null,body.channel,JSON.stringify(resolution.sanitized_hops),resolution.failure_code,resolution.canonical_url])).rows[0];
    },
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


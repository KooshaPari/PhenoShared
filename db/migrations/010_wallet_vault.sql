-- Candidate narrow vault read boundary. No direct secret-table privilege.
-- Real codes remain gated on independent key/storage/retention review.
CREATE FUNCTION basket_v1.read_owned_wallet_secret(p_id uuid, p_owner uuid, p_version bigint)
RETURNS bytea LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,basket_v1 AS $$
DECLARE result bytea;
BEGIN
 IF p_owner IS DISTINCT FROM nullif(current_setting('app.user_id',true),'')::uuid THEN
  RETURN NULL;
 END IF;
 SELECT s.ciphertext INTO result FROM basket_v1.wallet_secret s
 JOIN basket_v1.wallet_item w ON w.id=s.wallet_item_id AND w.owner_id=s.owner_id
 WHERE w.id=p_id AND w.owner_id=p_owner AND w.version=p_version
 AND w.deletion_requested_at IS NULL AND w.has_code
 FOR SHARE OF w,s;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION basket_v1.read_owned_wallet_secret(uuid,uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION basket_v1.read_owned_wallet_secret(uuid,uuid,bigint) TO basket_api;

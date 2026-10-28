-- Candidate encrypted Wallet write boundary. No direct vault table grants.
-- Key/storage qualification remains an independent gate; no production activation.
CREATE FUNCTION basket_v1.write_owned_wallet_secret(p_id uuid,p_owner uuid,p_version bigint,p_ciphertext bytea,p_key_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,basket_v1 AS $$
DECLARE item basket_v1.wallet_item;
BEGIN
 IF p_owner IS DISTINCT FROM nullif(current_setting('app.user_id',true),'')::uuid OR p_owner IS NULL THEN RETURN false; END IF;
 SELECT * INTO item FROM basket_v1.wallet_item
 WHERE id=p_id AND owner_id=p_owner AND version=p_version AND deletion_requested_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF item.has_code IS DISTINCT FROM (p_ciphertext IS NOT NULL) THEN
  RAISE EXCEPTION 'Wallet code metadata mismatch';
 END IF;
 IF p_ciphertext IS NULL THEN
  IF p_key_id IS NOT NULL THEN RAISE EXCEPTION 'Invalid Wallet key metadata'; END IF;
  DELETE FROM basket_v1.wallet_secret WHERE wallet_item_id=p_id AND owner_id=p_owner;
 ELSE
  IF octet_length(p_ciphertext) NOT BETWEEN 1 AND 8192 OR p_key_id IS NULL OR p_key_id !~ '^[A-Za-z0-9_-]{1,64}$' THEN
   RAISE EXCEPTION 'Invalid encrypted Wallet envelope';
  END IF;
  INSERT INTO basket_v1.wallet_secret(wallet_item_id,owner_id,ciphertext,kms_key_version,masked_suffix,version)
  VALUES(p_id,p_owner,p_ciphertext,p_key_id,NULL,p_version)
  ON CONFLICT(wallet_item_id) DO UPDATE SET ciphertext=EXCLUDED.ciphertext,kms_key_version=EXCLUDED.kms_key_version,
   masked_suffix=NULL,version=EXCLUDED.version WHERE wallet_secret.owner_id=p_owner;
  IF NOT FOUND THEN RETURN false; END IF;
 END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION basket_v1.write_owned_wallet_secret(uuid,uuid,bigint,bytea,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION basket_v1.write_owned_wallet_secret(uuid,uuid,bigint,bytea,text) TO basket_api;

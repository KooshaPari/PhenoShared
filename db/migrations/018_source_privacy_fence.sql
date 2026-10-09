-- Serialize private source writes with account deletion without account grants.
CREATE FUNCTION basket_v1.source_lock_active_owner(p_owner uuid) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$
DECLARE owner_state text;
BEGIN
 SELECT state INTO owner_state FROM basket_v1.account WHERE id=p_owner FOR SHARE;
 RETURN COALESCE(owner_state='active',false);
END $$;
REVOKE ALL ON FUNCTION basket_v1.source_lock_active_owner(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION basket_v1.source_lock_active_owner(uuid) TO basket_source_worker;

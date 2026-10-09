-- Candidate durable source acquisition. No merchant transport or shopper grants.
ALTER TABLE basket_v1.check_window ADD COLUMN lease_token uuid;
ALTER TABLE basket_v1.check_window ADD COLUMN lease_owner text;
ALTER TABLE basket_v1.check_window ADD COLUMN lease_expires_at timestamptz;
ALTER TABLE basket_v1.check_window ADD COLUMN retry_at timestamptz;
ALTER TABLE basket_v1.check_window ADD COLUMN retry_safe boolean NOT NULL DEFAULT false;
ALTER TABLE basket_v1.check_window ADD COLUMN max_attempts integer NOT NULL DEFAULT 3 CHECK(max_attempts BETWEEN 1 AND 3);
ALTER TABLE basket_v1.check_window ADD COLUMN blocked_reason text;
ALTER TABLE basket_v1.check_attempt ADD COLUMN lease_token uuid UNIQUE;
ALTER TABLE basket_v1.check_attempt ADD COLUMN phase text NOT NULL DEFAULT 'legacy' CHECK(phase IN ('legacy','reserved','started','completed','cancelled','unknown'));
ALTER TABLE basket_v1.check_attempt ADD COLUMN dispatched_at timestamptz;
ALTER TABLE basket_v1.check_attempt ADD COLUMN budget_version bigint;
ALTER TABLE basket_v1.check_attempt ADD COLUMN budget_refunded boolean NOT NULL DEFAULT false;
CREATE INDEX source_lease_expiry ON basket_v1.check_window(lease_expires_at) WHERE status='leased';
CREATE FUNCTION basket_v1.source_owner_active(p_owner uuid) RETURNS boolean
 LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$
 SELECT EXISTS(SELECT 1 FROM basket_v1.account WHERE id=p_owner AND state='active');
$$;
REVOKE ALL ON FUNCTION basket_v1.source_owner_active(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION basket_v1.source_owner_active(uuid) TO basket_source_worker;

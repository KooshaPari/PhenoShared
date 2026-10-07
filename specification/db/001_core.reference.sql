-- SH-SPEC-001 Rev 1.0 — PostgreSQL core reference schema.
-- NOT EXECUTED in this package. Requires migration, access-policy, retention and
-- concurrency integration tests against the chosen PostgreSQL release.
-- IDs are application-issued opaque text, not trusted authorization tokens.
-- JSONB stores category/contract-specific data; it is not an authorization bypass.
BEGIN;
CREATE TABLE principal (
  id text PRIMARY KEY, kind text NOT NULL CHECK (kind IN ('user','operator','service')),
  created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
CREATE TABLE workspace (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id),
  name text NOT NULL, version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE workspace_member (
  workspace_id text REFERENCES workspace(id), principal_id text REFERENCES principal(id),
  role text NOT NULL CHECK (role IN ('owner','editor','viewer')),
  revoked_at timestamptz, PRIMARY KEY (workspace_id,principal_id)
);
CREATE TABLE consent (
  id text PRIMARY KEY, principal_id text NOT NULL REFERENCES principal(id),
  client_id text NOT NULL, purpose text NOT NULL, scopes text[] NOT NULL,
  granted_at timestamptz NOT NULL, expires_at timestamptz, revoked_at timestamptz,
  credential_ref text -- vault reference only; never raw token/password
);
CREATE TABLE merchant (
  id text PRIMARY KEY, display_name text NOT NULL, legal_name text,
  operating_regions text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE storefront (
  id text PRIMARY KEY, merchant_id text NOT NULL REFERENCES merchant(id),
  origin text NOT NULL, market text NOT NULL, is_marketplace boolean NOT NULL DEFAULT false,
  UNIQUE(origin,market)
);
CREATE TABLE seller (
  id text PRIMARY KEY, merchant_id text REFERENCES merchant(id),
  marketplace_storefront_id text REFERENCES storefront(id), external_seller_id text,
  display_name text NOT NULL,
  UNIQUE(marketplace_storefront_id,external_seller_id)
);
CREATE TABLE source_definition (
  id text PRIMARY KEY, storefront_id text REFERENCES storefront(id),
  kind text NOT NULL CHECK (kind IN ('feed','api','page','session','submission')),
  endpoint_reference text NOT NULL, state text NOT NULL,
  owner_principal_id text REFERENCES principal(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE source_policy (
  policy_id text NOT NULL, version bigint NOT NULL CHECK(version>0),
  source_id text NOT NULL REFERENCES source_definition(id),
  status text NOT NULL CHECK (status IN ('active','expired','withdrawn','unresolved')),
  audience text NOT NULL CHECK (audience IN ('public','user','workspace')),
  allowed_methods text[] NOT NULL, allowed_uses text[] NOT NULL,
  field_allowlist text[] NOT NULL, retention_days integer NOT NULL CHECK(retention_days>=0),
  starts_at timestamptz NOT NULL, valid_until timestamptz NOT NULL,
  approval_reference text NOT NULL, rules jsonb NOT NULL DEFAULT '{}',
  PRIMARY KEY(policy_id,version), CHECK(valid_until>starts_at)
);
CREATE TABLE adapter_release (
  id text PRIMARY KEY, adapter_name text NOT NULL, version text NOT NULL,
  artifact_hash text NOT NULL, state text NOT NULL CHECK(state IN ('draft','canary','qualified','withdrawn')),
  reviewer_id text REFERENCES principal(id), evidence_refs text[] NOT NULL DEFAULT '{}',
  UNIQUE(adapter_name,version)
);
CREATE TABLE source_capability (
  id text PRIMARY KEY, source_id text NOT NULL REFERENCES source_definition(id),
  operation text NOT NULL, category text NOT NULL, market text NOT NULL,
  maturity text NOT NULL CHECK(maturity IN ('specified','implemented','qualified')),
  availability text NOT NULL CHECK(availability IN ('unassessed','supported','degraded','user_assisted','blocked','prohibited','retired')),
  adapter_release_id text REFERENCES adapter_release(id), last_qualified_at timestamptz,
  evidence_refs text[] NOT NULL DEFAULT '{}', UNIQUE(source_id,operation,category,market)
);
CREATE TABLE brand (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE product_line (
  id text PRIMARY KEY, brand_id text REFERENCES brand(id), name text NOT NULL,
  parent_line_id text REFERENCES product_line(id), CHECK(parent_line_id IS DISTINCT FROM id)
);
CREATE TABLE product_model (
  id text PRIMARY KEY, brand_id text REFERENCES brand(id), line_id text REFERENCES product_line(id),
  name text NOT NULL, category text NOT NULL, generation text, identifiers jsonb NOT NULL DEFAULT '{}',
  attributes jsonb NOT NULL DEFAULT '{}', version bigint NOT NULL DEFAULT 1 CHECK(version>0)
);
CREATE TABLE product_variant (
  id text PRIMARY KEY, model_id text NOT NULL REFERENCES product_model(id),
  kind text NOT NULL CHECK(kind IN ('variant','bundle','digital_configuration','service_configuration')),
  identity_attributes jsonb NOT NULL, identifiers jsonb NOT NULL DEFAULT '{}',
  identity_fingerprint text NOT NULL, version bigint NOT NULL DEFAULT 1 CHECK(version>0),
  state text NOT NULL DEFAULT 'active', UNIQUE(model_id,identity_fingerprint)
);
CREATE TABLE product_instance (
  id text PRIMARY KEY, variant_id text REFERENCES product_variant(id),
  description text NOT NULL, condition_grade text, instance_attributes jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE bundle_component (
  bundle_variant_id text REFERENCES product_variant(id), component_variant_id text REFERENCES product_variant(id),
  quantity integer NOT NULL CHECK(quantity>0), PRIMARY KEY(bundle_variant_id,component_variant_id),
  CHECK(bundle_variant_id<>component_variant_id)
  -- Multi-hop cycle checks require transactional service logic.
);
CREATE TABLE product_relation (
  id text PRIMARY KEY, from_variant_id text NOT NULL REFERENCES product_variant(id),
  to_variant_id text NOT NULL REFERENCES product_variant(id),
  relation text NOT NULL CHECK(relation IN ('compatible_with','substitute','successor','accessory','contains')),
  evidence_refs text[] NOT NULL, rule_version text NOT NULL,
  CHECK(from_variant_id<>to_variant_id), UNIQUE(from_variant_id,to_variant_id,relation)
);
CREATE TABLE listing (
  id text PRIMARY KEY, source_id text NOT NULL REFERENCES source_definition(id),
  external_listing_id text, original_url text NOT NULL, normalized_url text NOT NULL,
  variant_url_context jsonb NOT NULL DEFAULT '{}',
  UNIQUE(source_id,normalized_url)
);
CREATE TABLE resolution_decision (
  id text PRIMARY KEY, listing_id text NOT NULL REFERENCES listing(id),
  candidate_variant_id text REFERENCES product_variant(id),
  relation text NOT NULL CHECK(relation IN ('same_variant','same_model','different','substitute','unresolved','rejected')),
  hard_conflicts text[] NOT NULL DEFAULT '{}', evidence_refs text[] NOT NULL,
  rule_version text NOT NULL, reviewer_id text REFERENCES principal(id),
  supersedes_id text REFERENCES resolution_decision(id), decided_at timestamptz NOT NULL,
  CHECK(relation <> 'same_variant' OR cardinality(hard_conflicts)=0)
);
CREATE TABLE identity_assignment (
  id text PRIMARY KEY, listing_id text NOT NULL REFERENCES listing(id),
  variant_id text NOT NULL REFERENCES product_variant(id),
  decision_id text NOT NULL REFERENCES resolution_decision(id),
  version bigint NOT NULL CHECK(version>0), valid_from timestamptz NOT NULL,
  valid_to timestamptz, UNIQUE(listing_id,version),
  CHECK(valid_to IS NULL OR valid_to>valid_from)
);
CREATE UNIQUE INDEX identity_assignment_current ON identity_assignment(listing_id) WHERE valid_to IS NULL;
CREATE TABLE offer (
  id text PRIMARY KEY, listing_id text NOT NULL REFERENCES listing(id),
  seller_id text NOT NULL REFERENCES seller(id), instance_id text REFERENCES product_instance(id),
  assignment_id text REFERENCES identity_assignment(id), condition text NOT NULL,
  region text NOT NULL, quantity_basis integer NOT NULL CHECK(quantity_basis>0),
  currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'), context_hash text NOT NULL,
  context jsonb NOT NULL, version bigint NOT NULL DEFAULT 1 CHECK(version>0),
  UNIQUE(listing_id,seller_id,context_hash)
);
CREATE TABLE artifact (
  id text PRIMARY KEY, content_hash text NOT NULL, object_ref text NOT NULL,
  source_id text REFERENCES source_definition(id), owner_id text REFERENCES principal(id),
  workspace_id text REFERENCES workspace(id), audience text NOT NULL,
  policy_id text, policy_version bigint, created_at timestamptz NOT NULL,
  delete_after timestamptz, purged_at timestamptz,
  FOREIGN KEY(policy_id,policy_version) REFERENCES source_policy(policy_id,version),
  CHECK(audience IN ('public','user','workspace')),
  CHECK((audience='public') OR (audience='user' AND owner_id IS NOT NULL) OR (audience='workspace' AND workspace_id IS NOT NULL))
);
CREATE TABLE observation (
  id text PRIMARY KEY, offer_id text NOT NULL REFERENCES offer(id),
  source_id text NOT NULL REFERENCES source_definition(id), source_event_key text NOT NULL,
  policy_id text NOT NULL, policy_version bigint NOT NULL,
  adapter_release_id text NOT NULL REFERENCES adapter_release(id),
  observed_at timestamptz NOT NULL, received_at timestamptz NOT NULL,
  currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'), unit_price_minor bigint CHECK(unit_price_minor>=0),
  availability text NOT NULL CHECK(availability IN ('in_stock','out_of_stock','preorder','backorder','unknown')),
  audience text NOT NULL CHECK(audience IN ('public','user','workspace')),
  owner_id text REFERENCES principal(id), workspace_id text REFERENCES workspace(id),
  fields jsonb NOT NULL DEFAULT '{}', conflicts jsonb NOT NULL DEFAULT '[]',
  FOREIGN KEY(policy_id,policy_version) REFERENCES source_policy(policy_id,version),
  UNIQUE(source_id,source_event_key),
  CHECK((audience='public') OR (audience='user' AND owner_id IS NOT NULL) OR (audience='workspace' AND workspace_id IS NOT NULL))
);
CREATE INDEX observation_offer_time ON observation(offer_id,observed_at DESC);
CREATE TABLE observation_artifact (
  observation_id text REFERENCES observation(id), artifact_id text REFERENCES artifact(id),
  PRIMARY KEY(observation_id,artifact_id)
);
CREATE TABLE promotion (
  id text PRIMARY KEY, source_id text REFERENCES source_definition(id), issuer_merchant_id text REFERENCES merchant(id),
  audience text NOT NULL, owner_id text REFERENCES principal(id),
  kind text NOT NULL, state text NOT NULL, starts_at timestamptz, expires_at timestamptz,
  rules jsonb NOT NULL, verification_refs text[] NOT NULL DEFAULT '{}', version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE membership (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id), program text NOT NULL,
  state text NOT NULL, valid_until timestamptz, renewal_terms jsonb,
  credential_ref text, evidence_refs text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE entitlement (
  id text PRIMARY KEY, membership_id text REFERENCES membership(id), owner_id text NOT NULL REFERENCES principal(id),
  kind text NOT NULL, eligibility jsonb NOT NULL, valid_until timestamptz,
  evidence_refs text[] NOT NULL DEFAULT '{}', version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE quote (
  id text PRIMARY KEY, owner_id text REFERENCES principal(id), workspace_id text REFERENCES workspace(id),
  audience text NOT NULL CHECK(audience IN ('public','user','workspace')),
  quote_hash text NOT NULL UNIQUE, currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  cash_due_minor bigint CHECK(cash_due_minor>=0), conditional_return_minor bigint NOT NULL CHECK(conditional_return_minor>=0),
  completeness text NOT NULL CHECK(completeness IN ('complete','estimated','incomplete')),
  created_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
  calculation_version text NOT NULL, context jsonb NOT NULL, invalidated_at timestamptz,
  CHECK(expires_at>created_at), CHECK(completeness<>'complete' OR cash_due_minor IS NOT NULL),
  CHECK((audience='public') OR (audience='user' AND owner_id IS NOT NULL) OR (audience='workspace' AND workspace_id IS NOT NULL))
);
CREATE TABLE quote_line (
  id text PRIMARY KEY, quote_id text NOT NULL REFERENCES quote(id), offer_id text NOT NULL REFERENCES offer(id),
  assignment_id text REFERENCES identity_assignment(id), observation_id text REFERENCES observation(id),
  quantity integer NOT NULL CHECK(quantity>0), line_cash_minor bigint CHECK(line_cash_minor>=0)
);
CREATE TABLE quote_component (
  id text PRIMARY KEY, quote_id text NOT NULL REFERENCES quote(id), line_id text REFERENCES quote_line(id),
  kind text NOT NULL, amount_minor bigint, certainty text NOT NULL,
  evidence_refs text[] NOT NULL, calculation_detail jsonb NOT NULL
);
CREATE TABLE collection (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), name text NOT NULL,
  visibility text NOT NULL DEFAULT 'private', version bigint NOT NULL DEFAULT 1
);
CREATE TABLE saved_item (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id),
  original_url text NOT NULL, product_variant_id text REFERENCES product_variant(id),
  note text NOT NULL DEFAULT '', intent jsonb NOT NULL DEFAULT '{}',
  version bigint NOT NULL DEFAULT 1 CHECK(version>0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE collection_item (
  collection_id text REFERENCES collection(id), saved_item_id text REFERENCES saved_item(id),
  PRIMARY KEY(collection_id,saved_item_id)
);
CREATE TABLE project (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), name text NOT NULL,
  objective text NOT NULL, budget_minor bigint CHECK(budget_minor>=0), currency char(3), deadline timestamptz,
  constraints jsonb NOT NULL DEFAULT '{}', version bigint NOT NULL DEFAULT 1
);
CREATE TABLE project_item (
  project_id text REFERENCES project(id), saved_item_id text REFERENCES saved_item(id),
  role text NOT NULL, quantity integer NOT NULL CHECK(quantity>0),
  decision jsonb NOT NULL DEFAULT '{}', PRIMARY KEY(project_id,saved_item_id)
);
CREATE TABLE preference (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id),
  kind text NOT NULL CHECK(kind IN ('explicit','inferred')), scope text NOT NULL,
  attribute text NOT NULL, value jsonb NOT NULL, evidence_refs text[] NOT NULL DEFAULT '{}',
  expires_at timestamptz, rejected_at timestamptz
);
CREATE TABLE ownership_record (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), variant_id text REFERENCES product_variant(id),
  description text NOT NULL, acquired_at timestamptz, evidence_refs text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE share_grant (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), resource_kind text NOT NULL,
  resource_id text NOT NULL, grantee_id text REFERENCES principal(id), role text NOT NULL,
  public_token_hash text, expires_at timestamptz, revoked_at timestamptz,
  CHECK(grantee_id IS NOT NULL OR public_token_hash IS NOT NULL)
);
CREATE TABLE watch_rule (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), version bigint NOT NULL CHECK(version>0),
  state text NOT NULL, target jsonb NOT NULL, predicate jsonb NOT NULL,
  price_basis text NOT NULL, currency char(3) NOT NULL, expires_at timestamptz NOT NULL,
  next_check_at timestamptz, delivery_policy jsonb NOT NULL, last_episode_id text
);
CREATE INDEX watch_due ON watch_rule(state,next_check_at);
CREATE TABLE notification_episode (
  id text PRIMARY KEY, watch_id text NOT NULL REFERENCES watch_rule(id), watch_version bigint NOT NULL,
  episode_key text NOT NULL, quote_id text REFERENCES quote(id), evidence_refs text[] NOT NULL,
  occurred_at timestamptz NOT NULL, state text NOT NULL, UNIQUE(watch_id,watch_version,episode_key)
);
CREATE TABLE notification_delivery (
  id text PRIMARY KEY, episode_id text NOT NULL REFERENCES notification_episode(id), channel text NOT NULL,
  destination_ref text NOT NULL, provider_key text NOT NULL, state text NOT NULL,
  attempt_count integer NOT NULL DEFAULT 0 CHECK(attempt_count>=0), receipt_ref text,
  UNIQUE(episode_id,channel,destination_ref), UNIQUE(provider_key)
);
CREATE TABLE forecast (
  id text PRIMARY KEY, target_id text NOT NULL, owner_id text REFERENCES principal(id),
  origin timestamptz NOT NULL, cutoff_at timestamptz NOT NULL, horizon_days integer NOT NULL CHECK(horizon_days>0),
  model_version text, dataset_manifest_ref text, status text NOT NULL,
  prediction jsonb NOT NULL, scope jsonb NOT NULL, withdrawn_at timestamptz,
  CHECK(cutoff_at<=origin)
);
CREATE TABLE operation (
  id text PRIMARY KEY, principal_id text NOT NULL REFERENCES principal(id), operation_type text NOT NULL,
  idempotency_key text NOT NULL, request_hash text NOT NULL, state text NOT NULL,
  stage text NOT NULL, version bigint NOT NULL CHECK(version>0), deadline timestamptz,
  evidence_refs text[] NOT NULL DEFAULT '{}', failure_code text, retry_safe boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(principal_id,operation_type,idempotency_key)
);
CREATE TABLE budget (
  id text PRIMARY KEY, owner_id text REFERENCES principal(id), scope text NOT NULL,
  currency char(3) NOT NULL, limit_minor bigint NOT NULL CHECK(limit_minor>=0),
  consumed_minor bigint NOT NULL DEFAULT 0 CHECK(consumed_minor>=0),
  reserved_minor bigint NOT NULL DEFAULT 0 CHECK(reserved_minor>=0),
  valid_from timestamptz NOT NULL, valid_until timestamptz NOT NULL,
  version bigint NOT NULL DEFAULT 1,
  CHECK(consumed_minor+reserved_minor<=limit_minor), CHECK(valid_until>valid_from)
);
CREATE TABLE budget_reservation (
  id text PRIMARY KEY, budget_id text NOT NULL REFERENCES budget(id), operation_id text NOT NULL REFERENCES operation(id),
  amount_minor bigint NOT NULL CHECK(amount_minor>=0), state text NOT NULL,
  expires_at timestamptz NOT NULL, UNIQUE(budget_id,operation_id)
  -- Reserve and update budget totals in ONE locked transaction; this table alone is not atomicity.
);
CREATE TABLE job (
  id text PRIMARY KEY, operation_id text REFERENCES operation(id), kind text NOT NULL,
  work_key text NOT NULL, audience_scope text NOT NULL, source_id text REFERENCES source_definition(id),
  state text NOT NULL, attempt integer NOT NULL DEFAULT 0 CHECK(attempt>=0),
  lease_owner text, lease_until timestamptz, deadline timestamptz NOT NULL,
  reservation_id text REFERENCES budget_reservation(id), payload jsonb NOT NULL
);
CREATE UNIQUE INDEX active_job_dedupe ON job(kind,work_key,audience_scope) WHERE state IN ('ready','leased','running');
CREATE INDEX job_claim ON job(state,lease_until);
CREATE TABLE outbox (
  id text PRIMARY KEY, aggregate_kind text NOT NULL, aggregate_id text NOT NULL,
  aggregate_version bigint NOT NULL, event_type text NOT NULL, schema_version integer NOT NULL,
  audience_scope text NOT NULL, occurred_at timestamptz NOT NULL, payload jsonb NOT NULL,
  published_at timestamptz, UNIQUE(aggregate_kind,aggregate_id,aggregate_version,event_type)
);
CREATE TABLE consumer_cursor (
  consumer_name text NOT NULL, event_id text NOT NULL REFERENCES outbox(id), processed_at timestamptz NOT NULL,
  PRIMARY KEY(consumer_name,event_id)
);
CREATE TABLE affiliate_program (
  id text PRIMARY KEY, network text NOT NULL, merchant_id text REFERENCES merchant(id),
  external_program_id text NOT NULL, status text NOT NULL, terms_version text NOT NULL,
  allowed_surfaces text[] NOT NULL, settlement_rules jsonb NOT NULL,
  UNIQUE(network,external_program_id)
);
CREATE TABLE referral (
  id text PRIMARY KEY, owner_id text REFERENCES principal(id), offer_id text NOT NULL REFERENCES offer(id),
  quote_id text REFERENCES quote(id), program_id text REFERENCES affiliate_program(id),
  surface text NOT NULL, destination_url text NOT NULL, disclosure_version text NOT NULL,
  occurred_at timestamptz NOT NULL, route_context jsonb NOT NULL
);
CREATE TABLE affiliate_event (
  id text PRIMARY KEY, program_id text NOT NULL REFERENCES affiliate_program(id), external_event_id text NOT NULL,
  payload_hash text NOT NULL, referral_id text REFERENCES referral(id),
  event_kind text NOT NULL CHECK(event_kind IN ('reported','pending','approved','reversed','settled','adjusted')),
  amount_minor bigint NOT NULL, currency char(3) NOT NULL,
  occurred_at timestamptz NOT NULL, received_at timestamptz NOT NULL,
  supersedes_id text REFERENCES affiliate_event(id), evidence_ref text NOT NULL,
  UNIQUE(program_id,external_event_id)
);
CREATE TABLE settlement (
  id text PRIMARY KEY, program_id text NOT NULL REFERENCES affiliate_program(id),
  external_payment_id text NOT NULL, amount_minor bigint NOT NULL, currency char(3) NOT NULL,
  received_at timestamptz, evidence_ref text NOT NULL, UNIQUE(program_id,external_payment_id)
);
CREATE TABLE settlement_allocation (
  settlement_id text REFERENCES settlement(id), affiliate_event_id text REFERENCES affiliate_event(id),
  amount_minor bigint NOT NULL, PRIMARY KEY(settlement_id,affiliate_event_id)
);
CREATE TABLE reward_entry (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id), referral_id text REFERENCES referral(id),
  affiliate_event_id text REFERENCES affiliate_event(id), state text NOT NULL,
  amount_minor bigint NOT NULL, currency char(3) NOT NULL, evidence_ref text NOT NULL,
  reverses_id text REFERENCES reward_entry(id)
);
CREATE TABLE purchase_intent (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id), quote_id text NOT NULL REFERENCES quote(id),
  execution_level text NOT NULL CHECK(execution_level IN ('E1','E2','E3','E4')),
  state text NOT NULL, version bigint NOT NULL CHECK(version>0),
  max_cash_due_minor bigint NOT NULL CHECK(max_cash_due_minor>=0), currency char(3) NOT NULL,
  address_ref text NOT NULL, payment_ref text NOT NULL, deadline timestamptz NOT NULL,
  mandate_ref text, constraints jsonb NOT NULL
);
CREATE TABLE approval (
  id text PRIMARY KEY, intent_id text NOT NULL REFERENCES purchase_intent(id), principal_id text NOT NULL REFERENCES principal(id),
  quote_hash text NOT NULL, scope_hash text NOT NULL, max_cash_due_minor bigint NOT NULL CHECK(max_cash_due_minor>=0),
  currency char(3) NOT NULL, approved_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
  revoked_at timestamptz, confirmation_evidence_ref text NOT NULL, CHECK(expires_at>approved_at)
);
CREATE TABLE order_record (
  id text PRIMARY KEY, intent_id text REFERENCES purchase_intent(id), owner_id text NOT NULL REFERENCES principal(id),
  seller_id text NOT NULL REFERENCES seller(id), merchant_order_id text NOT NULL,
  status text NOT NULL, charged_minor bigint NOT NULL CHECK(charged_minor>=0), currency char(3) NOT NULL,
  evidence_refs text[] NOT NULL, UNIQUE(seller_id,merchant_order_id)
);
CREATE TABLE order_line (
  id text PRIMARY KEY, order_id text NOT NULL REFERENCES order_record(id),
  variant_id text REFERENCES product_variant(id), offer_id text REFERENCES offer(id),
  quantity integer NOT NULL CHECK(quantity>0), charged_minor bigint NOT NULL CHECK(charged_minor>=0),
  promised_terms jsonb NOT NULL
);
CREATE TABLE post_purchase_case (
  id text PRIMARY KEY, order_id text NOT NULL REFERENCES order_record(id), line_id text REFERENCES order_line(id),
  kind text NOT NULL CHECK(kind IN ('tracking','cancellation','return','refund','chargeback')),
  state text NOT NULL, owner_role text NOT NULL, merchant_case_id text,
  evidence_refs text[] NOT NULL DEFAULT '{}', expected_amount_minor bigint, settled_amount_minor bigint
);
CREATE TABLE audit_event (
  id text PRIMARY KEY, principal_id text REFERENCES principal(id), action text NOT NULL,
  resource_kind text NOT NULL, resource_id text NOT NULL, occurred_at timestamptz NOT NULL,
  reason text, policy_version text, redacted_detail jsonb NOT NULL
);
CREATE TABLE incident (
  id text PRIMARY KEY, kind text NOT NULL, severity text NOT NULL,
  accountable_principal_id text REFERENCES principal(id), state text NOT NULL,
  affected_scope jsonb NOT NULL, evidence_refs text[] NOT NULL,
  opened_at timestamptz NOT NULL, closed_at timestamptz
);
CREATE TABLE privacy_request (
  id text PRIMARY KEY, principal_id text NOT NULL REFERENCES principal(id), kind text NOT NULL,
  state text NOT NULL, created_at timestamptz NOT NULL, completed_at timestamptz,
  receipt_refs text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE deletion_tombstone (
  id text PRIMARY KEY, request_id text NOT NULL REFERENCES privacy_request(id),
  resource_kind text NOT NULL, resource_id_hash text NOT NULL,
  created_at timestamptz NOT NULL, purge_scope jsonb NOT NULL,
  UNIQUE(resource_kind,resource_id_hash)
);
-- Deployment gate: define service roles, grants, row-level policies, private query
-- filters, object-store ACLs, controlled retention deletion and migration tests.
-- Enabling RLS without correct policies is not included as a pretend security fix.

-- REV 1.2: decision compression and route augmentation (REFERENCE ONLY)
CREATE TABLE shopping_mission (
  id text PRIMARY KEY, owner_id text NOT NULL, title text NOT NULL,
  default_vendor_id text, status text NOT NULL, intent_json jsonb NOT NULL,
  opened_at timestamptz NOT NULL, closed_at timestamptz
);
CREATE TABLE purchase_route (
  id text PRIMARY KEY, mission_id text REFERENCES shopping_mission(id),
  quote_id text NOT NULL, offer_id text NOT NULL, seller_id text NOT NULL, variant_id text NOT NULL,
  seller_of_record text NOT NULL, recommendation_role text NOT NULL,
  cash_due_minor bigint, conditional_future_value_minor bigint NOT NULL DEFAULT 0, currency char(3) NOT NULL,
  service_profile_json jsonb NOT NULL, coverage_status text NOT NULL, explanation_json jsonb NOT NULL, created_at timestamptz NOT NULL
);
CREATE TABLE route_augmentation (
  id text PRIMARY KEY, route_id text NOT NULL REFERENCES purchase_route(id), kind text NOT NULL,
  consumer_label text NOT NULL, obligor text NOT NULL, user_value_minor bigint, platform_cost_minor bigint, currency char(3) NOT NULL,
  coverage_json jsonb NOT NULL, claim_process text, terms_url text, qualification_state text NOT NULL, evidence_refs jsonb NOT NULL
);
CREATE TABLE shopping_mission_outcome (
  id text PRIMARY KEY, mission_id text NOT NULL REFERENCES shopping_mission(id),
  external_research_after_recommendation boolean, manual_vendor_checks integer, recommendation_accepted boolean,
  chosen_route_id text, override_reason text, confidence_label text, correction_or_regret boolean, recorded_at timestamptz NOT NULL
);

COMMIT;

-- Candidate catalogue metadata, no inferred source cohort or qualification.
ALTER TABLE basket_v1.retailer ADD COLUMN cohorts jsonb NOT NULL DEFAULT '[]'
 CHECK(jsonb_typeof(cohorts)='array' AND jsonb_array_length(cohorts)<=10);
GRANT SELECT ON basket_v1.retailer_follow TO basket_api;
-- Existing owner policy and FORCE ROW LEVEL SECURITY remain unchanged.

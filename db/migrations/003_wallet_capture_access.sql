-- Candidate additive privileges; no vault, account or operator access.
ALTER TABLE basket_v1.capture ADD COLUMN capture_channel text
 CHECK (capture_channel IS NULL OR capture_channel IN ('paste','extension','os_share'));
GRANT INSERT ON basket_v1.capture TO basket_api;
GRANT SELECT ON basket_v1.wallet_item TO basket_api;
-- DELETE and secret access remain unavailable.
GRANT INSERT, UPDATE ON basket_v1.wallet_item TO basket_api;
GRANT INSERT ON basket_v1.wallet_revision TO basket_api;
GRANT SELECT ON basket_v1.retailer TO basket_api;

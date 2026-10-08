-- Existing forced owner RLS remains authoritative. Preferences are provisioned
-- by onboarding, not fabricated by reads or inserted by ordinary API callers.
GRANT SELECT, UPDATE ON basket_v1.user_preferences TO basket_api;

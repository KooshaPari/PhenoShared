-- Read-only owner projection uses the protected tenant RLS policies.
GRANT SELECT ON basket_v1.alert_episode,basket_v1.notification_outbox TO basket_api;

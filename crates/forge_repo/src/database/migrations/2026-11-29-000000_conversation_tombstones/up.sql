-- Tombstones for locally deleted conversations.
--
-- `delete_conversation` removes the local `conversations` row outright. With no
-- durable record of the deletion, the next source-database rescan
-- (`import_forge_db` -> `import_rows`) cannot tell "never imported" from
-- "imported then deliberately deleted", and re-inserts the row (#353).
--
-- Every id recorded here is skipped by the importer, so a user's deletion
-- survives a rescan and a process restart.
--
-- The key is `conversation_id`, the same identifier the importer's
-- `existing == 0` idempotency check uses.
CREATE TABLE conversation_tombstones (
    conversation_id TEXT PRIMARY KEY NOT NULL,
    deleted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

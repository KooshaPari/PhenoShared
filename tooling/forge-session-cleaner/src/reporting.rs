use crate::classifier::{classify_first_user_message, first_user_message, Class};
use crate::db::{load_rows, open_immutable};
use anyhow::{anyhow, Result};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;
use std::process::Command;
use std::time::SystemTime;

pub fn run(db_path: &Path, apply: bool, tier: u8, yes: bool) -> Result<()> {
    let conn = open_immutable(db_path)?;
    let rows = load_rows(&conn)?;
    let mut by_id: HashMap<&String, &Option<String>> = HashMap::new();
    for r in &rows {
        by_id.insert(&r.id, &r.parent_id);
    }

    let mut records = Vec::new();
    let mut delete_tier1: HashSet<String> = HashSet::new();
    let mut delete_tier2: HashSet<String> = HashSet::new();
    let mut human = 0usize;
    let mut indeterminate = 0usize;
    let mut tier2_additional = 0usize;
    let mut reclaim1 = 0usize;
    let mut reclaim2 = 0usize;
    let mut path_mismatch = 0usize;

    for row in &rows {
        let msg = first_user_message(&row.context);
        let missing_path = msg.is_none();
        let (class, reason, snippet) = match msg.as_deref() {
            Some(m) => {
                let c = classify_first_user_message(m);
                let snippet = m.chars().take(200).collect::<String>();
                (c.class, c.reason, snippet)
            }
            None => (Class::Indeterminate, "missing first-user path".to_string(), String::new()),
        };
        if missing_path {
            path_mismatch += 1;
        }
        match class {
            Class::DeleteTier1 => {
                delete_tier1.insert(row.id.clone());
                delete_tier2.insert(row.id.clone());
                reclaim1 += row.context_bytes;
                reclaim2 += row.context_bytes;
            }
            Class::DeleteTier2 => {
                delete_tier2.insert(row.id.clone());
                tier2_additional += 1;
                reclaim2 += row.context_bytes;
            }
            Class::Human => human += 1,
            Class::Indeterminate => indeterminate += 1,
        }
        records.push((row.id.clone(), class, reason, snippet));
    }

    let mut child_only_tier1: HashSet<String> = HashSet::new();
    for row in &rows {
        if delete_tier1.contains(&row.id) {
            if let Some(parent) = &row.parent_id {
                if delete_tier1.contains(parent) {
                    child_only_tier1.insert(row.id.clone());
                }
            }
        }
    }

    let mut final_delete_tier1: HashSet<String> = HashSet::new();
    for row in &rows {
        if delete_tier1.contains(&row.id)
            && row
                .parent_id
                .as_ref()
                .is_none_or(|p| delete_tier1.contains(p))
        {
            final_delete_tier1.insert(row.id.clone());
        }
    }
    let final_tier1_count = final_delete_tier1.len();

    println!("DRY-RUN ONLY - no deletion performed");
    println!("rows: {}", rows.len());
    println!(
        "counts: KEEP={} DELETE-tier1={} would-be-DELETE-tier2-additional={} human={} indeterminate={}",
        rows.len() - final_tier1_count - tier2_additional,
        final_tier1_count,
        tier2_additional,
        human,
        indeterminate
    );
    println!("path_check_mismatches: {}", path_mismatch);
    println!("reclaimable_tier1_bytes: {}", reclaim1);
    println!("reclaimable_tier1_plus_2_bytes: {}", reclaim2);
    println!("predicate: tier1 starts-with/contains AI markers after stripping <task>; tier2 broader AI markers or >800 chars formal imperative; human short informal lowercase-start without AI markers; indeterminate keep; children delete only if parent is in delete set");
    println!("delete-mode requested tier={} (ignored because dry-run)", tier);

    println!("examples_delete_tier1:");
    for (_, class, reason, snippet) in records.iter().filter(|r| r.1 == Class::DeleteTier1).take(15) {
        println!("- {:?} | {} | {}", class, reason, first_150(snippet));
    }
    println!("examples_keep:");
    for (_, class, reason, snippet) in records.iter().filter(|r| r.1 == Class::Human || r.1 == Class::Indeterminate).take(15) {
        println!("- {:?} | {} | {}", class, reason, first_150(snippet));
    }
    println!("borderline:");
    for (_, class, reason, snippet) in records.iter().filter(|r| r.1 != Class::DeleteTier1).take(20) {
        println!("- {:?} | {} | {}", class, reason, first_200(snippet));
    }

    if !apply {
        return Ok(());
    }

    // Build the delete set for the requested tier.
    // tier1 = final_delete_tier1 (high-confidence AI, child-cascade-safe).
    // tier2 = tier1 PLUS the broader tier2 rows, with the same child-cascade
    // guard (only delete a child if its parent is also in the delete set).
    let delete_set: HashSet<String> = if tier >= 2 {
        let mut s = HashSet::new();
        for row in &rows {
            if delete_tier2.contains(&row.id)
                && row
                    .parent_id
                    .as_ref()
                    .is_none_or(|p| delete_tier2.contains(p))
            {
                s.insert(row.id.clone());
            }
        }
        s
    } else {
        final_delete_tier1.clone()
    };

    println!();
    println!("=== APPLY (tier {}) — {} conversations selected ===", tier, delete_set.len());

    if !yes {
        println!("--apply given WITHOUT --yes: this is a confirm preview. Re-run with --yes to delete.");
        return Ok(());
    }

    apply_delete(db_path, &delete_set)
}

/// Safely delete the selected conversations: refuse if any process holds the
/// DB, require disk headroom, back up first, then delete in a transaction.
fn apply_delete(db_path: &Path, delete_set: &HashSet<String>) -> Result<()> {
    // 1) SAFETY GATE: refuse if any process holds the db (or -wal/-shm) open.
    let pids = processes_holding(db_path);
    if !pids.is_empty() {
        return Err(anyhow!(
            "refusing to delete: {} process(es) hold the database open (pids: {}). \
             Close forge and retry. (No process was killed.)",
            pids.len(),
            pids.join(", ")
        ));
    }

    if delete_set.is_empty() {
        println!("nothing to delete.");
        return Ok(());
    }

    // 2) DISK CHECK: need room for a full backup of the (large) db.
    let db_bytes = fs::metadata(db_path).map(|m| m.len()).unwrap_or(0);
    let free = free_bytes(db_path)?;
    if free < db_bytes + 1_073_741_824 {
        return Err(anyhow!(
            "refusing: need ~{} GB free for backup, only {} GB available",
            (db_bytes / 1_073_741_824) + 1,
            free / 1_073_741_824
        ));
    }

    // 3) BACKUP first.
    let stamp = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let backup = db_path.with_extension(format!("db.backup-{}", stamp));
    fs::copy(db_path, &backup)
        .map_err(|e| anyhow!("backup failed ({}): {}", backup.display(), e))?;
    println!("backed up to {}", backup.display());

    // 4) DELETE in a single transaction on a read-write connection.
    //    The delete and the per-id tombstones share ONE transaction so a
    //    partial failure cannot leave a row deleted with no record of the
    //    deletion (which a source rescan would then resurrect, #353/#359).
    let mut conn = rusqlite::Connection::open(db_path)?;
    conn.execute_batch("PRAGMA busy_timeout = 30000;")?;
    let tx = conn.transaction()?;
    let outcome = delete_and_tombstone(&tx, delete_set)?;
    tx.commit()?;

    if outcome.tombstoned {
        println!(
            "deleted {} conversations and recorded {} tombstones (backup: {})",
            outcome.deleted,
            outcome.tombstones,
            backup.display()
        );
    } else {
        // The database predates the `conversation_tombstones` table (it was
        // added by migration 2026-11-29-000000). Writing a tombstone column
        // that does not exist would abort the whole cleaner, so we delete but
        // warn loudly: on a pre-tombstone DB a source rescan can resurrect
        // these rows until forge has been run once to migrate the schema.
        println!(
            "deleted {} conversations (backup: {})",
            outcome.deleted,
            backup.display()
        );
        eprintln!(
            "WARNING: conversation_tombstones table is absent in this database; \
             deletions are NOT tombstoned, so a source-database rescan can \
             resurrect them. Run the current forge build once (which applies \
             migration 2026-11-29-000000), then re-run this cleaner if you \
             need durable deletion."
        );
    }
    println!("note: run forge-vacuum in a quiet window to reclaim the freed pages on disk.");
    Ok(())
}

/// Return the PIDs of processes holding any of db / db-wal / db-shm open.
/// Uses `lsof -t`; never signals or kills anything.
fn processes_holding(db_path: &Path) -> Vec<String> {
    let mut pids = HashSet::new();
    for suffix in ["", "-wal", "-shm"] {
        let target = format!("{}{}", db_path.display(), suffix);
        if let Ok(out) = Command::new("lsof").arg("-t").arg("--").arg(&target).output() {
            // clippy::disallowed_methods (from_utf8_lossy): lsof -t emits only
            // ASCII PIDs; no bstr dep is warranted for this standalone tool.
            #[allow(clippy::disallowed_methods)]
            let stdout = String::from_utf8_lossy(&out.stdout);
            for line in stdout.lines() {
                let p = line.trim();
                if !p.is_empty() {
                    pids.insert(p.to_string());
                }
            }
        }
    }
    let mut v: Vec<String> = pids.into_iter().collect();
    v.sort();
    v
}

/// Free bytes on the filesystem containing `path`, via `df -k`.
fn free_bytes(path: &Path) -> Result<u64> {
    let dir = path.parent().unwrap_or(path);
    let out = Command::new("df").arg("-k").arg(dir).output()?;
    // clippy::disallowed_methods (from_utf8_lossy): df -k emits ASCII; no bstr
    // dep is warranted for this standalone tool.
    #[allow(clippy::disallowed_methods)]
    let text = String::from_utf8_lossy(&out.stdout);
    // Second line, 4th column = available 1K-blocks.
    let avail_k: u64 = text
        .lines()
        .nth(1)
        .and_then(|l| l.split_whitespace().nth(3))
        .and_then(|s| s.parse().ok())
        .ok_or_else(|| anyhow!("could not parse df output"))?;
    Ok(avail_k * 1024)
}

fn first_150(s: &str) -> String {
    s.chars().take(150).collect()
}

fn first_200(s: &str) -> String {
    s.chars().take(200).collect()
}

/// Result of the transactional delete. `tombstoned` is false when the database
/// predates the `conversation_tombstones` table (migration
/// 2026-11-29-000000), in which case the deletion is not durable across a
/// source rescan.
struct DeleteOutcome {
    deleted: usize,
    tombstones: usize,
    tombstoned: bool,
}

/// Delete `ids` from `conversations` and record a `conversation_tombstones`
/// row for each one, all inside the caller's transaction. Callers must run
/// this inside a single transaction so the delete and the tombstones commit
/// atomically: a crash must never leave a row deleted with no tombstone.
fn delete_and_tombstone(
    tx: &rusqlite::Transaction<'_>,
    ids: &HashSet<String>,
) -> Result<DeleteOutcome> {
    // The `conversation_tombstones` table only exists once migration
    // 2026-11-29-000000 has run. A database this offline cleaner can open may
    // predate it, so probe `sqlite_master` on the SAME connection before we
    // touch the table. Writing to a table that is absent would abort the whole
    // delete; deleting without tombstoning is the pre-existing (buggy) state,
    // which we keep working with a loud warning rather than crashing.
    let has_tombstones: i64 = tx.query_row(
        "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' \
         AND name = 'conversation_tombstones'",
        [],
        |r| r.get(0),
    )?;
    let has_tombstones = has_tombstones > 0;

    let mut deleted = 0usize;
    let mut deleted_ids: Vec<&String> = Vec::with_capacity(ids.len());
    {
        let mut stmt = tx.prepare("DELETE FROM conversations WHERE conversation_id = ?1")?;
        for id in ids {
            let affected = stmt.execute([id])?;
            if affected > 0 {
                deleted += affected;
                deleted_ids.push(id);
            }
        }
    }

    let mut tombstones = 0usize;
    if has_tombstones {
        // Tombstone exactly the ids this transaction deleted, mirroring the
        // canonical bulk-forget path (`forget_conversations`, #359), which
        // snapshots the deleted ids inside the same transaction. `deleted_at`
        // defaults to CURRENT_TIMESTAMP in the DDL. ON CONFLICT DO NOTHING
        // keeps this idempotent if an id was already tombstoned.
        let mut stmt = tx.prepare(
            "INSERT INTO conversation_tombstones (conversation_id) VALUES (?1) \
             ON CONFLICT(conversation_id) DO NOTHING",
        )?;
        for id in &deleted_ids {
            tombstones += stmt.execute([*id])?;
        }
    }

    Ok(DeleteOutcome { deleted, tombstones, tombstoned: has_tombstones })
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::Connection;

    const CONVERSATIONS_DDL: &str = "CREATE TABLE conversations (\
        conversation_id TEXT PRIMARY KEY NOT NULL,\
        title TEXT,\
        workspace_id BIGINT NOT NULL,\
        context TEXT,\
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,\
        updated_at TIMESTAMP)";
    const TOMBSTONES_DDL: &str = "CREATE TABLE conversation_tombstones (\
        conversation_id TEXT PRIMARY KEY NOT NULL,\
        deleted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)";

    fn seed(conn: &Connection, ids: &[&str]) {
        for id in ids {
            conn.execute(
                "INSERT INTO conversations (conversation_id, workspace_id) VALUES (?1, 1)",
                [id],
            )
            .unwrap();
        }
    }

    /// Simulate the importer (`import_rows`): consult the tombstone table
    /// BEFORE the `existing == 0` check, and re-insert a source row only when
    /// it is neither tombstoned nor already present. Returns ids resurrected.
    fn rescan(conn: &Connection, source_ids: &[&str]) -> Vec<String> {
        let mut resurrected = Vec::new();
        for id in source_ids {
            let tombstoned: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM conversation_tombstones WHERE conversation_id = ?1",
                    [id],
                    |r| r.get(0),
                )
                .unwrap();
            if tombstoned > 0 {
                continue;
            }
            let existing: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM conversations WHERE conversation_id = ?1",
                    [id],
                    |r| r.get(0),
                )
                .unwrap();
            if existing == 0 {
                conn.execute(
                    "INSERT INTO conversations (conversation_id, workspace_id) VALUES (?1, 1)",
                    [id],
                )
                .unwrap();
                resurrected.push((*id).to_string());
            }
        }
        resurrected
    }

    fn count(conn: &Connection, sql: &str, id: &str) -> i64 {
        conn.query_row(sql, [id], |r| r.get(0)).unwrap()
    }

    #[test]
    fn delete_records_tombstone_so_rescan_cannot_resurrect() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(CONVERSATIONS_DDL).unwrap();
        conn.execute_batch(TOMBSTONES_DDL).unwrap();
        seed(&conn, &["keep-me", "delete-me"]);

        let mut ids = HashSet::new();
        ids.insert("delete-me".to_string());

        let tx = conn.transaction().unwrap();
        let outcome = delete_and_tombstone(&tx, &ids).unwrap();
        tx.commit().unwrap();

        // A source rescan replays both ids (the source DB still has them).
        // This is the defect: without a tombstone the delete is resurrected.
        let resurrected = rescan(&conn, &["keep-me", "delete-me"]);
        assert!(
            resurrected.is_empty(),
            "rescan must not resurrect a tombstoned delete, got {resurrected:?}"
        );

        assert_eq!(outcome.deleted, 1, "exactly one conversation deleted");
        assert!(outcome.tombstoned, "tombstone table present -> tombstoned");
        assert_eq!(outcome.tombstones, 1, "one tombstone written");
        assert_eq!(
            count(
                &conn,
                "SELECT COUNT(*) FROM conversation_tombstones WHERE conversation_id = ?1",
                "delete-me"
            ),
            1,
            "a tombstone row must exist for the deleted id"
        );

        assert_eq!(
            count(
                &conn,
                "SELECT COUNT(*) FROM conversations WHERE conversation_id = ?1",
                "delete-me"
            ),
            0,
            "deleted conversation must stay gone after rescan"
        );
        assert_eq!(
            count(
                &conn,
                "SELECT COUNT(*) FROM conversations WHERE conversation_id = ?1",
                "keep-me"
            ),
            1,
            "unrelated conversation untouched"
        );
    }

    #[test]
    fn pre_tombstone_database_deletes_without_crashing() {
        // A database created before migration 2026-11-29-000000 has no
        // tombstone table. The cleaner must still delete and must not abort.
        let mut conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(CONVERSATIONS_DDL).unwrap();
        seed(&conn, &["legacy-del"]);

        let mut ids = HashSet::new();
        ids.insert("legacy-del".to_string());

        let tx = conn.transaction().unwrap();
        let outcome = delete_and_tombstone(&tx, &ids).unwrap();
        tx.commit().unwrap();

        assert_eq!(outcome.deleted, 1);
        assert!(!outcome.tombstoned, "no tombstone table -> not tombstoned");
        assert_eq!(
            count(
                &conn,
                "SELECT COUNT(*) FROM conversations WHERE conversation_id = ?1",
                "legacy-del"
            ),
            0,
            "row is still deleted on a pre-tombstone database"
        );
    }
}

#[cfg(test)]
mod negctl_gating_probe {
    #[test]
    fn negative_control_must_fail_the_ci_job() {
        panic!("NEGATIVE CONTROL: this test intentionally fails to prove the CI job is gating");
    }
}

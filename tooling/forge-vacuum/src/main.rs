use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Instant;

use anyhow::{Context, Result, bail};
use chrono::Utc;
use clap::Parser;
use rusqlite::{Connection, OpenFlags, OptionalExtension};
use tracing::{info, warn};

#[derive(Parser, Debug)]
#[command(
    name = "forge-vacuum",
    about = "Phenotype-org tooling for safe SQLite vacuum maintenance in the forgecode project.",
    version
)]
struct Args {
    /// SQLite database path.
    #[arg(long, default_value = "~/forge/.forge.db")]
    db_path: PathBuf,

    /// Backup directory.
    #[arg(long)]
    backup_dir: Option<PathBuf>,

    /// Preflight only; report actions without writing.
    #[arg(long)]
    dry_run: bool,

    /// Skip backups before vacuuming.
    #[arg(long)]
    skip_backup: bool,

    /// Minimum free space in MB.
    #[arg(long, default_value_t = 8192)]
    min_free_mb: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum FtsMode {
    ExternalContent,
    Contentful,
    Missing,
}

fn main() {
    tracing_subscriber::fmt()
        .with_target(false)
        .with_level(true)
        .compact()
        .init();

    if let Err(err) = run() {
        eprintln!("forge-vacuum: {err:#}");
        std::process::exit(1);
    }
}

fn run() -> Result<()> {
    let args = Args::parse();
    let db_path = expand_tilde(&args.db_path)?;
    let backup_dir = match args.backup_dir {
        Some(path) => expand_tilde(&path)?,
        None => db_path
            .parent()
            .map(Path::to_path_buf)
            .context("database path has no parent directory")?,
    };

    let db_size =
        file_size(&db_path).with_context(|| format!("failed to stat {}", db_path.display()))?;
    let wal_path = sibling_path(&db_path, "-wal");
    let shm_path = sibling_path(&db_path, "-shm");
    let wal_size = file_size_optional(&wal_path)?;
    let shm_size = file_size_optional(&shm_path)?;
    let total_size = db_size + wal_size.unwrap_or(0) + shm_size.unwrap_or(0);

    let free_mb = free_space_mb(&db_path)?;
    if free_mb < args.min_free_mb {
        bail!(
            "refusing to run: free space is {} MB, below the required {} MB on {}",
            free_mb,
            args.min_free_mb,
            db_path.display()
        );
    }

    let holding_pids = open_pids(&[db_path.clone(), wal_path.clone(), shm_path.clone()])?;
    if !holding_pids.is_empty() {
        bail!(
            "refusing to run: database files are open by processes {:?}. close the app before retrying.",
            holding_pids
        );
    }

    let conn = open_connection(&db_path)?;
    let fts_mode = detect_fts_mode(&conn)?;
    info!(
        db = %db_path.display(),
        backup_dir = %backup_dir.display(),
        dry_run = args.dry_run,
        fts_mode = ?fts_mode,
        db_bytes = db_size,
        wal_bytes = wal_size.unwrap_or(0),
        shm_bytes = shm_size.unwrap_or(0),
        total_bytes = total_size,
        free_mb = free_mb,
        "preflight complete"
    );

    if args.dry_run {
        println!(
            "dry-run: would run integrity check, backup, vacuum, fts refresh, optimize, final integrity check"
        );
        println!("dry-run: detected fts mode: {:?}", fts_mode);
        return Ok(());
    }

    if !args.skip_backup {
        let started = Instant::now();
        let backup_root = backup_dir;
        fs::create_dir_all(&backup_root).with_context(|| {
            format!(
                "failed to create backup directory {}",
                backup_root.display()
            )
        })?;
        backup_database_files(&db_path, &backup_root)?;
        info!("backup completed in {:?}", started.elapsed());
    } else {
        warn!("backup skipped by flag");
    }

    maintain(&conn, fts_mode)?;

    let final_db_size = file_size(&db_path)?;
    let final_wal_size = file_size_optional(&wal_path)?.unwrap_or(0);
    let final_shm_size = file_size_optional(&shm_path)?.unwrap_or(0);
    let final_total = final_db_size + final_wal_size + final_shm_size;
    let reclaimed = total_size.saturating_sub(final_total);
    println!("before_bytes={total_size} after_bytes={final_total} reclaimed_bytes={reclaimed}");

    Ok(())
}

fn expand_tilde(path: &Path) -> Result<PathBuf> {
    let path_str = path.to_string_lossy();
    if let Some(rest) = path_str.strip_prefix("~/") {
        let home = dirs::home_dir().context("failed to resolve home directory")?;
        Ok(home.join(rest))
    } else if path_str == "~" {
        dirs::home_dir().context("failed to resolve home directory")
    } else {
        Ok(path.to_path_buf())
    }
}

fn file_size(path: &Path) -> Result<u64> {
    Ok(fs::metadata(path)?.len())
}

fn file_size_optional(path: &Path) -> Result<Option<u64>> {
    match fs::metadata(path) {
        Ok(meta) => Ok(Some(meta.len())),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(err) => Err(err.into()),
    }
}

fn sibling_path(path: &Path, suffix: &str) -> PathBuf {
    let mut os = path.as_os_str().to_owned();
    os.push(suffix);
    PathBuf::from(os)
}

fn free_space_mb(path: &Path) -> Result<u64> {
    let output = Command::new("df")
        .arg("-Pm")
        .arg(path)
        .output()
        .context("failed to run df")?;
    if !output.status.success() {
        bail!("df failed for {}", path.display());
    }
    let stdout = String::from_utf8(output.stdout)?;
    let line = stdout.lines().nth(1).context("unexpected df output")?;
    let free = line
        .split_whitespace()
        .nth(3)
        .context("unexpected df output columns")?
        .parse::<u64>()?;
    Ok(free)
}

fn open_pids(paths: &[PathBuf]) -> Result<Vec<i32>> {
    let mut pids = Vec::new();
    for path in paths {
        if !path.exists() {
            continue;
        }
        let output = Command::new("lsof")
            .arg("-t")
            .arg("--")
            .arg(path)
            .output()
            .with_context(|| format!("failed to run lsof for {}", path.display()))?;
        if !output.status.success() {
            continue;
        }
        let stdout = String::from_utf8(output.stdout)?;
        for pid in stdout
            .lines()
            .filter_map(|line| line.trim().parse::<i32>().ok())
        {
            if !pids.contains(&pid) {
                pids.push(pid);
            }
        }
    }
    Ok(pids)
}

fn open_connection(path: &Path) -> Result<Connection> {
    Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .with_context(|| format!("failed to open sqlite db {}", path.display()))
}

fn detect_fts_mode(conn: &Connection) -> Result<FtsMode> {
    let ddl: Option<String> = conn
        .query_row(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='conversations_fts'",
            [],
            |row| row.get(0),
        )
        .optional()?;
    let Some(ddl) = ddl else {
        return Ok(FtsMode::Missing);
    };
    if ddl.contains("content=") {
        Ok(FtsMode::ExternalContent)
    } else {
        Ok(FtsMode::Contentful)
    }
}

/// The whole destructive sequence, kept in one place so a test can run it
/// against a throwaway database without touching `df`/`lsof`/backups.
///
/// This performs **no** row deletion on any base table: `VACUUM` only
/// compacts the file, and the FTS refresh rebuilds the `conversations_fts`
/// index. `conversations` and `conversation_tombstones` are never written.
fn maintain(conn: &Connection, fts_mode: FtsMode) -> Result<()> {
    let started = Instant::now();
    quick_check(conn)?;
    info!(
        "initial integrity check completed in {:?}",
        started.elapsed()
    );

    let started = Instant::now();
    run_vacuum(conn)?;
    info!("vacuum completed in {:?}", started.elapsed());

    let started = Instant::now();
    refresh_fts(conn, fts_mode)?;
    info!("fts refresh completed in {:?}", started.elapsed());

    let started = Instant::now();
    if fts_mode != FtsMode::Missing {
        optimize_fts(conn)?;
    }
    info!("fts optimize completed in {:?}", started.elapsed());

    let started = Instant::now();
    quick_check(conn)?;
    info!("final integrity check completed in {:?}", started.elapsed());
    Ok(())
}

fn quick_check(conn: &Connection) -> Result<()> {
    let result: String = conn.query_row("PRAGMA quick_check", [], |row| row.get(0))?;
    if result != "ok" {
        bail!("quick_check failed: {result}");
    }
    Ok(())
}

fn run_vacuum(conn: &Connection) -> Result<()> {
    conn.execute_batch("VACUUM;")?;
    Ok(())
}

fn refresh_fts(conn: &Connection, mode: FtsMode) -> Result<()> {
    match mode {
        FtsMode::ExternalContent => {
            conn.execute_batch(
                "INSERT INTO conversations_fts(conversations_fts) VALUES('rebuild');",
            )?;
        }
        FtsMode::Contentful => {
            // A plain (contentful) fts5 table rejects the `'delete-all'` command
            // ("may only be used with a contentless or external content fts5
            // table"). Clear it with a regular DELETE, the same idiom the repo
            // uses in `conversation_repo.rs` (DELETE FROM conversations_fts).
            conn.execute_batch("DELETE FROM conversations_fts;")?;
            conn.execute_batch(
                "INSERT INTO conversations_fts(conversation_id, title, content, cwd)
                 SELECT conversation_id, title, content, cwd
                 FROM conversations
                 WHERE context IS NOT NULL;",
            )?;
        }
        FtsMode::Missing => {}
    }
    Ok(())
}

fn optimize_fts(conn: &Connection) -> Result<()> {
    conn.execute_batch("INSERT INTO conversations_fts(conversations_fts) VALUES('optimize');")?;
    Ok(())
}

fn backup_database_files(db_path: &Path, backup_root: &Path) -> Result<()> {
    let ts = Utc::now().format("%Y%m%dT%H%M%SZ");
    let backup_name = format!(
        "{}.{}",
        db_path
            .file_name()
            .and_then(|name| name.to_str())
            .context("db path missing file name")?,
        ts
    );
    let backup_dir = backup_root.join(backup_name);
    fs::create_dir_all(&backup_dir)?;

    copy_if_present(
        db_path,
        &backup_dir.join(db_path.file_name().context("missing db file name")?),
    )?;
    copy_if_present(
        &sibling_path(db_path, "-wal"),
        &backup_dir.join(
            sibling_path(db_path, "-wal")
                .file_name()
                .context("missing wal file name")?,
        ),
    )?;
    copy_if_present(
        &sibling_path(db_path, "-shm"),
        &backup_dir.join(
            sibling_path(db_path, "-shm")
                .file_name()
                .context("missing shm file name")?,
        ),
    )?;
    Ok(())
}

fn copy_if_present(src: &Path, dst: &Path) -> Result<()> {
    if src.exists() {
        fs::copy(src, dst)
            .with_context(|| format!("failed to copy {} to {}", src.display(), dst.display()))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    //! Tests for the maintenance path against a throwaway file-backed SQLite
    //! database created inside the test and removed on drop. Nothing here
    //! touches a real `forge.db`.
    //!
    //! Correctness note: `forge-vacuum` deletes **no** base rows. It runs
    //! `VACUUM` (file compaction) and rebuilds the `conversations_fts` index.
    //! Therefore these tests assert the opposite of a purge boundary: every
    //! `conversations` row survives, an unrelated table is untouched, and only
    //! the FTS index is rewritten.

    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    static COUNTER: AtomicU64 = AtomicU64::new(0);

    /// A unique temp database file under the system temp dir, cleaned up with
    /// its `-wal`/`-shm` siblings when the value drops.
    struct TempDb {
        path: PathBuf,
    }

    impl TempDb {
        fn new() -> Self {
            let n = COUNTER.fetch_add(1, Ordering::SeqCst);
            let path = std::env::temp_dir().join(format!(
                "forge-vacuum-test-{}-{}-{}.db",
                std::process::id(),
                n,
                Utc::now().timestamp_nanos_opt().unwrap_or_default()
            ));
            let _ = fs::remove_file(&path);
            TempDb { path }
        }

        fn open(&self) -> Connection {
            Connection::open(&self.path).expect("open temp db")
        }
    }

    impl Drop for TempDb {
        fn drop(&mut self) {
            for suffix in ["", "-wal", "-shm"] {
                let mut raw = self.path.clone().into_os_string();
                raw.push(suffix);
                let _ = fs::remove_file(PathBuf::from(raw));
            }
        }
    }

    const CONVERSATIONS_DDL: &str = "CREATE TABLE conversations (\
        id INTEGER PRIMARY KEY AUTOINCREMENT,\
        conversation_id TEXT NOT NULL,\
        title TEXT,\
        content TEXT,\
        cwd TEXT,\
        context TEXT,\
        created_at TIMESTAMP NOT NULL)";

    // A contentful FTS5 index: no `content=` option, so `detect_fts_mode`
    // reports `Contentful`.
    const CONTENTFUL_FTS_DDL: &str =
        "CREATE VIRTUAL TABLE conversations_fts USING fts5(conversation_id, title, content, cwd)";

    // An external-content FTS5 index: the DDL contains `content=`, so
    // `detect_fts_mode` reports `ExternalContent`.
    const EXTERNAL_FTS_DDL: &str = "CREATE VIRTUAL TABLE conversations_fts USING fts5(\
        conversation_id, title, content, cwd, \
        content='conversations', content_rowid='id')";

    // A table the tool must never touch.
    const UNRELATED_DDL: &str =
        "CREATE TABLE workspaces (id INTEGER PRIMARY KEY, name TEXT NOT NULL)";

    fn count(conn: &Connection, table: &str) -> i64 {
        conn.query_row(&format!("SELECT COUNT(*) FROM {table}"), [], |r| r.get(0))
            .unwrap()
    }

    fn seed_conversations(conn: &Connection) {
        // Explicit timestamps, not "now minus something": two ancient rows and
        // one recent row, so the assertions show that AGE does not matter —
        // this tool has no retention window and removes nothing by date.
        let rows = [
            (
                "c-old",
                "old title",
                "old body",
                "ctx-old",
                "1999-12-31 23:59:59",
            ),
            (
                "c-older",
                "older title",
                "older body",
                "ctx-older",
                "1970-01-01 00:00:00",
            ),
            // context NULL: excluded from the contentful FTS rebuild by SQL, but
            // the base row must still survive.
            (
                "c-null",
                "null-ctx title",
                "null-ctx body",
                "",
                "2026-11-29 12:00:00",
            ),
        ];
        for (id, title, body, ctx, created) in rows {
            let context: Option<&str> = if ctx.is_empty() { None } else { Some(ctx) };
            conn.execute(
                "INSERT INTO conversations (conversation_id, title, content, cwd, context, created_at) \
                 VALUES (?1, ?2, ?3, '/tmp', ?4, ?5)",
                rusqlite::params![id, title, body, context, created],
            )
            .unwrap();
        }
    }

    #[test]
    fn contentful_refresh_rebuilds_fts_and_preserves_all_base_rows() {
        let db = TempDb::new();
        let conn = db.open();
        conn.execute_batch(CONVERSATIONS_DDL).unwrap();
        conn.execute_batch(CONTENTFUL_FTS_DDL).unwrap();
        conn.execute_batch(UNRELATED_DDL).unwrap();

        seed_conversations(&conn);
        conn.execute_batch("INSERT INTO workspaces (name) VALUES ('w1'), ('w2')")
            .unwrap();
        // A stale/garbage FTS row that the rebuild must clear.
        conn.execute_batch(
            "INSERT INTO conversations_fts (conversation_id, title, content, cwd) \
             VALUES ('ghost', 'ghost title', 'ghost body', '/tmp')",
        )
        .unwrap();

        assert_eq!(detect_fts_mode(&conn).unwrap(), FtsMode::Contentful);

        maintain(&conn, FtsMode::Contentful).unwrap();

        // Row-count assertion: VACUUM removes no base rows (3 in, 3 out).
        assert_eq!(
            count(&conn, "conversations"),
            3,
            "conversations must survive VACUUM"
        );
        // An unrelated table is left alone.
        assert_eq!(
            count(&conn, "workspaces"),
            2,
            "unrelated table must be untouched"
        );
        // The FTS index holds exactly the two rows whose context is non-NULL;
        // the stale 'ghost' row is gone and the NULL-context row is excluded.
        assert_eq!(
            count(&conn, "conversations_fts"),
            2,
            "fts rebuilt from non-NULL context rows"
        );
        let ghost: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM conversations_fts WHERE conversation_id = 'ghost'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(ghost, 0, "stale fts row must be cleared");
        // The NULL-context conversation survives in the base table even though
        // it is absent from the FTS index.
        let null_ctx: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM conversations WHERE conversation_id = 'c-null'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(null_ctx, 1, "NULL-context conversation row must survive");
    }

    #[test]
    fn dry_run_detection_is_read_only_and_deletes_nothing() {
        let db = TempDb::new();
        let conn = db.open();
        conn.execute_batch(CONVERSATIONS_DDL).unwrap();
        conn.execute_batch(CONTENTFUL_FTS_DDL).unwrap();
        seed_conversations(&conn);
        conn.execute_batch(
            "INSERT INTO conversations_fts (conversation_id, title, content, cwd) \
             VALUES ('stale', 'stale title', 'stale body', '/tmp')",
        )
        .unwrap();

        let conv_before = count(&conn, "conversations");
        let fts_before = count(&conn, "conversations_fts");
        let size_before = fs::metadata(&db.path).unwrap().len();

        // This is exactly what `run()` does on `--dry-run`: it stops after
        // `detect_fts_mode` and never reaches `maintain`.
        let mode = detect_fts_mode(&conn).unwrap();
        assert_eq!(mode, FtsMode::Contentful);

        assert_eq!(
            count(&conn, "conversations"),
            conv_before,
            "dry-run must not delete conversations"
        );
        assert_eq!(
            count(&conn, "conversations_fts"),
            fts_before,
            "dry-run must not rebuild fts"
        );
        let stale: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM conversations_fts WHERE conversation_id = 'stale'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(stale, 1, "dry-run must leave the stale fts row in place");
        assert_eq!(
            fs::metadata(&db.path).unwrap().len(),
            size_before,
            "dry-run must not rewrite the file"
        );
        quick_check(&conn).unwrap();
    }

    #[test]
    fn external_content_rebuild_keeps_base_rows_and_indexes_them() {
        let db = TempDb::new();
        let conn = db.open();
        conn.execute_batch(CONVERSATIONS_DDL).unwrap();
        conn.execute_batch(EXTERNAL_FTS_DDL).unwrap();
        seed_conversations(&conn);

        assert_eq!(detect_fts_mode(&conn).unwrap(), FtsMode::ExternalContent);

        maintain(&conn, FtsMode::ExternalContent).unwrap();

        assert_eq!(
            count(&conn, "conversations"),
            3,
            "base rows survive the external rebuild"
        );
        assert_eq!(
            count(&conn, "conversations_fts"),
            3,
            "all conversation rows are indexed"
        );
        let hits: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM conversations_fts WHERE conversations_fts MATCH 'title'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(hits, 3, "rebuilt index must be searchable");
    }

    #[test]
    fn missing_fts_is_a_noop_that_preserves_data() {
        let db = TempDb::new();
        let conn = db.open();
        conn.execute_batch(CONVERSATIONS_DDL).unwrap();
        seed_conversations(&conn);

        assert_eq!(detect_fts_mode(&conn).unwrap(), FtsMode::Missing);

        maintain(&conn, FtsMode::Missing).unwrap();

        assert_eq!(
            count(&conn, "conversations"),
            3,
            "missing fts must not delete rows"
        );
    }
}

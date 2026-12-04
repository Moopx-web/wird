//! SQLite storage for the desktop adapter.
//!
//! The TypeScript layer owns the schema of each record; this module only owns
//! the container: validated JSON documents keyed by `(collection, id)`, a
//! string `meta` table, and a small migration ledger.

use chrono::{DateTime, NaiveDate, NaiveDateTime, SecondsFormat, Utc};
use rusqlite::{params, Connection, Transaction};
use serde::Serialize;
use serde_json::{json, Map, Value};
use std::collections::{BTreeMap, HashSet};
use std::fs;
use std::path::Path;

pub const SCHEMA_VERSION: u32 = 1;
pub const APP_VERSION: &str = "1.0.0";
pub const BACKUP_FORMAT: &str = "WIRD_BACKUP";
pub const BACKUP_APP: &str = "Wird";
pub const LEGACY_BACKUP_FORMAT: &str = "MOOPX_QURAN_BACKUP";
pub const LEGACY_BACKUP_APP: &str = "MOOPX Quran Tracker";
pub const DEFAULT_QURAN_EDITION: &str = "uthmani-madinah";

pub const ENTITY_COLLECTIONS: [&str; 9] = [
    "attendance",
    "sessions",
    "portions",
    "revisions",
    "schedules",
    "goals",
    "reminders",
    "activity",
    "drafts",
];
pub const SINGLETON_COLLECTIONS: [&str; 2] = ["profile", "settings"];

const PROFILE_ID: &str = "profile-primary";
const SETTINGS_ID: &str = "settings-primary";

const UPSERT_SQL: &str = "INSERT INTO records (collection, id, data, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT(collection, id) DO UPDATE SET
       data = excluded.data,
       created_at = excluded.created_at,
       updated_at = excluded.updated_at";

/// Migration 1 creates the two storage tables; migration 2 adds lookup indexes.
const MIGRATIONS: &[(i64, &str)] = &[
    (
        1,
        "CREATE TABLE IF NOT EXISTS records (
           collection TEXT NOT NULL,
           id         TEXT NOT NULL,
           data       TEXT NOT NULL,
           created_at TEXT NOT NULL,
           updated_at TEXT NOT NULL,
           PRIMARY KEY (collection, id)
         );
         CREATE TABLE IF NOT EXISTS meta (
           key   TEXT PRIMARY KEY,
           value TEXT NOT NULL
         );",
    ),
    (
        2,
        "CREATE INDEX IF NOT EXISTS idx_records_collection ON records(collection);
         CREATE INDEX IF NOT EXISTS idx_records_updated_at ON records(updated_at);",
    ),
];

/// Snapshot returned to the frontend. Collections stay as raw JSON so the Rust
/// backend never has to duplicate the TypeScript domain types.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSnapshot {
    pub schema_version: u32,
    pub profile: Option<Value>,
    pub settings: Option<Value>,
    pub attendance: Vec<Value>,
    pub sessions: Vec<Value>,
    pub portions: Vec<Value>,
    pub revisions: Vec<Value>,
    pub schedules: Vec<Value>,
    pub goals: Vec<Value>,
    pub reminders: Vec<Value>,
    pub activity: Vec<Value>,
    pub drafts: Vec<Value>,
    pub meta: BTreeMap<String, String>,
}

pub fn now_iso() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
}

/// Mirrors `createDefaultSettings` from `src/shared/domain/defaults.ts`.
fn default_settings(at: &str) -> Value {
    json!({
        "id": SETTINGS_ID,
        "createdAt": at,
        "updatedAt": at,
        "defaultTarget": 1,
        "defaultMemorizationType": "new",
        "startingPosition": { "surahId": 114, "ayah": 1 },
        "quranEditionId": DEFAULT_QURAN_EDITION,
        "performance": {
            "memorizationWeight": 30,
            "revisionWeight": 20,
            "attendanceWeight": 50,
            "achievementTarget": 80,
            "curriculumTarget": 70,
            "attendanceTarget": 85,
            "scoring": {
                "statusPoints": {
                    "present": 100,
                    "excused_absence": 0,
                    "unexcused_absence": 0,
                    "present_with_excuse": 80
                },
                "excludeExcusedFromDenominator": false,
                "useWorkingDaysOnly": false
            }
        },
        "schedule": {
            "workingDays": [0, 1, 2, 3, 4, 5, 6],
            "holidays": [],
            "requireNoteForExcuse": false,
            "presentWithExcuseNeedsProof": false
        },
        "interface": {
            "theme": "dark",
            "fontSize": "medium",
            "language": "ar",
            "showDashboardShortcuts": true,
            "showRecentActivity": true,
            "calendarWeekStartsOn": "sat",
            "compactTables": false
        },
        "remindersEnabled": false
    })
}

/// Mirrors `createDefaultProfile` from `src/shared/domain/defaults.ts`.
fn default_profile(at: &str) -> Value {
    json!({
        "id": PROFILE_ID,
        "createdAt": at,
        "updatedAt": at,
        "nameAr": "اسم الطالب",
        "centerNameAr": "اسم مركز التحفيظ",
        "notesAr": ""
    })
}

/// Mirrors `createEmptySnapshot` from `src/shared/domain/defaults.ts`.
pub fn default_snapshot(at: &str) -> Value {
    json!({
        "schemaVersion": SCHEMA_VERSION,
        "profile": default_profile(at),
        "settings": default_settings(at),
        "attendance": [],
        "sessions": [],
        "portions": [],
        "revisions": [],
        "schedules": [],
        "goals": [
            { "id": "goal-weekly-memorization", "type": "weekly_memorization", "target": 5, "active": true, "createdAt": at, "updatedAt": at },
            { "id": "goal-monthly-memorization", "type": "monthly_memorization", "target": 20, "active": true, "createdAt": at, "updatedAt": at },
            { "id": "goal-weekly-revision", "type": "weekly_revision", "target": 10, "active": true, "createdAt": at, "updatedAt": at },
            { "id": "goal-weekly-attendance", "type": "weekly_attendance", "target": 6, "active": true, "createdAt": at, "updatedAt": at }
        ],
        "reminders": [],
        "activity": [],
        "drafts": [],
        "meta": { "lastBackupAt": "", "createdAt": at }
    })
}

fn as_object<'a>(value: &'a Value, what: &str) -> Result<&'a Map<String, Value>, String> {
    value
        .as_object()
        .ok_or_else(|| format!("{what} must be a JSON object"))
}

fn as_object_mut<'a>(value: &'a mut Value, what: &str) -> Result<&'a mut Map<String, Value>, String> {
    value
        .as_object_mut()
        .ok_or_else(|| format!("{what} must be a JSON object"))
}

pub fn validate_collection(collection: &str, allow_singletons: bool) -> Result<(), String> {
    if ENTITY_COLLECTIONS.contains(&collection) {
        return Ok(());
    }
    if allow_singletons && SINGLETON_COLLECTIONS.contains(&collection) {
        return Ok(());
    }
    Err(format!("unknown collection: {collection}"))
}

fn is_parseable_timestamp(value: &Value) -> bool {
    let Some(text) = value.as_str() else {
        return false;
    };
    DateTime::parse_from_rfc3339(text).is_ok()
        || NaiveDateTime::parse_from_str(text, "%Y-%m-%dT%H:%M:%S%.f").is_ok()
        || NaiveDateTime::parse_from_str(text, "%Y-%m-%dT%H:%M:%S").is_ok()
        || NaiveDate::parse_from_str(text, "%Y-%m-%d").is_ok()
}

/// Validates the `BaseRecord` fields shared by every stored entity.
pub fn validate_record(record: &Value) -> Result<(), String> {
    let object = as_object(record, "record")?;
    let id = object
        .get("id")
        .and_then(Value::as_str)
        .ok_or("record.id must be a non-empty string")?;
    if id.trim().is_empty() {
        return Err("record.id must be a non-empty string".to_owned());
    }
    for field in ["createdAt", "updatedAt"] {
        let timestamp = object
            .get(field)
            .ok_or_else(|| format!("record.{field} is required"))?;
        if !is_parseable_timestamp(timestamp) {
            return Err(format!("record.{field} is not a valid ISO timestamp"));
        }
    }
    Ok(())
}

/// Row representation used while validating a full snapshot before writing it.
type PreparedRow = (String, String, String, String, String); // collection, id, data, created, updated

/// Validates a full snapshot and returns rows ready for insertion.
fn prepare_snapshot(snapshot: &Value) -> Result<(Vec<PreparedRow>, Vec<(String, String)>), String> {
    let root = as_object(snapshot, "snapshot")?;

    for key in root.keys() {
        if key != "schemaVersion"
            && key != "meta"
            && !ENTITY_COLLECTIONS.contains(&key.as_str())
            && !SINGLETON_COLLECTIONS.contains(&key.as_str())
        {
            return Err(format!("unknown collection in snapshot: {key}"));
        }
    }

    let version = root
        .get("schemaVersion")
        .and_then(Value::as_u64)
        .ok_or("snapshot.schemaVersion must be a positive integer")?;
    if version == 0 {
        return Err("snapshot.schemaVersion must be a positive integer".to_owned());
    }
    if version > u64::from(SCHEMA_VERSION) {
        return Err(format!(
            "snapshot schemaVersion {version} is newer than supported version {SCHEMA_VERSION}"
        ));
    }

    let mut rows: Vec<PreparedRow> = Vec::new();

    for collection in ENTITY_COLLECTIONS {
        let value = match root.get(collection) {
            None | Some(Value::Null) => continue,
            Some(value) => value,
        };
        let records = value
            .as_array()
            .ok_or_else(|| format!("snapshot.{collection} must be an array"))?;
        let mut seen = HashSet::new();
        for record in records {
            validate_record(record).map_err(|error| format!("{collection}: {error}"))?;
            let id = record["id"].as_str().expect("validated id");
            if !seen.insert(id.to_owned()) {
                return Err(format!("{collection}: duplicate id {id}"));
            }
            rows.push(prepare_row(collection, record));
        }
    }

    for collection in SINGLETON_COLLECTIONS {
        let value = match root.get(collection) {
            None | Some(Value::Null) => continue,
            Some(value) => value,
        };
        validate_record(value).map_err(|error| format!("{collection}: {error}"))?;
        rows.push(prepare_row(collection, value));
    }

    let mut meta_rows = Vec::new();
    if let Some(meta) = root.get("meta") {
        let meta = as_object(meta, "snapshot.meta")?;
        for (key, value) in meta {
            let text = value
                .as_str()
                .ok_or_else(|| format!("snapshot.meta.{key} must be a string"))?;
            meta_rows.push((key.clone(), text.to_owned()));
        }
    }

    Ok((rows, meta_rows))
}

fn prepare_row(collection: &str, record: &Value) -> PreparedRow {
    let id = record["id"].as_str().expect("validated id").to_owned();
    let created = record["createdAt"]
        .as_str()
        .expect("validated createdAt")
        .to_owned();
    let updated = record["updatedAt"]
        .as_str()
        .expect("validated updatedAt")
        .to_owned();
    let data = serde_json::to_string(record).expect("JSON Value is serializable");
    (collection.to_owned(), id, data, created, updated)
}

/// Writes a validated snapshot inside an existing transaction.
fn persist_in(tx: &Transaction<'_>, snapshot: &Value) -> Result<(), String> {
    let (rows, meta_rows) = prepare_snapshot(snapshot)?;
    tx.execute("DELETE FROM records", [])
        .map_err(|error| error.to_string())?;
    tx.execute("DELETE FROM meta", [])
        .map_err(|error| error.to_string())?;
    for (collection, id, data, created, updated) in rows {
        tx.execute(
            UPSERT_SQL,
            params![collection, id, data, created, updated],
        )
        .map_err(|error| error.to_string())?;
    }
    for (key, value) in meta_rows {
        tx.execute(
            "INSERT INTO meta (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )
        .map_err(|error| error.to_string())?;
    }
    Ok(())
}

pub struct AppDb {
    conn: Connection,
}

impl AppDb {
    /// Opens (or creates) the application database, applying all migrations.
    pub fn open(path: &Path) -> Result<Self, String> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|error| error.to_string())?;
        }
        let db = Self::open_connection(|| Connection::open(path))?;
        Ok(db)
    }

    /// Database used by the unit tests; identical configuration, no file I/O.
    pub fn open_in_memory() -> Result<Self, String> {
        Self::open_connection(Connection::open_in_memory)
    }

    fn open_connection(open: impl FnOnce() -> rusqlite::Result<Connection>) -> Result<Self, String> {
        let conn = open().map_err(|error| error.to_string())?;
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA foreign_keys = ON;
             PRAGMA busy_timeout = 5000;",
        )
        .map_err(|error| error.to_string())?;
        let mut db = Self { conn };
        db.migrate()?;
        Ok(db)
    }

    /// Applies migrations in order and records each version in `schema_migrations`.
    pub fn migrate(&mut self) -> Result<(), String> {
        self.conn
            .execute_batch(
                "CREATE TABLE IF NOT EXISTS schema_migrations (
                   version    INTEGER PRIMARY KEY,
                   applied_at TEXT NOT NULL
                 );",
            )
            .map_err(|error| error.to_string())?;

        for (version, sql) in MIGRATIONS {
            let applied: bool = self
                .conn
                .query_row(
                    "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = ?1)",
                    params![version],
                    |row| row.get(0),
                )
                .map_err(|error| error.to_string())?;
            if applied {
                continue;
            }
            let tx = self.conn.transaction().map_err(|error| error.to_string())?;
            tx.execute_batch(sql).map_err(|error| error.to_string())?;
            tx.execute(
                "INSERT INTO schema_migrations (version, applied_at) VALUES (?1, ?2)",
                params![version, now_iso()],
            )
            .map_err(|error| error.to_string())?;
            tx.commit().map_err(|error| error.to_string())?;
        }
        Ok(())
    }

    /// Loads the snapshot, seeding the default data when the database is empty.
    pub fn load(&mut self) -> Result<AppSnapshot, String> {
        self.migrate()?;
        let empty: bool = self
            .conn
            .query_row("SELECT NOT EXISTS(SELECT 1 FROM records)", [], |row| row.get(0))
            .map_err(|error| error.to_string())?;
        if empty {
            let at = now_iso();
            let tx = self.conn.transaction().map_err(|error| error.to_string())?;
            persist_in(&tx, &default_snapshot(&at))?;
            tx.commit().map_err(|error| error.to_string())?;
        }

        let mut collections: BTreeMap<String, Vec<Value>> = BTreeMap::new();
        {
            let mut statement = self
                .conn
                .prepare("SELECT collection, data FROM records ORDER BY collection, id")
                .map_err(|error| error.to_string())?;
            let rows = statement
                .query_map([], |row| {
                    Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
                })
                .map_err(|error| error.to_string())?;
            for row in rows {
                let (collection, data) = row.map_err(|error| error.to_string())?;
                let record: Value =
                    serde_json::from_str(&data).map_err(|error| error.to_string())?;
                collections.entry(collection).or_default().push(record);
            }
        }

        let mut meta = BTreeMap::new();
        {
            let mut statement = self
                .conn
                .prepare("SELECT key, value FROM meta ORDER BY key")
                .map_err(|error| error.to_string())?;
            let rows = statement
                .query_map([], |row| {
                    Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
                })
                .map_err(|error| error.to_string())?;
            for row in rows {
                let (key, value) = row.map_err(|error| error.to_string())?;
                meta.insert(key, value);
            }
        }

        let profile = collections
            .get("profile")
            .and_then(|rows| rows.first())
            .cloned();
        let settings = collections
            .get("settings")
            .and_then(|rows| rows.first())
            .cloned();
        let mut take = |collection: &str| -> Vec<Value> {
            collections.remove(collection).unwrap_or_default()
        };
        Ok(AppSnapshot {
            schema_version: SCHEMA_VERSION,
            profile,
            settings,
            attendance: take("attendance"),
            sessions: take("sessions"),
            portions: take("portions"),
            revisions: take("revisions"),
            schedules: take("schedules"),
            goals: take("goals"),
            reminders: take("reminders"),
            activity: take("activity"),
            drafts: take("drafts"),
            meta,
        })
    }

    /// Full replacement of all records and meta in one transaction.
    pub fn persist(&mut self, snapshot: &Value) -> Result<(), String> {
        let tx = self.conn.transaction().map_err(|error| error.to_string())?;
        persist_in(&tx, snapshot)?;
        tx.commit().map_err(|error| error.to_string())?;
        Ok(())
    }

    /// Inserts or replaces one entity record by `(collection, id)`.
    pub fn put(&mut self, collection: &str, record: &Value) -> Result<(), String> {
        validate_collection(collection, false)?;
        validate_record(record)?;
        let row = prepare_row(collection, record);
        self.conn
            .execute(UPSERT_SQL, params![row.0, row.1, row.2, row.3, row.4])
            .map_err(|error| error.to_string())?;
        Ok(())
    }

    /// Replaces the single record for `profile` or `settings`.
    pub fn put_singleton(&mut self, collection: &str, record: &Value) -> Result<(), String> {
        validate_collection(collection, true)?;
        if !SINGLETON_COLLECTIONS.contains(&collection) {
            return Err(format!("{collection} is not a singleton collection"));
        }
        validate_record(record)?;
        let tx = self.conn.transaction().map_err(|error| error.to_string())?;
        tx.execute("DELETE FROM records WHERE collection = ?1", params![collection])
            .map_err(|error| error.to_string())?;
        let row = prepare_row(collection, record);
        tx.execute(UPSERT_SQL, params![row.0, row.1, row.2, row.3, row.4])
            .map_err(|error| error.to_string())?;
        tx.commit().map_err(|error| error.to_string())?;
        Ok(())
    }

    pub fn remove(&mut self, collection: &str, id: String) -> Result<(), String> {
        validate_collection(collection, false)?;
        if id.trim().is_empty() {
            return Err("id must be a non-empty string".to_owned());
        }
        self.conn
            .execute(
                "DELETE FROM records WHERE collection = ?1 AND id = ?2",
                params![collection, id],
            )
            .map_err(|error| error.to_string())?;
        Ok(())
    }

    pub fn set_meta(&mut self, key: String, value: String) -> Result<(), String> {
        if key.trim().is_empty() {
            return Err("meta key must be a non-empty string".to_owned());
        }
        self.conn
            .execute(
                "INSERT INTO meta (key, value) VALUES (?1, ?2)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                params![key, value],
            )
            .map_err(|error| error.to_string())?;
        Ok(())
    }

    /// Wipes user data and restores the default snapshot.
    pub fn clear(&mut self) -> Result<(), String> {
        let at = now_iso();
        let tx = self.conn.transaction().map_err(|error| error.to_string())?;
        tx.execute("DELETE FROM records", [])
            .map_err(|error| error.to_string())?;
        tx.execute("DELETE FROM meta", [])
            .map_err(|error| error.to_string())?;
        persist_in(&tx, &default_snapshot(&at))?;
        tx.commit().map_err(|error| error.to_string())?;
        Ok(())
    }

    /// Serializes the current database as a `BackupFile` JSON document.
    pub fn export_backup(&mut self) -> Result<String, String> {
        let snapshot = self.load()?;
        let at = now_iso();
        let mut counts = Map::new();
        let snapshot_value = serde_json::to_value(&snapshot).map_err(|error| error.to_string())?;
        for collection in ENTITY_COLLECTIONS {
            let count = snapshot_value[collection]
                .as_array()
                .map_or(0, Vec::len);
            counts.insert(collection.to_owned(), json!(count));
        }
        let edition = snapshot
            .settings
            .as_ref()
            .and_then(|settings| settings.get("quranEditionId"))
            .and_then(Value::as_str)
            .unwrap_or(DEFAULT_QURAN_EDITION);
        let backup = json!({
            "format": BACKUP_FORMAT,
            "metadata": {
                "app": BACKUP_APP,
                "schemaVersion": SCHEMA_VERSION,
                "exportedAt": at,
                "platform": "desktop",
                "appVersion": APP_VERSION,
                "quranEditionId": edition,
                "counts": counts
            },
            "data": snapshot_value
        });
        serde_json::to_string_pretty(&backup).map_err(|error| error.to_string())
    }

    /// Imports a backup file. `mode` is `replace` (default) or `merge`.
    pub fn import_backup(&mut self, content: &str, mode: &str) -> Result<(), String> {
        let parsed: Value =
            serde_json::from_str(content).map_err(|error| format!("invalid backup JSON: {error}"))?;
        let root = as_object(&parsed, "backup")?;
        let format = root.get("format").and_then(Value::as_str);
        if format != Some(BACKUP_FORMAT) && format != Some(LEGACY_BACKUP_FORMAT) {
            return Err("unrecognized backup format".to_owned());
        }
        let metadata = as_object(
            root.get("metadata")
                .ok_or("backup.metadata is required")?,
            "backup.metadata",
        )?;
        let app = metadata.get("app").and_then(Value::as_str);
        if app != Some(BACKUP_APP) && app != Some(LEGACY_BACKUP_APP) {
            return Err("backup was not created by Wird".to_owned());
        }
        let version = metadata
            .get("schemaVersion")
            .and_then(Value::as_u64)
            .ok_or("backup.metadata.schemaVersion is invalid")?;
        if version > u64::from(SCHEMA_VERSION) {
            return Err(format!(
                "backup schemaVersion {version} is newer than supported version {SCHEMA_VERSION}"
            ));
        }
        let data = as_object(
            root.get("data").ok_or("backup.data is required")?,
            "backup.data",
        )?;

        let incoming = normalize_snapshot(data)?;
        match mode.trim().to_ascii_lowercase().as_str() {
            "replace" | "restore" | "full" => self.persist(&incoming),
            "merge" => {
                let current = serde_json::to_value(self.load()?).map_err(|e| e.to_string())?;
                let merged = merge_snapshots(&current, &incoming)?;
                self.persist(&merged)
            }
            other => Err(format!(
                "unknown backup import mode: {other} (expected replace or merge)"
            )),
        }
    }
}

/// Fills in fields omitted by older backups, matching `migrateBackup` in TS.
fn normalize_snapshot(data: &Map<String, Value>) -> Result<Value, String> {
    let at = now_iso();
    let mut normalized = data.clone();
    for collection in ENTITY_COLLECTIONS {
        if normalized.get(collection).map_or(true, Value::is_null) {
            normalized.insert(collection.to_owned(), json!([]));
        }
    }
    if normalized.get("profile").map_or(true, Value::is_null) {
        normalized.insert("profile".to_owned(), default_profile(&at));
    }
    if normalized.get("settings").map_or(true, Value::is_null) {
        normalized.insert("settings".to_owned(), default_settings(&at));
    }
    let meta = normalized.entry("meta").or_insert_with(|| json!({}));
    let meta = as_object_mut(meta, "backup.data.meta")?;
    meta.entry("lastBackupAt".to_owned()).or_insert_with(|| json!(""));
    meta.entry("createdAt".to_owned())
        .or_insert_with(|| json!(at.clone()));
    normalized.insert("schemaVersion".to_owned(), json!(SCHEMA_VERSION));
    Ok(Value::Object(normalized))
}

fn updated_at(record: &Value) -> &str {
    record
        .get("updatedAt")
        .and_then(Value::as_str)
        .unwrap_or_default()
}

/// Merge by stable id with the newer `updatedAt` winning (same rule as TS).
fn merge_snapshots(current: &Value, incoming: &Value) -> Result<Value, String> {
    let mut result = as_object(current, "current snapshot")?.clone();
    let remote = as_object(incoming, "incoming snapshot")?;

    for collection in ENTITY_COLLECTIONS {
        let local_rows = result
            .get(collection)
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        let remote_rows = remote
            .get(collection)
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        let mut merged = local_rows;
        for record in remote_rows {
            let id = record.get("id").and_then(Value::as_str).unwrap_or_default();
            match merged.iter().position(|row| row.get("id").and_then(Value::as_str) == Some(id)) {
                Some(index) if updated_at(&record) > updated_at(&merged[index]) => {
                    merged[index] = record;
                }
                Some(_) => {}
                None => merged.push(record),
            }
        }
        result.insert(collection.to_owned(), Value::Array(merged));
    }

    for collection in SINGLETON_COLLECTIONS {
        if let Some(record) = remote.get(collection).filter(|value| value.is_object()) {
            let replace = result
                .get(collection)
                .map_or(true, |local| updated_at(record) > updated_at(local));
            if replace {
                result.insert(collection.to_owned(), record.clone());
            }
        }
    }

    if let Some(remote_meta) = remote.get("meta").and_then(Value::as_object) {
        let meta = result.entry("meta").or_insert_with(|| json!({}));
        let meta = as_object_mut(meta, "snapshot.meta")?;
        for (key, value) in remote_meta {
            meta.insert(key.clone(), value.clone());
        }
    }
    result.insert("schemaVersion".to_owned(), json!(SCHEMA_VERSION));
    Ok(Value::Object(result))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn record(id: &str, updated_at: &str) -> Value {
        json!({
            "id": id,
            "createdAt": "2026-01-01T00:00:00.000Z",
            "updatedAt": updated_at,
            "date": "2026-01-01",
            "status": "present",
            "noteAr": ""
        })
    }

    fn sample_snapshot() -> Value {
        let mut snapshot = default_snapshot("2026-01-01T00:00:00.000Z");
        snapshot["attendance"] = json!([record("att-1", "2026-01-02T00:00:00.000Z")]);
        snapshot
    }

    #[test]
    fn seeds_defaults_on_first_load() {
        let mut db = AppDb::open_in_memory().unwrap();
        let snapshot = db.load().unwrap();
        assert_eq!(snapshot.schema_version, 1);
        assert_eq!(snapshot.profile.unwrap()["id"], "profile-primary");
        assert_eq!(snapshot.settings.unwrap()["id"], "settings-primary");
        assert_eq!(snapshot.goals.len(), 4);
        assert_eq!(snapshot.meta.get("lastBackupAt").unwrap(), "");
        assert!(snapshot.meta.get("createdAt").unwrap().len() > 10);
        assert!(snapshot.attendance.is_empty());
    }

    #[test]
    fn persist_and_load_roundtrip() {
        let mut db = AppDb::open_in_memory().unwrap();
        let snapshot = sample_snapshot();
        db.persist(&snapshot).unwrap();
        let loaded = db.load().unwrap();
        assert_eq!(loaded.attendance.len(), 1);
        assert_eq!(loaded.attendance[0]["id"], "att-1");
        assert_eq!(loaded.goals.len(), 4);
        assert_eq!(loaded.meta.get("createdAt").unwrap(), "2026-01-01T00:00:00.000Z");
        assert_eq!(
            serde_json::to_value(&loaded).unwrap()["settings"]["performance"]["scoring"]["statusPoints"]["present_with_excuse"],
            json!(80)
        );
    }

    #[test]
    fn put_upserts_by_collection_and_id() {
        let mut db = AppDb::open_in_memory().unwrap();
        db.load().unwrap();
        db.put("attendance", &record("att-1", "2026-01-02T00:00:00.000Z"))
            .unwrap();
        db.put(
            "attendance",
            &json!({
                "id": "att-1",
                "createdAt": "2026-01-01T00:00:00.000Z",
                "updatedAt": "2026-01-03T00:00:00.000Z",
                "status": "excused_absence"
            }),
        )
        .unwrap();
        let loaded = db.load().unwrap();
        assert_eq!(loaded.attendance.len(), 1, "upsert must not create a duplicate");
        assert_eq!(loaded.attendance[0]["status"], "excused_absence");
    }

    #[test]
    fn remove_deletes_only_the_requested_record() {
        let mut db = AppDb::open_in_memory().unwrap();
        db.load().unwrap();
        db.put("attendance", &record("att-1", "2026-01-02T00:00:00.000Z"))
            .unwrap();
        db.put("attendance", &record("att-2", "2026-01-02T00:00:00.000Z"))
            .unwrap();
        db.put("sessions", &record("att-1", "2026-01-02T00:00:00.000Z"))
            .unwrap();
        db.remove("attendance", "att-1".to_owned()).unwrap();
        let loaded = db.load().unwrap();
        assert_eq!(loaded.attendance.len(), 1);
        assert_eq!(loaded.attendance[0]["id"], "att-2");
        assert_eq!(loaded.sessions.len(), 1);
    }

    #[test]
    fn meta_is_stored_and_clear_resets_to_defaults() {
        let mut db = AppDb::open_in_memory().unwrap();
        db.persist(&sample_snapshot()).unwrap();
        db.set_meta("lastBackupAt".to_owned(), "2026-02-01T00:00:00.000Z".to_owned())
            .unwrap();
        assert_eq!(
            db.load().unwrap().meta.get("lastBackupAt").unwrap(),
            "2026-02-01T00:00:00.000Z"
        );
        db.clear().unwrap();
        let loaded = db.load().unwrap();
        assert_eq!(loaded.meta.get("lastBackupAt").unwrap(), "");
        assert!(loaded.attendance.is_empty());
        assert_eq!(loaded.goals.len(), 4);
    }

    #[test]
    fn migrations_are_tracked_once() {
        let mut db = AppDb::open_in_memory().unwrap();
        let versions = db
            .conn
            .query_row(
                "SELECT GROUP_CONCAT(version, ',') FROM schema_migrations",
                [],
                |row| row.get::<_, String>(0),
            )
            .unwrap();
        assert_eq!(versions, "1,2");
        db.migrate().unwrap();
        let count: i64 = db
            .conn
            .query_row("SELECT COUNT(*) FROM schema_migrations", [], |row| row.get(0))
            .unwrap();
        assert_eq!(count, 2);
    }

    #[test]
    fn duplicate_ids_are_detected() {
        let mut db = AppDb::open_in_memory().unwrap();
        let mut snapshot = sample_snapshot();
        snapshot["attendance"] = json!([
            record("dup", "2026-01-02T00:00:00.000Z"),
            record("dup", "2026-01-03T00:00:00.000Z")
        ]);
        let error = db.persist(&snapshot).unwrap_err();
        assert!(error.contains("duplicate id dup"), "{error}");
        assert!(db.load().unwrap().attendance.is_empty());

        let mut unknown = sample_snapshot();
        unknown["evil_collection"] = json!([]);
        assert!(db.persist(&unknown).unwrap_err().contains("unknown collection"));
    }

    #[test]
    fn invalid_collections_and_records_are_rejected() {
        assert!(validate_collection("attendance", false).is_ok());
        assert!(validate_collection("profile", false).is_err());
        assert!(validate_collection("profile", true).is_ok());
        assert!(validate_collection("../secrets", true).is_err());

        let mut db = AppDb::open_in_memory().unwrap();
        assert!(db.put("../../etc/passwd", &record("x", "2026-01-01T00:00:00.000Z")).is_err());
        assert!(db.put("attendance", &json!({"id": "", "createdAt": "x", "updatedAt": "x"})).is_err());
        assert!(db.put("attendance", &json!({"id": "x", "createdAt": "not-a-date", "updatedAt": "2026-01-01T00:00:00Z"})).is_err());
        assert!(db.put("attendance", &json!({"id": "x", "updatedAt": "2026-01-01T00:00:00Z"})).is_err());
    }

    #[test]
    fn singleton_put_replaces_previous_value() {
        let mut db = AppDb::open_in_memory().unwrap();
        db.load().unwrap();
        let mut settings = db.load().unwrap().settings.unwrap();
        settings["defaultTarget"] = json!(7);
        settings["updatedAt"] = json!("2026-03-01T00:00:00.000Z");
        db.put_singleton("settings", &settings).unwrap();
        let loaded = db.load().unwrap();
        assert_eq!(loaded.settings.unwrap()["defaultTarget"], 7);
    }

    #[test]
    fn backup_export_import_roundtrip() {
        let mut db = AppDb::open_in_memory().unwrap();
        db.persist(&sample_snapshot()).unwrap();
        let content = db.export_backup().unwrap();
        let backup: Value = serde_json::from_str(&content).unwrap();
        assert_eq!(backup["format"], BACKUP_FORMAT);
        assert_eq!(backup["metadata"]["platform"], "desktop");
        assert_eq!(backup["metadata"]["counts"]["goals"], 4);

        db.clear().unwrap();
        db.import_backup(&content, "replace").unwrap();
        let loaded = db.load().unwrap();
        assert_eq!(loaded.attendance.len(), 1);
        assert_eq!(loaded.goals.len(), 4);
        assert!(db.import_backup(&content, "bogus").is_err());
    }
}

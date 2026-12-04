pub mod commands;
pub mod db;

use db::AppDb;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::Manager;

/// Managed application state: one SQLite connection guarded by a mutex.
pub struct DbState(pub Mutex<AppDb>);

const LEGACY_IDENTIFIER: &str = "com.moopx.qurantracker";
const LEGACY_DATABASE: &str = "moopx-quran-tracker.sqlite";
const DATABASE_FILE: &str = "wird.sqlite";

/// Best-effort location of the previous product's application data directory.
/// This exists only to migrate existing user data; the new app never writes here.
fn legacy_app_data_dir() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        env::var_os("APPDATA").map(|value| PathBuf::from(value).join(LEGACY_IDENTIFIER))
    }
    #[cfg(target_os = "macos")]
    {
        env::var_os("HOME").map(|value| {
            PathBuf::from(value)
                .join("Library")
                .join("Application Support")
                .join(LEGACY_IDENTIFIER)
        })
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        env::var_os("XDG_DATA_HOME")
            .map(PathBuf::from)
            .or_else(|| env::var_os("HOME").map(|value| PathBuf::from(value).join(".local").join("share")))
            .map(|base| base.join(LEGACY_IDENTIFIER))
    }
}

fn copy_missing_entries(source: &Path, target: &Path) -> Result<(), String> {
    if !source.exists() {
        return Ok(());
    }
    fs::create_dir_all(target).map_err(|error| error.to_string())?;
    for entry in fs::read_dir(source).map_err(|error| error.to_string())? {
        let entry = entry.map_err(|error| error.to_string())?;
        let from = entry.path();
        let to = target.join(entry.file_name());
        if to.exists() {
            continue; // Never overwrite data created by the current version.
        }
        let metadata = fs::metadata(&from).map_err(|error| error.to_string())?;
        if metadata.is_dir() {
            copy_missing_entries(&from, &to)?;
        } else {
            fs::copy(&from, &to).map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

/// Copy legacy records into the Wird data directory without overwriting existing data.
fn migrate_legacy_data(target: &Path) -> Result<(), String> {
    let Some(legacy) = legacy_app_data_dir() else {
        return Ok(());
    };
    copy_missing_entries(&legacy, target)?;

    let old_database = legacy.join(LEGACY_DATABASE);
    let new_database = target.join(DATABASE_FILE);
    if old_database.exists() && !new_database.exists() {
        fs::copy(&old_database, &new_database).map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let data_dir = app.path().app_data_dir().map_err(|error| error.to_string())?;
            fs::create_dir_all(&data_dir).map_err(|error| error.to_string())?;
            migrate_legacy_data(&data_dir)?;
            let database = AppDb::open(&data_dir.join(DATABASE_FILE))?;
            app.manage(DbState(Mutex::new(database)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::storage_load,
            commands::storage_persist,
            commands::storage_put,
            commands::storage_put_singleton,
            commands::storage_remove,
            commands::storage_set_meta,
            commands::storage_clear,
            commands::backup_export,
            commands::backup_import,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Wird")
}

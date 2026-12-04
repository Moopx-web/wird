//! Commands exposed to the React adapter via `@tauri-apps/api/core`.
//!
//! Arguments use snake_case because Tauri converts them to camelCase on the
//! JavaScript side (the desktop adapter passes `collection`, `record`, etc.).

use crate::db::{AppDb, AppSnapshot};
use crate::DbState;
use serde_json::Value;
use std::sync::MutexGuard;
use tauri::State;

fn lock<'a>(state: &'a State<'_, DbState>) -> Result<MutexGuard<'a, AppDb>, String> {
    state.inner().0.lock().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn storage_load(state: State<'_, DbState>) -> Result<AppSnapshot, String> {
    lock(&state)?.load()
}

#[tauri::command]
pub fn storage_persist(state: State<'_, DbState>, snapshot: Value) -> Result<(), String> {
    lock(&state)?.persist(&snapshot)
}

#[tauri::command]
pub fn storage_put(
    state: State<'_, DbState>,
    collection: String,
    record: Value,
) -> Result<(), String> {
    lock(&state)?.put(&collection, &record)
}

#[tauri::command]
pub fn storage_put_singleton(
    state: State<'_, DbState>,
    collection: String,
    record: Value,
) -> Result<(), String> {
    lock(&state)?.put_singleton(&collection, &record)
}

#[tauri::command]
pub fn storage_remove(
    state: State<'_, DbState>,
    collection: String,
    id: String,
) -> Result<(), String> {
    lock(&state)?.remove(&collection, id)
}

#[tauri::command]
pub fn storage_set_meta(
    state: State<'_, DbState>,
    key: String,
    value: String,
) -> Result<(), String> {
    lock(&state)?.set_meta(key, value)
}

#[tauri::command]
pub fn storage_clear(state: State<'_, DbState>) -> Result<(), String> {
    lock(&state)?.clear()
}

#[tauri::command]
pub fn backup_export(state: State<'_, DbState>) -> Result<String, String> {
    lock(&state)?.export_backup()
}

#[tauri::command]
pub fn backup_import(
    state: State<'_, DbState>,
    content: String,
    mode: String,
) -> Result<(), String> {
    lock(&state)?.import_backup(&content, &mode)
}

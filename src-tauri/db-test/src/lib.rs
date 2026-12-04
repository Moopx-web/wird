//! Test-only harness: compiles `src/db.rs` directly so the storage layer can be
//! tested on machines without Tauri's GTK/WebKit system libraries.
//!
//! Run with: `cargo test --manifest-path db-test/Cargo.toml`

#[path = "../../src/db.rs"]
pub mod db;

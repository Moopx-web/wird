# Wird — Tauri backend

Rust/Tauri 2 backend for Wird 1.0.0.

- Package/library: `wird` / `wird_lib`
- Identifier: `net.wird.desktop`
- Database: SQLite at the OS application data directory, file `wird.sqlite`
- Commands: `storage_*` for persistence and `backup_*` for backup utilities
- Plugins: notification, shell (external developer website)

## Tests

The standalone SQLite harness runs without GTK/WebKit:

```bash
cargo test --manifest-path db-test/Cargo.toml
```

A full desktop build requires system WebKitGTK/GTK development packages:

```bash
npm run build:desktop
```

## Data migration

On startup, the backend checks the legacy `com.moopx.qurantracker` application data directory and copies missing records into the Wird directory before opening `wird.sqlite`. Existing current-version files are never overwritten.

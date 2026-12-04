# Wird architecture

## One codebase, one released product

Wird is released only as a Tauri 2 desktop application. React renders the interface inside the operating system WebView; Rust owns the SQLite database and native window. No website or PWA is produced.

| Layer | Responsibility |
|---|---|
| `src/shared/domain/*` | Pure domain logic: attendance, portions, curriculum, statistics, goals, backup validation. |
| `src/shared/quran/*` | Generated Quran metadata and lookup helpers. |
| `src/storage/*` | `StorageAdapter` contract, SQLite/Tauri adapter, in-memory adapter for tests. |
| `src/state/store.ts` | Zustand store, autosave, drafts, settings validation, backup/restore. |
| `src/components`, `src/pages` | Reusable Arabic RTL design system and application pages. |
| `src-tauri/src/*` | Native window, SQLite storage, migrations, notification and external-link plugins. |

## Persistence

The frontend never imports SQLite directly. Every mutation goes through `StorageAdapter` and immediately persists a full snapshot through Tauri commands. Status transitions `saving → saved | error` drive the UI indicator. Unsaved forms are stored as drafts.

The Rust backend stores the database at the operating-system application data directory for `net.wird.desktop`, never inside the installation directory. It seeds defaults, tracks schema migrations, validates collections and record ids, and replaces data transactionally.

On first launch, existing data from the previous `com.moopx.qurantracker` data directory is copied into the new location only when no newer file exists. No user records are deleted.

## First-run experience

`App.tsx` shows the onboarding overlay when `meta.onboardingCompleted !== '1'`. The flag lives in the SQLite snapshot, so updates do not reset onboarding. It can be reopened from Settings.

## Backup and restore

`BackupFile` contains a `format`, `metadata`, and a full snapshot. Import flow: parse → validate → preview → explicit replace or merge → migrate → persist. Legacy backup formats are accepted for data preservation.

## Offline

All assets, fonts, Quran metadata, icons, and storage are local. Network access is used only when the user explicitly opens the developer website with the OS handler.

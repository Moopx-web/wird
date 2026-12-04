# Wird transformation checklist — COMPLETED

All items executed directly in the project.

## Identity
- [x] Inspect existing repository before changes.
- [x] Rebranded app to Wird / وِرد across source, metadata, UI, docs, packaging.
- [x] Removed MOOPX product branding everywhere except Developer/About developer identity.
- [x] Established independent Wird visual system (deep green, warm gold, neutral parchment).
- [x] Display version `1.0`, package version `1.0.0`, identifier `net.wird.desktop`.
- [x] Backup filenames: `Wird_Backup_YYYY-MM-DD.json`; legacy `MOOPX_QURAN_BACKUP` accepted.

## Desktop-only architecture
- [x] Removed PWA/service-worker/web manifest/browser storage and web distribution scripts.
- [x] Removed unused browser-only dependencies (`dexie`, `fake-indexeddb`, `vite-plugin-pwa`).
- [x] Kept Tauri embedded WebView architecture and SQLite.
- [x] Added Android target config (`net.wird.desktop`, minVersion 24) and GitHub Actions Android workflow.

## Data
- [x] Preserved SQLite schema, migrations, and records.
- [x] Migrates legacy `com.moopx.qurantracker` data on first launch without overwriting.
- [x] Autosave, backup export/import, restore, and restart persistence verified by tests.

## Quality audit
- [x] TypeScript typecheck: clean.
- [x] Vitest: 61/61 passing.
- [x] Rust SQLite tests: 10/10 passing.
- [x] Page-by-page UI/RTL audit in preview.
- [x] Functional audit: attendance, memorization, revision, statistics, backup all working.
- [x] Cleanup of stale files, imports, dependencies, docs.

## In-app documentation and onboarding
- [x] Developer/About page limited to official developer info + app website link.
- [x] `حول المشروع` page added.
- [x] `دليل الاستخدام` page with 22 chapters added.
- [x] First-run onboarding with 5 steps + reopen option added.
- [x] Project creation date: `2026-12-04` confirmed and normalized on load.

## Packaging
- [x] Real Linux packages built: `wird.deb`, `wird.rpm`, `wird.appimage`.
- [x] Arch `PKGBUILD` and `.pkg.tar.zst` built from real bundle.
- [x] `التسطيب/` directory with Arabic installation guide and compatibility doc.
- [x] GitHub Actions workflow for Windows NSIS and Android APK/AAB added.
- [x] Old branded bundles removed.

## Final validation
- [x] All tests and builds run from cleaned project.
- [x] No MOOPX product branding remains outside developer identity.
- [x] Release validation report written.
- [x] GitHub publishing guide written (`docs/GITHUB_PUBLISH.md`).

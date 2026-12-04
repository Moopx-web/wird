# Release validation — Wird 1.0.0

Date: 2026-12-04

## Verified

- `npm run typecheck`: passed.
- `npm run test`: passed, 61 tests.
- `cargo test --manifest-path src-tauri/db-test/Cargo.toml`: passed, 10 tests.
- `npm run build:desktop`: passed with Rust 1.100.1 and Node 24.22.3.
- Native executable produced: `src-tauri/target/release/wird`.
- Real Tauri bundles produced for deb, rpm, AppImage, and pacman targets.
- `التسطيب/wird.deb` copied from real bundle; metadata verified:
  - `Package: wird`
  - `Version: 1.0.0`
  - `Architecture: amd64`
  - `Depends: libwebkit2gtk-4.1-0, libgtk-3-0`
  - payload contains `usr/bin/wird`, `Wird.desktop`, and `wird` icons.
- `التسطيب/wird.rpm` copied from real bundle.
- `التسطيب/wird.appimage` copied from real bundle and made executable.
- Arch package written from the real deb payload with valid `.PKGINFO`.
- UI preview audit through the embedded Vite development preview:
  - onboarding shown on first launch;
  - all 11 navigation pages rendered after onboarding;
  - no JavaScript console errors;
  - no MOOPX product branding in any page except the Developer/About identity;
  - `دليل الاستخدام` contains 22 chapters;
  - attendance and memorization save flow completed successfully in the preview;
  - layout fills the available desktop viewport and RTL navigation is intact.

## Not verified in this environment

- System-wide installation of `.deb`, `.rpm`, AppImage, or Arch package (no sudo and no target distribution desktops).
- Launching the final native binary inside a graphical desktop session.
- Windows NSIS/MSI installer: not built here; reproducible GitHub Actions workflow is available.
- Package signatures: unsigned, as no signing keys were provided.

## Data integrity notes

- SQLite records and migrations are covered by Rust tests.
- User data is stored in the OS application data directory, not the install directory.
- Legacy `com.moopx.qurantracker` data is copied into the new `net.wird.desktop` directory on first launch without overwriting newer files.
- `WIRD_BACKUP` and legacy `MOOPX_QURAN_BACKUP` files are both accepted on import.

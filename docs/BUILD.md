# Build and distribution — Wird 1.0.0

Wird is a **desktop-only** Tauri 2 application. `npm run build` builds only the embedded frontend consumed by Tauri; it is not a website build.

## Prerequisites

### All platforms
- Node.js 22+ and npm.
- Rust stable and Cargo.

### Linux (Debian / Ubuntu / Linux Mint example)

```bash
sudo apt update
sudo apt install -y \
  build-essential curl wget file pkg-config \
  libglib2.0-dev libgtk-3-dev libwebkit2gtk-4.1-dev \
  libayatana-appindicator3-dev librsvg2-dev libsoup-3.0-dev \
  libssl-dev libxdo-dev patchelf xdg-utils
```

### Windows
Use Windows with the MSVC toolchain and WebView2 runtime. The GitHub Actions workflow builds a NSIS installer on `windows-latest`.

In this environment, tools are available at:

```bash
export PATH="/home/moop/.local/node-v24.22.3-linux-x64/bin:/home/moop/.cargo/bin:$PATH"
```

## Development

```bash
npm ci
npm run typecheck
npm run test
npm run dev:desktop
```

`npm run dev:desktop` starts Vite on `127.0.0.1:1420` **only for the Tauri development window**. The released application does not start a web server and does not open a browser.

## Production build

```bash
npm ci
npm run build:desktop
```

Native output:

```text
src-tauri/target/release/wird
src-tauri/target/release/bundle/
```

## Release packages

`.github/workflows/release.yml` builds:

- Linux: `.deb`, `.rpm`, `.AppImage`
- Windows: NSIS `.exe`

Trigger it from the Actions tab or by pushing a `v*` tag. Artifacts are named `linux-installers` and `windows-installer`.

Final Linux packages are copied into:

```text
التسطيب/
```

See `التسطيب/دليل-التثبيت.md` and `التسطيب/التوافق.md`.

## Data migration

The package identifier changed from `com.moopx.qurantracker` to `net.wird.desktop`. On first launch, Wird copies existing records from the legacy application data directory into the new one without overwriting existing data. The database file is named `wird.sqlite`.

## Backup portability

Backups are exported as `Wird_Backup_YYYY-MM-DD.json`. Both `WIRD_BACKUP` and legacy `MOOPX_QURAN_BACKUP` files are accepted on import.

## Assets

- Quran metadata: `npm run generate:quran`.
- Desktop icons: `python3 src-tauri/icons/generate_icons.py`.
- Fonts in `public/fonts/` are bundled into the embedded WebView and remain offline.

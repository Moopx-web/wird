#!/usr/bin/env bash
# Copy real Tauri-built Linux bundles into the distribution folder.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BUNDLE="$ROOT/src-tauri/target/release/bundle"
OUT="$ROOT/التسطيب"

mkdir -p "$OUT/arch"

DEB="$(find "$BUNDLE/deb" -maxdepth 1 -name '*.deb' -print -quit 2>/dev/null || true)"
RPM="$(find "$BUNDLE/rpm" -maxdepth 1 -name '*.rpm' -print -quit 2>/dev/null || true)"
APPIMAGE="$(find "$BUNDLE/appimage" -maxdepth 1 -name '*.AppImage' -print -quit 2>/dev/null || true)"

[ -n "$DEB" ] || { echo "No .deb bundle found; run npm run build:desktop first." >&2; exit 1; }
[ -n "$RPM" ] || { echo "No .rpm bundle found; run npm run build:desktop first." >&2; exit 1; }
[ -n "$APPIMAGE" ] || { echo "No AppImage bundle found; run npm run build:desktop first." >&2; exit 1; }

cp "$DEB" "$OUT/wird.deb"
cp "$RPM" "$OUT/wird.rpm"
cp "$APPIMAGE" "$OUT/wird.appimage"
chmod +x "$OUT/wird.appimage"

echo "Copied:"
ls -lh "$OUT/wird.deb" "$OUT/wird.rpm" "$OUT/wird.appimage"

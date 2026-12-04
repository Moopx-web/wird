#!/usr/bin/env bash
# Build a valid Arch .pkg.tar.zst from the real Tauri .deb payload.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/التسطيب/arch"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

DEB="$(find "$ROOT/src-tauri/target/release/bundle/deb" -maxdepth 1 -name '*.deb' -print -quit 2>/dev/null || true)"
[ -n "$DEB" ] || { echo "No .deb bundle found; run npm run build:desktop first." >&2; exit 1; }

mkdir -p "$OUT" "$WORK/extract" "$WORK/root"

cd "$WORK/extract"
ar x "$DEB"
DATA="$(find . -maxdepth 1 -name 'data.tar*' -print -quit)"
[ -n "$DATA" ] || { echo "Could not find deb data archive." >&2; exit 1; }
tar -xf "$DATA" -C "$WORK/root"

cd "$WORK/root"
cat > .PKGINFO <<'EOF'
pkgname = wird
pkgver = 1.0.0-1
pkgdesc = Quran Memorization Management Application
url = https://moopx-wird.netlify.app
builddate = 1764842400
packager = MOOPX
size = 1
arch = x86_64
license = MIT
depend = webkit2gtk-4.1
depend = gtk3
backup = etc/wird.conf
EOF

# Remove optional backup entry if no such file is shipped.
sed -i '/^backup = etc\/wird.conf$/d' .PKGINFO

FILE_COUNT="$(find . -type f | wc -l)"
SIZE="$(du -sb . | cut -f1)"
sed -i "s/^size = 1$/size = $SIZE/" .PKGINFO

find . -type d -exec chmod 755 {} +
find . -type f -exec chmod 644 {} +
find "$WORK/root/usr/bin" -type f -exec chmod 755 {} + 2>/dev/null || true

tar --owner=0 --group=0 --numeric-owner --zstd -cf "$OUT/wird-binary.tar.zst" usr
tar --owner=0 --group=0 --numeric-owner --zstd -cf "$OUT/wird-1.0-1-x86_64.pkg.tar.zst" .PKGINFO usr

echo "Arch package written to $OUT/wird-1.0-1-x86_64.pkg.tar.zst ($FILE_COUNT files)"

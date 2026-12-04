#!/usr/bin/env python3
"""Generate the Wird desktop icon set (deep green + warm gold geometric mark).

Uses Pillow for raster PNG/ICO output and writes a standards-compliant ICNS
container from the generated PNGs (ICNS accepts PNG payloads).
"""

from __future__ import annotations

import math
import struct
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
BASE = 1024
BACKGROUND = (15, 30, 26, 255)
PANEL = (21, 56, 46, 255)
GOLD = (216, 185, 120, 255)
SOFT = (168, 184, 176, 255)
DEEP = (10, 24, 20, 255)


def star_points(cx: float, cy: float, outer: float, inner: float, points: int, offset: float = 0.0):
    result = []
    for i in range(points * 2):
        radius = outer if i % 2 == 0 else inner
        angle = math.radians(offset + i * 180 / points)
        result.append((cx + radius * math.cos(angle), cy + radius * math.sin(angle)))
    return result


def make_base(size: int = BASE) -> Image.Image:
    scale = size / BASE
    image = Image.new("RGBA", (size, size), BACKGROUND)
    draw = ImageDraw.Draw(image, "RGBA")

    def s(value: float) -> float:
        return value * scale

    cx = cy = size / 2

    draw.rounded_rectangle(
        [s(44), s(44), s(980), s(980)], radius=s(120), fill=PANEL, outline=GOLD, width=max(1, int(s(6)))
    )
    draw.ellipse([s(104), s(104), s(920), s(920)], outline=GOLD[:3] + (160,), width=max(1, int(s(4))))

    # Two interlocking squares -> eight-pointed Islamic geometric star.
    square = [(cx, s(136)), (s(888), cy), (cx, s(888)), (s(136), cy)]
    rotated = [(s(260), s(260)), (s(764), s(260)), (s(764), s(764)), (s(260), s(764))]
    draw.polygon(square, fill=GOLD)
    draw.polygon(rotated, fill=GOLD)

    # Cut-out center with a smaller star and a quiet inner circle.
    draw.ellipse([s(376), s(376), s(648), s(648)], fill=DEEP)
    draw.polygon(star_points(cx, cy, s(232), s(104), 8, offset=-90), fill=GOLD)
    draw.ellipse([s(468), s(468), s(556), s(556)], fill=DEEP)

    for angle in range(0, 360, 90):
        rad = math.radians(angle)
        px = cx + s(410) * math.cos(rad)
        py = cy + s(410) * math.sin(rad)
        dot = s(20)
        draw.ellipse([px - dot, py - dot, px + dot, py + dot], fill=SOFT)
    return image


def write_pngs(base: Image.Image) -> None:
    base.resize((512, 512), Image.Resampling.LANCZOS).save(HERE / "icon.png")
    base.resize((32, 32), Image.Resampling.LANCZOS).save(HERE / "32x32.png")
    base.resize((128, 128), Image.Resampling.LANCZOS).save(HERE / "128x128.png")
    base.resize((256, 256), Image.Resampling.LANCZOS).save(HERE / "128x128@2x.png")


def write_ico(base: Image.Image) -> None:
    sizes = [(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    base.save(HERE / "icon.ico", format="ICO", sizes=sizes)


def write_icns(base: Image.Image) -> None:
    entries = []
    for size, kind in [(32, b"ic11"), (64, b"ic12"), (128, b"ic07"), (256, b"ic08"), (512, b"ic09")]:
        path = HERE / f"_icns_{size}.png"
        base.resize((size, size), Image.Resampling.LANCZOS).save(path)
        payload = path.read_bytes()
        path.unlink()
        entries.append((kind, payload))

    body = b"".join(kind + struct.pack(">I", len(payload) + 8) + payload for kind, payload in entries)
    (HERE / "icon.icns").write_bytes(b"icns" + struct.pack(">I", len(body) + 8) + body)


if __name__ == "__main__":
    artwork = make_base()
    write_pngs(artwork)
    write_ico(artwork)
    write_icns(artwork)
    print("Wrote Wird icon set")

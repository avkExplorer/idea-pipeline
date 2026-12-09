"""Writes the PNG app icons (the three-bar logo) with the standard library only."""
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
BG = (255, 255, 255)
BARS = [(1, 4, 7, 20, (100, 116, 139)), (10.5, 4, 7, 13, (37, 99, 235)), (20, 4, 7, 8, (22, 163, 74))]


def png(size: int, path: Path) -> None:
    # The logo sits in the middle 62% so a round or squircle mask never clips it.
    scale, off = size * 0.62 / 28, size * 0.19
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            u, v = (x - off) / scale, (y - off) / scale
            rows.extend(next((c for bx, by, w, h, c in BARS if bx <= u < bx + w and by <= v < by + h), BG))

    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b""))


for name, size in (("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)):
    png(size, OUT / name)

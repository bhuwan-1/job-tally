#!/usr/bin/env python3
"""Generate JobTally icons (pure stdlib — no Pillow needed).

Design: cream tally marks (four strokes + a vermillion diagonal strike)
on a deep ink-green rounded square. Rendered 4x supersampled, then
box-downsampled for smooth edges.
"""
import struct, zlib, math, os

INK = (28, 43, 33)        # #1c2b21
CREAM = (244, 238, 224)   # #f4eee0
VERMILLION = (212, 80, 42)  # #d4502a

SS = 4  # supersampling factor


def dist_to_segment(px, py, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    if dx == dy == 0:
        return math.hypot(px - x1, py - y1)
    t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))


def render(size):
    S = size * SS
    r = S * 0.22          # corner radius
    pad = S * 0.18        # mark area inset

    # four tally strokes with slight alternating tilt, plus the strike
    n = 4
    span = S - 2 * pad
    xs = [pad + span * (i + 0.5) / n for i in range(n)]
    stroke_w = S * 0.045
    strike_w = S * 0.05
    top, bot = pad + S * 0.04, S - pad - S * 0.04

    marks = []
    for i, x in enumerate(xs):
        tilt = S * 0.018 * (1 if i % 2 == 0 else -1)
        marks.append((x - tilt, top, x + tilt, bot, stroke_w, CREAM))
    # diagonal strike
    marks.append((pad - S * 0.04, S * 0.62, S - pad + S * 0.04, S * 0.38,
                  strike_w, VERMILLION))

    big = [[None] * S for _ in range(S)]
    for y in range(S):
        for x in range(S):
            # rounded-rect mask
            cx = min(max(x, r), S - r)
            cy = min(max(y, r), S - r)
            if math.hypot(x - cx, y - cy) > r:
                big[y][x] = (0, 0, 0, 0)
                continue
            color = INK
            for (x1, y1, x2, y2, w, c) in marks:
                if dist_to_segment(x + 0.5, y + 0.5, x1, y1, x2, y2) <= w:
                    color = c
                    break
            big[y][x] = (*color, 255)

    # box downsample
    px = []
    for y in range(size):
        row = []
        for x in range(size):
            rs = gs = bs = as_ = 0
            for dy in range(SS):
                for dx in range(SS):
                    pr, pg, pb, pa = big[y * SS + dy][x * SS + dx]
                    rs += pr * pa; gs += pg * pa; bs += pb * pa; as_ += pa
            if as_ == 0:
                row.append((0, 0, 0, 0))
            else:
                row.append((rs // as_, gs // as_, bs // as_, as_ // (SS * SS)))
        px.append(row)
    return px


def write_png(path, px):
    size = len(px)
    raw = b''.join(
        b'\x00' + b''.join(struct.pack('4B', *p) for p in row) for row in px
    )
    def chunk(tag, data):
        c = tag + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c))
    png = (b'\x89PNG\r\n\x1a\n'
           + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
           + chunk(b'IDAT', zlib.compress(raw, 9))
           + chunk(b'IEND', b''))
    with open(path, 'wb') as f:
        f.write(png)


here = os.path.dirname(os.path.abspath(__file__))
for s in (16, 32, 48, 128):
    write_png(os.path.join(here, f'icon{s}.png'), render(s))
    print(f'icon{s}.png')

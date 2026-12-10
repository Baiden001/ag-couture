"""Seamless Dara patchwork wax print, recreated from the product photos.

Blocks sit in rows of varying height, staggered like the real cloth; each block carries a
geometric motif in a lighter or darker tone; dark outlines are printed as a separate,
slightly off-register layer, as on real wax prints. Drawn at 2x and downsampled.
"""
import math
import random
import sys

from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1]
FINAL = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
TILE_CM = 60.0
S = FINAL * 2  # supersampled canvas
PX_PER_CM = S / TILE_CM
rng = random.Random(7)

# Palette sampled from the Dara patchwork photos: (fill, motif lines)
PALETTE = [
    ((32, 150, 170), (140, 214, 222)),   # teal
    ((22, 112, 66), (122, 186, 98)),     # green
    ((176, 70, 38), (238, 148, 92)),     # rust
    ((214, 168, 136), (120, 70, 52)),    # sand / peach
    ((40, 128, 160), (196, 226, 214)),   # blue-teal
    ((196, 92, 48), (250, 196, 140)),    # orange
]
WEIGHTS = [5, 4, 4, 4, 2, 2]
OUTLINE = (24, 22, 26)

base = Image.new("RGB", (S, S), (0, 0, 0))
lines_layer = Image.new("L", (S, S), 0)  # outline mask, composited off-register later


def wrap_paste(target, block, x, y, mask=None):
    w, h = block.size
    for dx in (0, -S, S):
        for dy in (0, -S, S):
            px, py = x + dx, y + dy
            if px + w <= 0 or py + h <= 0 or px >= S or py >= S:
                continue
            target.paste(block, (px, py), mask)


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def motif(draw, w, h, line, kind, thick, fill=None):
    cx, cy = w / 2, h / 2
    if kind == "star" and fill is not None:
        # Filled eight-point star over concentric diamonds, the signature Dara block.
        soft = mix(fill, line, 0.45)
        r = min(w, h) * 0.46
        pts = []
        for a in range(16):
            rr = r if a % 2 == 0 else r * 0.42
            ang = a * math.pi / 8 - math.pi / 2
            pts.append((cx + math.cos(ang) * rr * w / min(w, h), cy + math.sin(ang) * rr * h / min(w, h)))
        draw.polygon(pts, fill=soft, outline=line, width=thick)
    if kind == "star":
        for k in range(1, 6):
            r = min(w, h) * 0.09 * k
            draw.polygon([(cx, cy - r), (cx + r, cy), (cx, cy + r), (cx - r, cy)], outline=line, width=thick)
        for a in range(8):
            ang = a * math.pi / 4
            draw.line([(cx, cy), (cx + math.cos(ang) * w * 0.48, cy + math.sin(ang) * h * 0.48)], fill=line, width=thick)
    elif kind == "lattice":
        step = max(w, h) / rng.choice([5, 6, 7])
        t = -h
        while t < w + h:
            draw.line([(t, 0), (t + h, h)], fill=line, width=thick)
            draw.line([(t + h, 0), (t, h)], fill=line, width=thick)
            t += step
    elif kind == "frames":
        for k in range(1, 5):
            m = k * min(w, h) * 0.09
            draw.rectangle([m, m, w - m, h - m], outline=line, width=thick)
        draw.line([(0, 0), (w, h)], fill=line, width=thick)
        draw.line([(w, 0), (0, h)], fill=line, width=thick)
    elif kind == "chevrons":
        step = h / rng.choice([5, 6, 7])
        y = step / 2
        while y < h + step:
            pts = []
            x = 0
            while x <= w + step:
                pts.append((x, y))
                pts.append((x + step / 2, y - step * 0.6))
                x += step
            draw.line(pts, fill=line, width=thick)
            y += step
    elif kind == "dots":
        step = min(w, h) / rng.choice([6, 7, 8])
        yy = step / 2
        row = 0
        while yy < h:
            xx = step / 2 + (step / 2 if row % 2 else 0)
            while xx < w:
                r = step * 0.18
                draw.ellipse([xx - r, yy - r, xx + r, yy + r], fill=line)
                xx += step
            yy += step
            row += 1
        draw.polygon([(cx, cy - h * 0.38), (cx + w * 0.38, cy), (cx, cy + h * 0.38), (cx - w * 0.38, cy)], outline=line, width=thick)


# Rows that exactly fill the tile height, each with blocks that exactly fill the width.
rows = []
remaining = TILE_CM
while remaining > 0:
    h = rng.uniform(7.5, 11.0)
    if remaining - h < 7.5:
        h = remaining
    rows.append(h)
    remaining -= h

y_cm = 0.0
for row_h in rows:
    widths = []
    left = TILE_CM
    while left > 0:
        w = rng.uniform(8.5, 14.5)
        if left - w < 8.5:
            w = left
        widths.append(w)
        left -= w
    phase = rng.uniform(0, TILE_CM)
    x_cm = phase
    for w_cm in widths:
        fill, line = rng.choices(PALETTE, WEIGHTS)[0]
        bw, bh = int(round(w_cm * PX_PER_CM)), int(round(row_h * PX_PER_CM))
        block = Image.new("RGB", (bw, bh), fill)
        d = ImageDraw.Draw(block)
        kind = rng.choice(["star", "star", "lattice", "frames", "chevrons", "dots"])
        motif(d, bw, bh, line, kind, max(3, int(PX_PER_CM * 0.2)), fill)
        band = int(PX_PER_CM * 0.55)
        d.rectangle([band, band, bw - band, bh - band], outline=mix(fill, line, 0.6), width=max(2, int(PX_PER_CM * 0.1)))
        wrap_paste(base, block, int(round(x_cm * PX_PER_CM)) % S, int(round(y_cm * PX_PER_CM)) % S)
        # Outline: a thick dark border around every block.
        edge = Image.new("L", (bw, bh), 0)
        ImageDraw.Draw(edge).rectangle([0, 0, bw - 1, bh - 1], outline=255, width=int(PX_PER_CM * 0.22))
        wrap_paste(lines_layer, Image.new("L", (bw, bh), 255), int(round(x_cm * PX_PER_CM)) % S, int(round(y_cm * PX_PER_CM)) % S, edge)
        x_cm += w_cm
    y_cm += row_h

# Wax-print character: outlines slightly off-register and soft-edged, colours slightly uneven.
shift = int(PX_PER_CM * 0.08)
lines_layer = lines_layer.transform(lines_layer.size, Image.AFFINE, (1, 0, -shift, 0, 1, -shift)).filter(ImageFilter.GaussianBlur(PX_PER_CM * 0.03))
ink = Image.new("RGB", (S, S), OUTLINE)
base.paste(ink, (0, 0), lines_layer)

noise = Image.effect_noise((S // 8, S // 8), 22).resize((S, S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(PX_PER_CM * 0.4))
base = Image.blend(base, Image.composite(base.point(lambda v: v * 0.9), base, noise), 0.5)

grain = Image.effect_noise((S, S), 40).filter(ImageFilter.GaussianBlur(1.2))
base = Image.composite(base.point(lambda v: v * 0.93), base, grain.point(lambda v: 255 if v > 150 else 0).filter(ImageFilter.GaussianBlur(1.5)))
base = base.point(lambda v: int(v * 0.94 + 6))  # muted, as dyed cotton reads in the photos
base = base.filter(ImageFilter.GaussianBlur(PX_PER_CM * 0.025)).resize((FINAL, FINAL), Image.LANCZOS)
base.save(OUT, quality=86, optimize=True, progressive=True)
print("tile", TILE_CM, "cm ->", OUT, base.size)

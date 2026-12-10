"""Turns the clean print into a wax print: hand-cut line wobble, crackle veins, uneven dye.
Every operation wraps around, so the tile stays seamless. Usage: waxify.py <in> <out>"""
import sys
import numpy as np
from PIL import Image

rng = np.random.default_rng(11)
img = np.asarray(Image.open(sys.argv[1]).convert("RGB"), dtype=np.float32) / 255
N = img.shape[0]
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)

def smooth_noise(cells):
    """Periodic value noise: a random grid, bicubic-ish (smoothstep) interpolated with wrap."""
    g = rng.random((cells, cells)).astype(np.float32)
    u = xx / N * cells; v = yy / N * cells
    i0 = np.floor(u).astype(int); j0 = np.floor(v).astype(int)
    fu = u - i0; fv = v - j0
    fu = fu * fu * (3 - 2 * fu); fv = fv * fv * (3 - 2 * fv)
    i1 = (i0 + 1) % cells; j1 = (j0 + 1) % cells; i0 %= cells; j0 %= cells
    a = g[j0, i0] * (1 - fu) + g[j0, i1] * fu
    b = g[j1, i0] * (1 - fu) + g[j1, i1] * fu
    return a * (1 - fv) + b * fv

def fbm(cells, octaves):
    out = np.zeros((N, N), np.float32); amp = 1; total = 0
    for o in range(octaves):
        out += smooth_noise(cells * 2 ** o) * amp; total += amp; amp *= 0.5
    return out / total

def sample(src, sx, sy):
    sx %= N; sy %= N
    x0 = np.floor(sx).astype(int); y0 = np.floor(sy).astype(int)
    fx = (sx - x0)[..., None]; fy = (sy - y0)[..., None]
    x1 = (x0 + 1) % N; y1 = (y0 + 1) % N
    top = src[y0, x0] * (1 - fx) + src[y0, x1] * fx
    bot = src[y1, x0] * (1 - fx) + src[y1, x1] * fx
    return top * (1 - fy) + bot * fy

# 1. Hand-cut wobble: lines drift a couple of millimetres (2048 px = 60 cm, so ~3.4 px/mm).
amp = N / 600 * 1.8
wx = (fbm(24, 3) - 0.5) * 2 * amp
wy = (fbm(24, 3) - 0.5) * 2 * amp
img = sample(img, xx + wx, yy + wy)

# 2. Crackle: Worley F2-F1 ridges, where wax cracked and dark dye seeped in, in patches.
cells = 46
pts = rng.random((cells, cells, 2)).astype(np.float32)
warp = 1.1  # cells; bends the crack network into meandering veins
u = (xx + (fbm(10, 4) - 0.5) * 2 * warp * N / cells) / N * cells
v = (yy + (fbm(10, 4) - 0.5) * 2 * warp * N / cells) / N * cells
ci = np.floor(u).astype(int); cj = np.floor(v).astype(int)
f1 = np.full((N, N), 9.0, np.float32); f2 = np.full((N, N), 9.0, np.float32)
for dj in (-1, 0, 1):
    for di in (-1, 0, 1):
        ni = ci + di; nj = cj + dj
        p = pts[nj % cells, ni % cells]
        d = np.hypot(ni + p[..., 0] - u, nj + p[..., 1] - v)
        f2 = np.where(d < f1, f1, np.minimum(f2, d)); f1 = np.minimum(f1, d)
edge = f2 - f1
# Wobble the veins too, so they read as cracks, not cells.
vein = np.clip(1 - edge / 0.03, 0, 1) ** 2
patch = np.clip((fbm(6, 3) - 0.42) * 2.6, 0, 1)
vein *= patch * 0.45 * (0.5 + fbm(40, 2))
crack_ink = np.array([0.10, 0.09, 0.16], np.float32)  # indigo-black seep
img = img * (1 - vein[..., None]) + crack_ink * vein[..., None]

# 3. Uneven dye: broad mottling plus fine fibre-level variation.
mottle = (fbm(8, 4) - 0.5) * 0.24 + (fbm(160, 2) - 0.5) * 0.09
img = img * (1 + mottle[..., None])
# Slight warm cast, as cotton yellows the whites a little.
img *= np.array([1.0, 0.985, 0.95], np.float32)

out = Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8))
out.save(sys.argv[2], quality=88, optimize=True, progressive=True)
print("waxified", sys.argv[2], out.size)

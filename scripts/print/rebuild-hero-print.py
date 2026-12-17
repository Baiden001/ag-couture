"""Build a repeat from visible, unoccluded patches of the AG Couture product photograph.

The reference is a photograph of the worn dress, not a flat fabric scan: rectifying its
individual printed cells removes most of the perspective and avoids the buttons, logo,
skin and folds. The arrangement of the repeat is necessarily reconstructed.
Run from the repository root: python scripts/print/rebuild-hero-print.py
"""
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter
import random

ROOT = Path(__file__).resolve().parents[2]
PHOTO = Image.open(ROOT / "public/img/dara-patchwork.jpg").convert("RGB")
SIZE = 1536
RNG = random.Random(18)

# For PIL QUAD, the corners run top-left, bottom-left, bottom-right, top-right.
# Coordinates are from the original 1170 x 1200 product photograph.
CELLS = {
    "cream-diamond": ((604, 867), (604, 983), (666, 984), (665, 867)),
    "cream-triangle": ((550, 874), (549, 923), (596, 922), (596, 867)),
    "cream-lattice": ((534, 1054), (532, 1104), (594, 1104), (595, 1055)),
    "blue-diamond": ((616, 997), (616, 1047), (704, 1048), (704, 998)),
    "blue-lines": ((558, 929), (560, 983), (595, 985), (594, 928)),
    "blue-star": ((600, 619), (600, 663), (696, 671), (695, 619)),
    "green-diamond": ((601, 1055), (601, 1173), (667, 1174), (669, 1055)),
    "green-lattice": ((602, 516), (606, 611), (648, 615), (647, 517)),
    "rust-diamond": ((558, 996), (558, 1048), (609, 1048), (608, 995)),
    "rust-star": ((674, 931), (674, 984), (704, 985), (702, 931)),
    "rust-lattice": ((555, 459), (555, 507), (596, 508), (594, 459)),
}

def patch(name, width, height):
    quad = tuple(value for point in CELLS[name] for value in point)
    im = PHOTO.transform((width, height), Image.Transform.QUAD, quad, Image.Resampling.BICUBIC)
    # Undo a little of the photograph's low contrast, preserving the actual printed motif.
    im = ImageEnhance.Contrast(im).enhance(1.12)
    im = ImageEnhance.Color(im).enhance(1.07)
    im = im.filter(ImageFilter.UnsharpMask(radius=0.85, percent=65, threshold=3))
    if RNG.random() < .5:
        im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    if RNG.random() < .5:
        im = im.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    return im

# Staggered irregular rectangular patches, with the broad black dividers
# visible on the garment. Alternate wide and narrow blocks for the correct scale.
rows = [
    ["blue-lines", ("rust-diamond", "blue-star"), "green-diamond", "cream-diamond", ("blue-diamond", "rust-star"), "cream-triangle"],
    ["cream-lattice", "green-lattice", ("blue-diamond", "rust-lattice"), "cream-triangle", "green-diamond"],
    ["rust-star", "blue-star", "cream-diamond", ("green-lattice", "rust-diamond"), "blue-lines", "cream-lattice"],
    ["green-diamond", ("cream-triangle", "rust-lattice"), "blue-lines", "green-lattice", "blue-diamond"],
    ["blue-diamond", "rust-diamond", ("cream-lattice", "green-diamond"), "blue-star", "rust-star", "cream-triangle"],
]
heights = [300, 305, 260, 355, 316]
assert sum(heights) == SIZE
atlas = Image.new("RGB", (SIZE, SIZE), (22, 20, 24))

def repeat_paste(image, x, y):
    for dx in [-SIZE, 0, SIZE]:
        for dy in [-SIZE, 0, SIZE]:
            atlas.paste(image, (x + dx, y + dy))

y = 0
for i, (names, h) in enumerate(zip(rows, heights)):
    weights = [RNG.uniform(.78, 1.22) for _ in names]
    total = sum(weights)
    widths = [round(SIZE * w / total) for w in weights]
    widths[-1] += SIZE - sum(widths)
    x = [0, 105, 38, 130, 66][i]
    for name, w in zip(names, widths):
        inset = 8 + RNG.randint(-1, 2)
        if isinstance(name, tuple):
            split = round(h * RNG.uniform(.43, .58))
            repeat_paste(patch(name[0], w - 2 * inset, split - 2 * inset), x + inset, y + inset)
            repeat_paste(patch(name[1], w - 2 * inset, h - split - 2 * inset), x + inset, y + split + inset)
        else:
            repeat_paste(patch(name, w - 2 * inset, h - 2 * inset), x + inset, y + inset)
        x += w
    y += h

# Remove the horizontal/vertical atlas origin seam by shifting it into the
# middle of printed cells, not leaving a visible "tile" grid at repeat edges.
offset = 127
shifted = Image.new("RGB", atlas.size)
for dx in [-SIZE, 0]:
    for dy in [-SIZE, 0]:
        shifted.paste(atlas, (offset + dx, offset + dy))
shifted.resize((1024, 1024), Image.Resampling.LANCZOS).save(ROOT / "public/hero/dara-fabric.webp", quality=88, method=6)

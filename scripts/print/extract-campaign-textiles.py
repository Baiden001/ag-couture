"""Extract the actual Ember and Oyoe prints for the cinematic fabric sweeps.

These are unoccluded areas of the original campaign photographs. The browser
uses mirrored repeat wrapping; the resulting repeated arrangement is an
approximation, not a claim that we have an original mill's textile swatch.
Run from the repository root: python scripts/print/extract-campaign-textiles.py
"""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[2]
for source, crop, name in [
    ("dara-duo.jpg", (620, 920, 880, 1070), "ember-fabric"),
    ("oyoe-bubu.jpg", (360, 955, 830, 1160), "oyoe-fabric"),
]:
    image = Image.open(root / "public/img" / source).convert("RGB")
    image.crop(crop).save(root / "public/hero" / (name + ".webp"), quality=94, method=6)

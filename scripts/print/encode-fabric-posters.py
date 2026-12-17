"""Encode the transparent offline render frames for lightweight web delivery."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[2]
for name in ["fabric-poster","ember-poster","oyoe-poster"]:
    Image.open("/tmp/ag-"+name+".png").save(root/"public/hero"/(name+".webp"),quality=89,method=6)

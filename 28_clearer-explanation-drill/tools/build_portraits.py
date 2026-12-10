"""Prepare display-sized portraits from existing artwork (Pillow required)."""
from pathlib import Path
from PIL import Image

assets = Path(__file__).resolve().parents[1] / "src" / "assets"
resampling = getattr(Image, "Resampling", Image)
for name in ("saeki", "mita", "makabe", "orihara", "player"):
    with Image.open(assets / (name + ".png")) as source:
        # Keep the face and shoulders legible in the small conversation icon.
        side = round(source.width * 0.8)
        left = (source.width - side) // 2
        portrait = source.crop((left, 0, left + side, side)).convert("RGBA")
        for size in (88, 176, 264):
            portrait.resize((size, size), resampling.LANCZOS).save(
                assets / (name + "-portrait-" + str(size) + ".png"), optimize=True
            )
print("Built 1x, 2x and 3x portraits for the cast and player.")

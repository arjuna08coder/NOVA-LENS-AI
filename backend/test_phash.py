"""Unit tests for offline perceptual-hash (dHash) scam image matching."""

from __future__ import annotations

import io
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from phash_index import ScamHashIndex  # noqa: E402


def _textured_image(seed_color: tuple[int, int, int], *, size=(128, 128), fmt="PNG") -> bytes:
    im = Image.new("RGB", size, seed_color)
    draw = ImageDraw.Draw(im)
    draw.rectangle([10, 10, size[0] // 2, size[1] - 20], fill=(240, 220, 40))
    draw.ellipse([size[0] // 3, 20, size[0] - 10, size[1] - 10], fill=(30, 50, 200))
    buf = io.BytesIO()
    im.save(buf, format=fmt, quality=70)
    return buf.getvalue()


def test_matches_recompressed_scam_image(tmp_path):
    (tmp_path / "scam").mkdir()
    orig = _textured_image((20, 40, 60), size=(256, 256), fmt="PNG")
    (tmp_path / "scam" / "scam_01.png").write_bytes(orig)
    (tmp_path / "manifest.csv").write_text(
        "filename,label,media_type,language,source,licence,expected\n"
        "scam/scam_01.png,scam,photo,en,test,CC0,CAUTION\n",
        encoding="utf-8",
    )

    idx = ScamHashIndex(str(tmp_path))
    recompressed = _textured_image((20, 40, 60), size=(128, 128), fmt="JPEG")
    match = idx.find_match(recompressed)
    assert match is not None
    assert match.filename == "scam/scam_01.png"
    assert match.similarity >= 0.85


def test_unrelated_image_does_not_match(tmp_path):
    (tmp_path / "scam").mkdir()
    (tmp_path / "scam" / "scam_01.png").write_bytes(_textured_image((20, 40, 60), fmt="PNG"))
    (tmp_path / "manifest.csv").write_text(
        "filename,label,media_type,language,source,licence,expected\n"
        "scam/scam_01.png,scam,photo,en,test,CC0,CAUTION\n",
        encoding="utf-8",
    )

    other = Image.new("RGB", (128, 128), (240, 240, 240))
    draw = ImageDraw.Draw(other)
    draw.rectangle([60, 0, 128, 128], fill=(10, 10, 10))
    buf = io.BytesIO()
    other.save(buf, format="JPEG")

    idx = ScamHashIndex(str(tmp_path))
    assert idx.find_match(buf.getvalue()) is None

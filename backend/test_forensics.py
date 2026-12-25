"""Unit tests for deterministic image metadata & AI-watermark forensics."""

from __future__ import annotations

import io
import os
import sys

from PIL import Image, PngImagePlugin

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from forensics import inspect_image_forensics  # noqa: E402


def _plain_jpeg() -> bytes:
    im = Image.new("RGB", (64, 64), color=(100, 140, 180))
    buf = io.BytesIO()
    im.save(buf, format="JPEG")
    return buf.getvalue()


def test_plain_whatsapp_stripped_jpeg_is_neutral():
    rep = inspect_image_forensics(_plain_jpeg())
    assert rep.ai_metadata_hit is False
    assert rep.c2pa_present is False


def test_detects_sd_png_parameters_metadata():
    im = Image.new("RGB", (64, 64), color=(80, 90, 100))
    meta = PngImagePlugin.PngInfo()
    meta.add_text("parameters", "a portrait photo\nSteps: 30, Sampler: DPM++ 2M, CFG scale: 7")
    buf = io.BytesIO()
    im.save(buf, format="PNG", pnginfo=meta)

    rep = inspect_image_forensics(buf.getvalue())
    assert rep.ai_metadata_hit is True
    assert any("Stable Diffusion" in c for c in rep.clues)


def test_detects_c2pa_trained_algorithmic_media():
    raw = _plain_jpeg() + b"jumb c2pa.claim trainedAlgorithmicMedia"
    rep = inspect_image_forensics(raw)
    assert rep.c2pa_present is True
    assert rep.ai_metadata_hit is True
    assert any("C2PA" in c for c in rep.clues)


def test_detects_gemini_synthid_marker():
    raw = _plain_jpeg() + b"XMP SynthID Google Imagen"
    rep = inspect_image_forensics(raw)
    assert rep.ai_metadata_hit is True
    assert len(rep.clues) >= 1

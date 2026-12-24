"""Deterministic image metadata & AI-watermark forensics.

Inspects raw uploaded bytes BEFORE Pillow re-encodes them (which would strip
EXIF/XMP/PNG text chunks and C2PA manifests).

Signals checked:
- C2PA / Content Credentials manifests (e.g. `trainedAlgorithmicMedia`)
- PNG text chunks (`tEXt`/`iTXt`/`zTXt`) and XMP/ASCII signatures for common
  AI generators (Stable Diffusion, ComfyUI, Midjourney, DALL-E, Firefly,
  Imagen/SynthID, Flux, Sora, Runway, Kling, Meta AI, Ideogram, etc.)
- Authentic camera EXIF (`Make`, `Model`, `ExposureTime`, `FNumber`, `ISO`)

Note: Social apps like WhatsApp strip metadata, so MISSING metadata is neutral
and is NEVER treated as proof of AI generation.
"""

from __future__ import annotations

import io
import re
from dataclasses import dataclass, field
from typing import Optional

from PIL import ExifTags, Image

_AI_MARKERS: list[tuple[str, str]] = [
    (r"trainedalgorithmicmedia", "C2PA Content Credentials mark this media as AI-generated."),
    (r"compositewithtrainedalgorithmicmedia", "C2PA Content Credentials mark this media as edited with AI."),
    (r"synthid", "Embedded metadata references Google SynthID AI watermarking."),
    (r"made\s*with\s*google\s*ai|google\s*imagen|\bimagen\s*[234]?\b", "Embedded metadata references Google Imagen / AI."),
    (r"dall[\s\-·]?e|\bgpt-image\b|\bopenai\b", "Embedded metadata references OpenAI / DALL-E."),
    (r"adobe\s*firefly|\bfirefly\b", "Embedded metadata references Adobe Firefly."),
    (r"\bmidjourney\b", "Embedded metadata references Midjourney."),
    (r"\bcomfyui\b", "Embedded metadata contains a ComfyUI AI workflow."),
    (r"stable\s*diffusion|\bsdxl\b|automatic1111|\binvokeai\b", "Embedded metadata references Stable Diffusion."),
    (r"\bflux\.?1\b|black\s*forest\s*labs", "Embedded metadata references Flux AI."),
    (r"\bideogram\b|\brecraft\b|\bleonardo\.ai\b|\bnovelai\b", "Embedded metadata references an AI image generator."),
    (r"\bsora\b|\brunwayml\b|\bkling\b|\bpika\s*labs\b|\bluma\s*dream|\bveo\s*[23]?\b", "Embedded metadata references an AI video/image tool."),
    (r"imagined\s*with\s*ai|\bmeta\s*ai\b", "Embedded metadata references Meta AI."),
]

_C2PA_BYTES = (b"c2pa", b"c2pa.claim", b"c2pa.assertions", b"jumb")


@dataclass
class ForensicsReport:
    ai_metadata_hit: bool = False
    c2pa_present: bool = False
    camera_make: Optional[str] = None
    camera_model: Optional[str] = None
    software: Optional[str] = None
    clues: list[str] = field(default_factory=list)


def _extract_png_text(raw: bytes) -> str:
    if raw[:8] != b"\x89PNG\r\n\x1a\n":
        return ""
    texts: list[str] = []
    try:
        with Image.open(io.BytesIO(raw)) as im:
            for k, v in (im.info or {}).items():
                if isinstance(v, (str, bytes)):
                    s = v.decode("utf-8", errors="ignore") if isinstance(v, bytes) else v
                    texts.append(f"{k}: {s[:400]}")
    except Exception:
        pass
    return "\n".join(texts)


def _extract_exif_fields(raw: bytes) -> tuple[Optional[str], Optional[str], Optional[str]]:
    make = model = software = None
    try:
        with Image.open(io.BytesIO(raw)) as im:
            exif = im.getexif()
            if not exif:
                return None, None, None
            tag_map = {ExifTags.TAGS.get(k, str(k)): v for k, v in exif.items()}
            raw_make = tag_map.get("Make")
            raw_model = tag_map.get("Model")
            raw_sw = tag_map.get("Software")
            if raw_make:
                make = str(raw_make).strip() or None
            if raw_model:
                model = str(raw_model).strip() or None
            if raw_sw:
                software = str(raw_sw).strip() or None
    except Exception:
        pass
    return make, model, software


def inspect_image_forensics(raw: bytes) -> ForensicsReport:
    """Inspect raw image bytes for C2PA manifests, AI watermarks/metadata, and camera EXIF."""
    report = ForensicsReport()
    if not raw:
        return report

    lower_raw = raw.lower()
    # Scan only bounded metadata chunks (first 256 KB + last 64 KB) + PNG text + EXIF
    probe_bytes = lower_raw[:262144] + (lower_raw[-65536:] if len(lower_raw) > 262144 else b"")

    if any(marker in probe_bytes for marker in _C2PA_BYTES):
        report.c2pa_present = True

    png_text = _extract_png_text(raw)
    make, model, software = _extract_exif_fields(raw)
    report.camera_make = make
    report.camera_model = model
    report.software = software

    searchable = "\n".join(
        [
            probe_bytes.decode("latin-1", errors="ignore"),
            png_text,
            software or "",
            make or "",
            model or "",
        ]
    )

    for pattern, clue in _AI_MARKERS:
        if re.search(pattern, searchable, flags=re.IGNORECASE):
            report.ai_metadata_hit = True
            if clue not in report.clues:
                report.clues.append(clue)

    # Check standard Automatic1111/SD PNG `parameters` key (Steps: ..., Sampler: ...)
    if "parameters:" in png_text.lower() and "steps:" in png_text.lower() and "sampler:" in png_text.lower():
        report.ai_metadata_hit = True
        msg = "Embedded PNG parameters match Stable Diffusion generation settings."
        if msg not in report.clues:
            report.clues.append(msg)

    if report.c2pa_present and not report.ai_metadata_hit:
        report.clues.append("File contains C2PA Content Credentials metadata.")

    if not report.ai_metadata_hit and make and model:
        report.clues.append(f"Camera metadata present ({make} {model}); metadata alone does not prove authenticity.")

    return report

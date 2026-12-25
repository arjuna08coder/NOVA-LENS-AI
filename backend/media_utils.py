"""Media validation and preprocessing (magic-byte sniffing, Pillow, ffmpeg).

All uploaded media is validated by inspecting actual file bytes (not only
extension), resized/transcoded in memory or temporary files, and deleted
immediately after processing.
"""

from __future__ import annotations

import io
import os
import shutil
import subprocess
import tempfile
from typing import Tuple

from PIL import Image, ImageOps


class UnsupportedMediaError(ValueError):
    """Raised when uploaded bytes do not match an allowed media format."""


def detect_kind_from_bytes(data: bytes) -> str | None:
    """Sniff basic container/image type from magic bytes."""
    if not data or len(data) < 12:
        return None
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "audio/wav"
    if data[:4] == b"OggS":
        return "audio/ogg"
    if data[:3] == b"ID3" or (data[0] == 0xFF and (data[1] & 0xE0) == 0xE0):
        return "audio/mpeg"
    if data[:4] == b"fLaC":
        return "audio/flac"
    if data[:4] == b"\x1a\x45\xdf\xa3":
        return "video/webm"
    if data[4:8] == b"ftyp":
        brand = data[8:12].lower()
        if brand in (b"m4a ", b"m4b "):
            return "audio/mp4"
        return "video/mp4"
    if data[:4] == b"RIFF" and data[8:12] == b"AVI ":
        return "video/avi"
    return None


def validate_media_bytes(data: bytes, media_type: str) -> str:
    """Verify real bytes match requested `media_type` (`photo`, `voice`, `video`)."""
    mime = detect_kind_from_bytes(data)
    if not mime:
        raise UnsupportedMediaError("Unrecognised or corrupted media file.")
    if media_type == "photo" and not mime.startswith("image/"):
        raise UnsupportedMediaError(f"Expected an image file, got {mime}.")
    if media_type == "voice" and not (mime.startswith("audio/") or mime == "video/webm" or mime == "video/mp4"):
        raise UnsupportedMediaError(f"Expected an audio file, got {mime}.")
    if media_type == "video" and not mime.startswith("video/"):
        raise UnsupportedMediaError(f"Expected a video file, got {mime}.")
    return mime


def preprocess_image(data: bytes, *, max_side: int = 1024, quality: int = 82) -> bytes:
    """Normalize orientation, resize within max_side, and compress as JPEG."""
    with Image.open(io.BytesIO(data)) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        im.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        im.save(out, format="JPEG", quality=quality, optimize=True)
        return out.getvalue()


def ffmpeg_available() -> bool:
    return shutil.which("ffmpeg") is not None


def convert_audio_to_wav_16k(data: bytes, *, max_seconds: int = 20) -> bytes:
    """Convert any audio (including WhatsApp .opus/.ogg) to 16 kHz mono WAV."""
    if not ffmpeg_available():
        raise RuntimeError("ffmpeg is not installed on the server.")
    with tempfile.TemporaryDirectory() as tmp:
        in_path = os.path.join(tmp, "input.media")
        out_path = os.path.join(tmp, "output.wav")
        with open(in_path, "wb") as f:
            f.write(data)
        cmd = [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            in_path,
            "-t",
            str(max_seconds),
            "-ac",
            "1",
            "-ar",
            "16000",
            "-acodec",
            "pcm_s16le",
            out_path,
        ]
        proc = subprocess.run(cmd, capture_output=True, timeout=15)
        if proc.returncode != 0 or not os.path.exists(out_path):
            raise RuntimeError(f"Audio conversion failed: {proc.stderr.decode(errors='replace')[:200]}")
        with open(out_path, "rb") as f:
            return f.read()


def _probe_duration(path: str) -> float:
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        return 0.0
    proc = subprocess.run(
        [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", path],
        capture_output=True,
        timeout=8,
    )
    if proc.returncode != 0:
        return 0.0
    try:
        return max(0.0, float(proc.stdout.decode().strip()))
    except ValueError:
        return 0.0


def extract_video_frames_and_audio(
    data: bytes,
    *,
    frame_count: int = 8,
    max_audio_seconds: int = 20,
) -> Tuple[list[bytes], bytes | None]:
    """Sample `frame_count` JPEG frames across a video and extract 16 kHz mono WAV audio if present."""
    if not ffmpeg_available():
        raise RuntimeError("ffmpeg is not installed on the server.")
    frames: list[bytes] = []
    audio_wav: bytes | None = None

    with tempfile.TemporaryDirectory() as tmp:
        in_path = os.path.join(tmp, "video.input")
        with open(in_path, "wb") as f:
            f.write(data)

        duration = _probe_duration(in_path)
        if duration > 0.2:
            timestamps = [duration * (i + 0.5) / frame_count for i in range(frame_count)]
        else:
            timestamps = [0.0, 0.5, 1.0, 1.5][:frame_count]

        for idx, ts in enumerate(timestamps):
            frame_path = os.path.join(tmp, f"frame_{idx}.jpg")
            cmd = [
                "ffmpeg",
                "-y",
                "-v",
                "error",
                "-ss",
                f"{ts:.3f}",
                "-i",
                in_path,
                "-frames:v",
                "1",
                "-vf",
                "scale='min(768,iw)':-2",
                "-q:v",
                "5",
                frame_path,
            ]
            proc = subprocess.run(cmd, capture_output=True, timeout=10)
            if proc.returncode == 0 and os.path.exists(frame_path) and os.path.getsize(frame_path) > 0:
                with open(frame_path, "rb") as f:
                    frames.append(preprocess_image(f.read(), max_side=640, quality=76))

        audio_path = os.path.join(tmp, "audio.wav")
        a_cmd = [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            in_path,
            "-vn",
            "-t",
            str(max_audio_seconds),
            "-ac",
            "1",
            "-ar",
            "16000",
            "-acodec",
            "pcm_s16le",
            audio_path,
        ]
        a_proc = subprocess.run(a_cmd, capture_output=True, timeout=12)
        if a_proc.returncode == 0 and os.path.exists(audio_path) and os.path.getsize(audio_path) > 44:
            with open(audio_path, "rb") as f:
                audio_wav = f.read()

    if not frames:
        raise RuntimeError("Could not extract any frames from the video.")
    return frames, audio_wav

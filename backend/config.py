"""Central configuration for the Nova AI Lens backend.

All model IDs, endpoints, thresholds, and optional local model paths live in
environment variables (loaded from `.env` if present). Keys stay server-side.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

try:
    from dotenv import load_dotenv

    _ROOT = Path(__file__).resolve().parent.parent
    load_dotenv(_ROOT / ".env")
    load_dotenv(Path(__file__).resolve().parent / ".env")
except ModuleNotFoundError:  # pragma: no cover
    _ROOT = Path(__file__).resolve().parent.parent


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _parse_json_dict(raw: str, fallback: dict) -> dict:
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else fallback
    except (json.JSONDecodeError, TypeError):
        return fallback


REPO_ROOT = _ROOT

# ── Provider API keys (server-side only) ───────────────────────────────────────
NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY", "").strip()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
SERPAPI_KEY = os.getenv("SERPAPI_KEY", "").strip()
SERPAPI_BASE_URL = os.getenv("SERPAPI_BASE_URL", "https://serpapi.com").strip().rstrip("/")

# ── NVIDIA NIM ─────────────────────────────────────────────────────────────────
NIM_BASE_URL = os.getenv("NIM_BASE_URL", "https://integrate.api.nvidia.com/v1").strip().rstrip("/")
NIM_AUDIO_MODEL = os.getenv("NIM_AUDIO_MODEL", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning").strip()
NIM_IMAGE_MODEL = os.getenv("NIM_IMAGE_MODEL", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning").strip()
NIM_TEXT_MODEL = os.getenv("NIM_TEXT_MODEL", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning").strip()
NIM_MAX_TOKENS = int(os.getenv("NIM_MAX_TOKENS", "512"))
NIM_TEMPERATURE = float(os.getenv("NIM_TEMPERATURE", "0.2"))
NIM_CHAT_KWARGS = _parse_json_dict(
    os.getenv("NIM_CHAT_KWARGS", '{"enable_thinking": false}'),
    {"enable_thinking": False},
)

# ── Google Gemini (AI Studio free tier) ────────────────────────────────────────
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.6-flash").strip()
GEMINI_BASE_URL = os.getenv("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta").strip().rstrip("/")

# ── Groq Whisper STT (free tier) ───────────────────────────────────────────────
GROQ_STT_MODEL = os.getenv("GROQ_STT_MODEL", "whisper-large-v3").strip()
GROQ_BASE_URL = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1").strip().rstrip("/")
GROQ_MAX_AUDIO_BYTES = 25 * 1024 * 1024  # Free-tier Whisper limit

# ── Thresholds ─────────────────────────────────────────────────────────────────
THRESHOLD_CAUTION = float(os.getenv("NIM_THRESHOLD_CAUTION", "0.4"))
THRESHOLD_LIKELY_AI = float(os.getenv("NIM_THRESHOLD_LIKELY_AI", "0.7"))

# ── Timing budget ──────────────────────────────────────────────────────────────
REQUEST_DEADLINE_SECONDS = float(os.getenv("REQUEST_DEADLINE_SECONDS", "25"))

# ── HTTP server ────────────────────────────────────────────────────────────────
HOST = os.getenv("FLASK_HOST", "0.0.0.0")
# PaaS hosts (Render, Railway, Fly.io) inject PORT; honour it first so the
# same app runs in a container as-is. FLASK_PORT remains the local override.
PORT = int(os.getenv("FLASK_PORT", os.getenv("PORT", "8000")))
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_MB", "1024")) * 1024 * 1024
RATE_LIMIT_PER_MIN = int(os.getenv("RATE_LIMIT_PER_MIN", "20"))
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:4173").split(",")
    if o.strip()
]

# ── Evaluation dataset (/eval/*) ───────────────────────────────────────────────
_eval_dir_raw = os.getenv("EVAL_DIR", "eval").strip() or "eval"
EVAL_DIR = str(
    Path(_eval_dir_raw) if Path(_eval_dir_raw).is_absolute() else (REPO_ROOT / _eval_dir_raw).resolve()
)
EVAL_INCLUDE_PRIVATE = _env_bool("EVAL_INCLUDE_PRIVATE", False)

# ── Optional local ONNX fallbacks (no auto-download) ───────────────────────────
AUDIO_ONNX_MODEL = os.getenv("AUDIO_ONNX_MODEL", str(REPO_ROOT / "backend" / "models" / "audio_deepfake_w2v.onnx")).strip()
IMAGE_ONNX_MODEL = os.getenv("IMAGE_ONNX_MODEL", str(REPO_ROOT / "backend" / "models" / "sdxl_detector.onnx")).strip()
IMAGE_ONNX_FAKE_INDEX = int(os.getenv("IMAGE_ONNX_FAKE_INDEX", "1"))
VIDEO_ONNX_MODEL = os.getenv("VIDEO_ONNX_MODEL", str(REPO_ROOT / "backend" / "models" / "deepfake_vit_int8.onnx")).strip()
ONNX_PROVIDERS = [p.strip() for p in os.getenv("ONNX_PROVIDERS", "CPUExecutionProvider").split(",") if p.strip()]

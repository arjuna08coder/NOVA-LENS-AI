"""Central configuration for the Nova AI Lens backend.

The NVIDIA API key is read from the environment (or a `.env` file) and is
never hardcoded. The frontend must NEVER see the key — the browser only ever
talks to this backend, and this backend talks to NVIDIA NIM.
"""

import os
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    load_dotenv(Path(__file__).resolve().parent / ".env")
except ModuleNotFoundError:
    pass


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


# ── NVIDIA NIM ─────────────────────────────────────────────────────────────────
NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY", "").strip()
NIM_BASE_URL = os.getenv("NIM_BASE_URL", "https://integrate.api.nvidia.com/v1").strip()
NIM_AUDIO_MODEL = os.getenv("NIM_AUDIO_MODEL", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning").strip()
NIM_IMAGE_MODEL = os.getenv("NIM_IMAGE_MODEL", "nvidia/nemotron-3.5-super-vl-120b-a12b").strip()
NIM_TEXT_MODEL = os.getenv("NIM_TEXT_MODEL", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning").strip()
NIM_MAX_TOKENS = int(os.getenv("NIM_MAX_TOKENS", "512"))
NIM_TEMPERATURE = float(os.getenv("NIM_TEMPERATURE", "0.2"))
NIM_CHAT_KWARGS = os.getenv("NIM_CHAT_KWARGS", '{"enable_thinking": False}')

# Score thresholds mapping model output onto the app's three-way verdict.
# These are applied to the model's internal probability / score mapping.
THRESHOLD_CAUTION = float(os.getenv("NIM_THRESHOLD_CAUTION", "0.4"))
THRESHOLD_LIKELY_AI = float(os.getenv("NIM_THRESHOLD_LIKELY_AI", "0.7"))


# ── HTTP server ───────────────────────────────────────────────────────────────
HOST = os.getenv("FLASK_HOST", "0.0.0.0")
PORT = int(os.getenv("FLASK_PORT", "8000"))

# The frontend dev server (Vite) origin, allowed to call this API.
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:4173").split(",")
    if o.strip()
]

# Require the key to be present before booting the analysis route.
NIM_KEY_REQUIRED = _env_bool("NIM_KEY_REQUIRED", True)


# ── Evaluation dataset (read-only /eval/* API) ────────────────────────────────
# Folder holding manifest.csv and the real/, fake/, scam/ media folders.
# Relative EVAL_DIR values resolve from the repo root; absolute paths are used
# as-is. Default: <repo>/eval
_REPO_ROOT = Path(__file__).resolve().parent.parent
_eval_dir_raw = os.getenv("EVAL_DIR", "eval").strip() or "eval"
EVAL_DIR = str(
    Path(_eval_dir_raw) if Path(_eval_dir_raw).is_absolute() else (_REPO_ROOT / _eval_dir_raw).resolve()
)
# Rows sourced from the private inbox stay hidden unless this is explicitly on.
EVAL_INCLUDE_PRIVATE = _env_bool("EVAL_INCLUDE_PRIVATE", False)


# ── Local ONNX fallback models ────────────────────────────────────────────────
# Paths to ONNX models used when NIM image calls fail or are unavailable.
# These are bundled with the repo (git-ignored) and can be downloaded from
# Hugging Face using the scripts in scripts/ or provided by the operator.
AUDIO_ONNX_MODEL = os.getenv("AUDIO_ONNX_MODEL", str(_REPO_ROOT / "backend" / "models" / "audio_deepfake_w2v.onnx")).strip()
IMAGE_ONNX_MODEL = os.getenv("IMAGE_ONNX_MODEL", str(_REPO_ROOT / "backend" / "models" / "sdxl_detector.onnx")).strip()

# ONNX provider(s). Set ONNX_PROVIDERS env var e.g. "CPUExecutionProvider,CUDAExecutionProvider"
ONNX_PROVIDERS = os.getenv("ONNX_PROVIDERS", "CPUExecutionProvider").strip().split(",")
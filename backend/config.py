"""Central configuration for the Nova AI Lens backend.

The Resemble API key is read from the environment (or a `.env` file) and is
never hardcoded. The frontend must NEVER see the key — the browser only ever
talks to this backend, and this backend talks to Resemble.
"""

import os
from pathlib import Path

# Load .env if python-dotenv is available and a file exists. This is optional
# sugar: a real deployment can provide RESEMBLE_API_KEY through the process
# environment instead.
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


# ── Resemble ─────────────────────────────────────────────────────────────────
RESEMBLE_API_KEY = os.getenv("RESEMBLE_API_KEY", "").strip()
# Default mirrors the client's own base URL; override only for self-hosted.
RESEMBLE_BASE_URL = os.getenv("RESEMBLE_BASE_URL", "https://app.resemble.ai/api/").strip()

# Which detection pipeline to send to Resemble for each media type. The API
# accepts e.g. "general", "facial", "object" or combinations with "->".
PIPELINE_BY_TYPE = {
    "photo": "general",
    "video": "general",
    "voice": "general",
}
DEFAULT_PIPELINE = os.getenv("RESEMBLE_PIPELINE", "general").strip()

# Polling budget when using the async detect->get flow.
DETECT_MAX_WAIT_SECONDS = int(os.getenv("RESEMBLE_DETECT_MAX_WAIT", "120"))
DETECT_POLL_INTERVAL = int(os.getenv("RESEMBLE_DETECT_POLL_INTERVAL", "3"))

# Score thresholds mapping Resemble's deepfake score (0.0 real .. 1.0 fake)
# onto the app's three-way verdict. Tune if you want to be stricter.
THRESHOLD_CAUTION = float(os.getenv("RESEMBLE_THRESHOLD_CAUTION", "0.4"))
THRESHOLD_LIKELY_AI = float(os.getenv("RESEMBLE_THRESHOLD_LIKELY_AI", "0.7"))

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
RESEMBLE_KEY_REQUIRED = _env_bool("RESEMBLE_KEY_REQUIRED", True)

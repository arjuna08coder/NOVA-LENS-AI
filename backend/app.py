"""Nova AI Lens backend API server.

Routes:
  GET  /health
  POST /analyze
  GET  /eval/summary
  GET  /eval/samples
  GET  /eval/files/<filename>
"""

from __future__ import annotations

import collections
import os
import sys
import threading
import time

_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

from flask import Flask, jsonify, request, send_from_directory  # noqa: E402
from pydantic import ValidationError  # noqa: E402

import config  # noqa: E402
from eval_routes import create_eval_blueprint  # noqa: E402
from forensics import inspect_image_forensics  # noqa: E402
from lens_client import LensError, search_google_lens  # noqa: E402
from media_utils import (  # noqa: E402
    UnsupportedMediaError,
    convert_audio_to_wav_16k,
    extract_video_frames_and_audio,
    preprocess_image,
    validate_media_bytes,
)
from phash_index import ScamHashIndex  # noqa: E402
from providers import (  # noqa: E402
    ProviderError,
    analyze_audio,
    analyze_image,
    analyze_text,
    analyze_url,
    analyze_video,
    available_providers,
)
from schemas import AnalyzeResponse, HealthResponse, JsonAnalyzeRequest  # noqa: E402
from ssrf import UnsafeURLError, validate_public_url  # noqa: E402

_DIST_DIR = str(config.REPO_ROOT / "dist")
app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = config.MAX_UPLOAD_BYTES

_scam_index = ScamHashIndex(config.EVAL_DIR, include_private=config.EVAL_INCLUDE_PRIVATE)


app.register_blueprint(
    create_eval_blueprint(
        eval_dir=config.EVAL_DIR,
        include_private=config.EVAL_INCLUDE_PRIVATE,
    )
)

# Simple in-memory per-IP sliding-window rate limiter.
_rate_lock = threading.Lock()
_rate_hits: dict[str, collections.deque[float]] = collections.defaultdict(collections.deque)


def _check_rate_limit(client_ip: str) -> bool:
    limit = config.RATE_LIMIT_PER_MIN
    if limit <= 0:
        return True
    now = time.monotonic()
    cutoff = now - 60.0
    with _rate_lock:
        q = _rate_hits[client_ip]
        while q and q[0] < cutoff:
            q.popleft()
        if len(q) >= limit:
            return False
        q.append(now)
        return True


def _apply_cors(resp):
    origin = request.headers.get("Origin", "")
    if origin and (origin in config.CORS_ORIGINS or origin in {"http://localhost:8000", "http://127.0.0.1:8000"}):
        resp.headers["Access-Control-Allow-Origin"] = origin
        resp.headers["Vary"] = "Origin"
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, Range"
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        resp.headers["Access-Control-Expose-Headers"] = "Content-Range, Accept-Ranges, Content-Length"
    return resp


@app.after_request
def _after(resp):
    return _apply_cors(resp)


@app.errorhandler(413)
def _too_large(_err):
    return jsonify(error="File is too large. Please upload a file under 1 GB.", code="FILE_TOO_LARGE"), 413


@app.route("/")
def index():
    index_html = os.path.join(_DIST_DIR, "index.html")
    if os.path.isfile(index_html):
        return send_from_directory(_DIST_DIR, "index.html")
    providers = available_providers()
    return jsonify(
        service="Nova AI Lens backend",
        ready=len(providers) > 0,
        providers=providers,
        endpoints=["GET /health", "POST /analyze", "GET /eval/summary", "GET /eval/samples", "GET /eval/files/<path>"],
    )


@app.route("/<path:asset_path>", methods=["GET"])
def spa_fallback(asset_path: str):
    if asset_path.startswith("eval/") or asset_path == "health":
        return jsonify(error="Not found"), 404
    full_path = os.path.join(_DIST_DIR, asset_path)
    if os.path.isfile(full_path):
        return send_from_directory(_DIST_DIR, asset_path)
    # Never return index.html for missing static assets (causes MIME/white-screen errors).
    if asset_path.startswith("assets/") or "." in os.path.basename(asset_path):
        return jsonify(error="Asset not found"), 404
    index_html = os.path.join(_DIST_DIR, "index.html")
    if os.path.isfile(index_html):
        return send_from_directory(_DIST_DIR, "index.html")
    return jsonify(error="Frontend build not found. Run npm run build."), 404


@app.route("/health")
def health():
    providers = available_providers()
    engine = providers[0] if providers else "none"
    model_audit = (
        config.NIM_AUDIO_MODEL
        if "nvidia-nim" in providers
        else (config.GEMINI_MODEL if "gemini" in providers else None)
    )
    payload = HealthResponse(
        ready=len(providers) > 0,
        engine=engine,
        key_present=bool(config.NVIDIA_API_KEY or config.GEMINI_API_KEY),
        providers=providers,
        model_audit=model_audit,
    ).model_dump()
    # Diagnostics: booleans only, never the key values. When ready is false
    # this is the first thing to check: every False means that key was not
    # visible to the running process (missing, or set without a redeploy).
    payload["key_status"] = {
        "nvidia": bool(config.NVIDIA_API_KEY),
        "gemini": bool(config.GEMINI_API_KEY),
        "groq": bool(config.GROQ_API_KEY),
        "serpapi": bool(config.SERPAPI_KEY),
    }
    payload["hint"] = (
        "Set at least NVIDIA_API_KEY or GEMINI_API_KEY on the service, "
        "then REDEPLOY — Render injects env vars at deploy time."
        if not payload["ready"] else None
    )
    return jsonify(payload)


@app.route("/lens", methods=["POST", "OPTIONS"])
def lens_lookup():
    if request.method == "OPTIONS":
        return ("", 204)
    body = request.get_json(silent=True) or {}
    image_url = (body.get("image_url") or body.get("url") or "").strip()
    if not image_url:
        return jsonify(error="Provide a public image_url for Google Lens lookup.", code="BAD_INPUT"), 400
    try:
        result = search_google_lens(
            image_url,
            match_type=(body.get("type") or "all").strip(),
            limit=int(body.get("limit") or 5),
        )
    except UnsafeURLError as exc:
        return jsonify(error=str(exc), code="BLOCKED_URL"), 400
    except LensError as exc:
        return jsonify(error=str(exc), code="LENS_ERROR"), exc.status
    return jsonify(result), 200


# Analyze endpoint
@app.route("/analyze", methods=["POST", "OPTIONS"])
def analyze():
    if request.method == "OPTIONS":
        return ("", 204)

    client_ip = request.headers.get("X-Forwarded-For", request.remote_addr or "unknown").split(",")[0].strip()
    if not _check_rate_limit(client_ip):
        return jsonify(error="Too many checks right now. Please wait a minute and try again.", code="RATE_LIMITED"), 429

    # ── JSON mode: text or url check ──────────────────────────────────────────
    if request.is_json:
        try:
            body = JsonAnalyzeRequest.model_validate(request.get_json(silent=True) or {})
        except ValidationError:
            return jsonify(error="Invalid JSON request body.", code="BAD_INPUT"), 400

        if body.media_type == "text":
            if not body.text or not body.text.strip():
                return jsonify(error="Please paste a message to check.", code="BAD_INPUT"), 400
            try:
                result = analyze_text(body.text.strip(), lang=body.lang)
            except ProviderError as exc:
                return jsonify(error=str(exc), code=exc.code), exc.status
            validated = AnalyzeResponse.model_validate(result)
            return jsonify(validated.model_dump(by_alias=True)), 200

        if body.media_type == "url":
            if not body.url or not body.url.strip():
                return jsonify(error="Please paste a link to check.", code="BAD_INPUT"), 400
            try:
                safe_url = validate_public_url(body.url.strip(), resolve_dns=False)
                # Reject private hostnames/IPs strictly before rule-checking; link is never opened.
                validate_public_url(safe_url, resolve_dns=False)
            except UnsafeURLError as exc:
                return jsonify(error=str(exc), code="BLOCKED_URL"), 400
            result = analyze_url(safe_url, lang=body.lang)
            validated = AnalyzeResponse.model_validate(result)
            return jsonify(validated.model_dump(by_alias=True)), 200

    # ── Multipart mode: photo, voice, or video upload ─────────────────────────
    media_type = (request.form.get("media_type") or "").strip().lower()
    lang = (request.form.get("lang") or "en").strip().lower()
    if lang not in {"en", "ta", "hi"}:
        lang = "en"
    if media_type not in {"photo", "voice", "video"}:
        return jsonify(error="media_type must be photo, voice, or video.", code="BAD_INPUT"), 400

    file = request.files.get("file") if request.files else None
    if file is None:
        return jsonify(error="Please select a file to check.", code="BAD_INPUT"), 400

    raw_bytes = file.read()
    try:
        validate_media_bytes(raw_bytes, media_type)
    except UnsupportedMediaError as exc:
        return jsonify(error=str(exc), code="UNSUPPORTED_MEDIA"), 415

    if not available_providers():
        return jsonify(error="No AI provider is configured on the server.", code="NO_PROVIDER"), 503

    # Submit the media for detection via the new NIM-backed client.
    try:
        if media_type == "photo":
            forensics = inspect_image_forensics(raw_bytes)
            scam_match = _scam_index.find_match(raw_bytes)
            jpeg = preprocess_image(raw_bytes)
            result = analyze_image(jpeg, lang=lang, forensics=forensics, scam_match=scam_match)
        elif media_type == "voice":
            wav = convert_audio_to_wav_16k(raw_bytes)
            result = analyze_audio(wav, lang=lang)
        else:  # video
            frames, audio_wav = extract_video_frames_and_audio(raw_bytes, frame_count=8)
            result = analyze_video(frames, audio_wav, lang=lang)
    except ProviderError as exc:
        return jsonify(error=str(exc), code=exc.code), exc.status
    except Exception:
        return jsonify(error="Could not process this file. Please try another file.", code="NIM_SUBMIT_FAILED"), 502
    finally:
        # Release uploaded buffer reference immediately after analysis.
        raw_bytes = b""

    validated = AnalyzeResponse.model_validate(result)
    return jsonify(validated.model_dump(by_alias=True)), 200


if __name__ == "__main__":
    app.run(host=config.HOST, port=config.PORT, debug=False)

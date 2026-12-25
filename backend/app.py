"""Nova AI Lens backend server.

 Exposes the detection flow to the frontend. The browser uploads media here;
 this process — not the browser — holds the NVIDIA API key and returns a
 verdict shaped for the UI.

 Routes
 ------
 POST /analyze        multipart: file + media_type (or JSON: media_type + url)
 GET  /eval/samples   evaluation dataset list + counts (filters below)
                      ?lang=en|ta|hi&media_type=photo|video|audio&label=real|fake|scam&limit=&offset=>
 GET  /eval/summary   evaluation dataset totals + counts
 GET  /eval/files/<filename>   stream one manifest-listed evaluation file (Range ok)
 GET  /health         { "ready": bool } — is a NIM key configured?
 GET  /              human summary
"""

from __future__ import annotations

import os
import sys

# Make sibling modules importable in both script and package modes.
_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

from flask import Flask, jsonify, request  # noqa: E402

from config import (  # noqa: E402
    CORS_ORIGINS,
    EVAL_DIR,
    HOST,
    NVIDIA_API_KEY,
    NIM_AUDIO_MODEL,
    PORT,
)
from nim_client import configured, detect, verdict_from_detect_response  # noqa: E402

app = Flask(__name__)

# Keep uploaded media reasonable (1 GB ceiling; adjust per hosting/quota).
# Note: NVIDIA NIM has practical payload limits; very large files may timeout.
# Base64 encoding increases size by ~33%; for audio/video, consider trimming/resizing.
app.config["MAX_CONTENT_LENGTH"] = 1024 * 1024 * 1024  # 1 GB

# Read-only evaluation dataset API (/eval/*). Registered before the first
# request; see backend/eval_routes.py and backend/eval_data.py.
from eval_routes import create_eval_blueprint
app.register_blueprint(create_eval_blueprint(eval_dir=EVAL_DIR))


@app.after_request
def add_cors_headers(response):
    origin = request.headers.get("Origin")
    if origin and (origin in CORS_ORIGINS or "*" in CORS_ORIGINS):
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        response.headers["Vary"] = "Origin"
    return response


# Health endpoint
@app.route("/health")
def health():
    return jsonify(
        ready=configured(),
        engine="nvidia-nim",
        model_audit=NIM_AUDIO_MODEL if configured() else None,
        key_present=bool(NVIDIA_API_KEY.strip()),
    )

# Summary endpoint
@app.route("/")
def index():
    return jsonify(
        service="Nova AI Lens Backend",
        ready=configured(),
        engine="nvidia-nim",
        endpoints=[
            "GET /health",
            "POST /analyze",
            "GET /eval/summary",
            "GET /eval/samples",
            "GET /eval/files/<filename>",
        ],
    )


# Analyze endpoint
@app.route("/analyze", methods=["POST", "OPTIONS"])
def analyze():
    if request.method == "OPTIONS":
        return ("", 204)

    media_type = (request.form.get("media_type") or request.args.get("media_type") or "photo").lower()
    file = request.files.get("file") if request.files else None
    url = request.form.get("url") or request.args.get("url") or None

    if file is None and not url:
        return jsonify(error="Provide a file upload ('file') or a public 'url'."), 400

    if not configured():
        return jsonify(error="NVIDIA_API_KEY is not configured on the server."), 503

    # Submit the media for detection via the new NIM-backed client.
    try:
        result = detect(
            file=file,
            file_bytes=None,
            media_type=media_type,
            lang=request.form.get("lang", "en"),
        )
    except Exception as exc:  # network / SDK failure
        return jsonify(error=f"Could not reach NVIDIA NIM: {exc}", code="NIM_UNREACHABLE"), 502

    # result is dict with keys: success, item, error, error_code
    if not result.get("success"):
        # Map known error codes to HTTP responses
        err_code = result.get("error_code", "NIM_SUBMIT_FAILED")
        err_msg = result.get("error", "NVIDIA NIM could not start the detection.")

        if err_code == "CONTENT_SAFETY":
            return jsonify(error="Content safety screening rejected the input.", code="CONTENT_SAFETY"), 400
        if err_code == "NIM_UPSTREAM":
            return jsonify(error="NVIDIA NIM upstream error.", code="NIM_UPSTREAM"), 502
        if err_code == "AUTH_ERROR":
            return jsonify(error="NVIDIA API key invalid or missing.", code="AUTH_ERROR"), 401
        return jsonify(error=err_msg, code=err_code), 502

    # success=True → build the verdict payload
    verdict_payload = verdict_from_detect_response(result, media_type=media_type)
    return jsonify(verdict_payload)


if __name__ == "__main__":
    app.run(host=HOST, port=PORT)
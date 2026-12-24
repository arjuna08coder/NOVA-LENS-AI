"""Nova AI Lens backend server.

Exposes the detection flow to the frontend. The browser uploads media here;
this process — not the browser — holds the Resemble API key and returns a
verdict shaped for the UI.

Routes
------
POST /analyze        multipart: file + media_type (or JSON: media_type + url)
GET  /health         { "ready": bool } — is a Resemble key configured?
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

import config  # noqa: E402
import detector  # noqa: E402
import resemble_client  # noqa: E402

app = Flask(__name__)

# Keep uploaded media small: ~50 MB ceiling (voice notes / short clips / photos).
app.config["MAX_CONTENT_LENGTH"] = 50 * 1024 * 1024


def _cors():
    origin = request.headers.get("Origin", "")
    if origin in config.CORS_ORIGINS:
        app.response_class.headers["Access-Control-Allow-Origin"] = origin
        app.response_class.headers["Access-Control-Allow-Headers"] = "Content-Type"
        app.response_class.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"


@app.before_request
def _apply_cors():
    _cors()


@app.after_request
def _apply_cors_after(resp):
    _cors()
    return resp


@app.route("/")
def index():
    return jsonify(
        service="Nova AI Lens backend",
        ready=resemble_client.configured(),
        endpoints=["POST /analyze", "GET /health"],
    )


@app.route("/health")
def health():
    return jsonify(
        ready=resemble_client.configured(),
        key_present=bool(config.RESEMBLE_API_KEY),
        threshold_caution=config.THRESHOLD_CAUTION,
        threshold_likely_ai=config.THRESHOLD_LIKELY_AI,
    )


@app.route("/analyze", methods=["POST", "OPTIONS"])
def analyze():
    if request.method == "OPTIONS":
        return ("", 204)

    media_type = (request.form.get("media_type") or request.args.get("media_type") or "photo").lower()
    if media_type not in config.PIPELINE_BY_TYPE:
        media_type = "photo"

    file = request.files.get("file") if request.files else None
    url = request.form.get("url") or request.args.get("url") or None

    if file is None and not url:
        return jsonify(error="Provide a file upload ('file') or a public 'url'."), 400

    if not resemble_client.configured():
        return jsonify(error="RESEMBLE_API_KEY is not configured on the server."), 503

    pipeline = config.PIPELINE_BY_TYPE.get(media_type, config.DEFAULT_PIPELINE)

    # Voice notes benefit from audio source tracing; photos/videos use the general pipeline.
    audio_source_tracing = media_type == "voice"

    try:
        if file is not None:
            submit = resemble_client.detect(
                file=file,
                pipeline=pipeline,
                audio_source_tracing=audio_source_tracing,
            )
        else:
            submit = resemble_client.detect(
                url=url,
                pipeline=pipeline,
                audio_source_tracing=audio_source_tracing,
            )
    except Exception as exc:  # network / SDK failure
        return jsonify(error=f"Could not reach Resemble: {exc}"), 502

    # Submit is async; get the UUID then poll to completion.
    detection_uuid = (submit.get("item") or {}).get("uuid") if submit.get("success") else None
    if not detection_uuid:
        return jsonify(
            error=submit.get("error") or submit.get("detail") or "Detection submit failed.",
            raw=submit,
        ), 502

    completed = resemble_client.poll_to_completion(detection_uuid)
    payload = detector.verdict_from_detect_response(
        completed, media_type=media_type, lang=request.form.get("lang", "en")
    )
    return jsonify(payload), 200


if __name__ == "__main__":
    if config.RESEMBLE_KEY_REQUIRED and not config.RESEMBLE_API_KEY:
        print(
            "NOTE: RESEMBLE_API_KEY is not set. /analyze will return 503 until "
            "you add it to .env or the environment."
        )
    app.run(host=config.HOST, port=config.PORT, debug=False)

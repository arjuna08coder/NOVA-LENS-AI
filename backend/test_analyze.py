"""Offline pytest suite for /health and /analyze (all providers mocked)."""

from __future__ import annotations

import io
import json
import os
import sys
from unittest.mock import MagicMock, patch

import pytest
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import app as backend_app  # noqa: E402
import config  # noqa: E402
import providers  # noqa: E402
from ssrf import UnsafeURLError, validate_public_url  # noqa: E402


def _make_jpeg_bytes() -> bytes:
    im = Image.new("RGB", (64, 64), color=(120, 180, 220))
    buf = io.BytesIO()
    im.save(buf, format="JPEG")
    return buf.getvalue()


def _make_wav_bytes() -> bytes:
    import struct

    num_samples = 1600
    data_size = num_samples * 2
    header = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF",
        36 + data_size,
        b"WAVE",
        b"fmt ",
        16,
        1,
        1,
        16000,
        32000,
        2,
        16,
        b"data",
        data_size,
    )
    return header + b"\x00" * data_size


def _mock_resp(status: int, payload: dict | None = None, text: str = "") -> MagicMock:
    m = MagicMock()
    m.status_code = status
    m.text = text or json.dumps(payload or {})
    m.json.return_value = payload or {}
    return m


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setattr(config, "NVIDIA_API_KEY", "nvapi-test-key")
    monkeypatch.setattr(config, "GEMINI_API_KEY", "")
    monkeypatch.setattr(config, "GROQ_API_KEY", "")
    monkeypatch.setattr(config, "RATE_LIMIT_PER_MIN", 200)
    backend_app._rate_hits.clear()
    backend_app.app.config["TESTING"] = True
    return backend_app.app.test_client()


def test_health_reports_providers(client):
    r = client.get("/health")
    assert r.status_code == 200
    data = r.get_json()
    assert data["ready"] is True
    assert data["engine"] == "nvidia-nim"
    assert "nvidia-nim" in data["providers"]
    assert data["model_audit"] == config.NIM_AUDIO_MODEL


def test_cors_header_allowed_origin(client):
    r = client.options("/analyze", headers={"Origin": "http://localhost:5173"})
    assert r.status_code == 204
    assert r.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"


def test_missing_provider_returns_503(client, monkeypatch):
    monkeypatch.setattr(config, "NVIDIA_API_KEY", "")
    monkeypatch.setattr(config, "GEMINI_API_KEY", "")
    monkeypatch.setattr(providers, "ort", None)
    r = client.post(
        "/analyze",
        data={"media_type": "photo", "file": (io.BytesIO(_make_jpeg_bytes()), "a.jpg")},
        content_type="multipart/form-data",
    )
    assert r.status_code == 503
    assert r.get_json()["code"] == "NO_PROVIDER"


def test_bad_inputs_and_unsupported_media(client):
    # Bad media_type
    r = client.post("/analyze", data={"media_type": "pdf"}, content_type="multipart/form-data")
    assert r.status_code == 400
    # Missing file
    r = client.post("/analyze", data={"media_type": "photo"}, content_type="multipart/form-data")
    assert r.status_code == 400
    # Wrong magic bytes masquerading as .jpg
    r = client.post(
        "/analyze",
        data={"media_type": "photo", "file": (io.BytesIO(b"not an image at all"), "fake.jpg")},
        content_type="multipart/form-data",
    )
    assert r.status_code == 415
    assert r.get_json()["code"] == "UNSUPPORTED_MEDIA"


def test_photo_nim_success_and_high_scam_risk_override(client):
    nim_json = {
        "choices": [
            {
                "message": {
                    "content": json.dumps(
                        {
                            "ai_probability": 0.1,
                            "scam_risk": "high",
                            "clues": ["Screenshot asks for your UPI PIN.", "Claims account will be blocked."],
                        }
                    )
                }
            }
        ]
    }
    with patch("providers.requests.post", return_value=_mock_resp(200, nim_json)):
        r = client.post(
            "/analyze",
            data={"media_type": "photo", "lang": "en", "file": (io.BytesIO(_make_jpeg_bytes()), "a.jpg")},
            content_type="multipart/form-data",
        )
    assert r.status_code == 200
    data = r.get_json()
    # High scam_risk must override low ai_probability!
    assert data["verdict"] == "LIKELY_AI"
    assert data["scam_risk"] == "high"
    assert data["_debug"]["ai_probability"] == 0.1
    assert len(data["clues"]) == 2
    assert data["engine"] == "nvidia-nim"


def test_voice_fallback_to_gemini_on_nim_502(client, monkeypatch):
    monkeypatch.setattr(config, "GEMINI_API_KEY", "gem-test-key")
    gemini_json = {
        "candidates": [
            {
                "content": {
                    "parts": [
                        {
                            "text": json.dumps(
                                {
                                    "ai_probability": 0.52,
                                    "scam_risk": "medium",
                                    "clues": ["Voice cadence sounds unusually flat."],
                                }
                            )
                        }
                    ]
                }
            }
        ]
    }

    def fake_post(url, *args, **kwargs):
        if "nvidia" in url:
            return _mock_resp(503, text="upstream down")
        return _mock_resp(200, gemini_json)

    with (
        patch("app.convert_audio_to_wav_16k", return_value=_make_wav_bytes()),
        patch("providers.requests.post", side_effect=fake_post),
    ):
        r = client.post(
            "/analyze",
            data={"media_type": "voice", "lang": "en", "file": (io.BytesIO(_make_wav_bytes()), "v.wav")},
            content_type="multipart/form-data",
        )
    assert r.status_code == 200
    data = r.get_json()
    assert data["verdict"] == "CAUTION"
    assert data["engine"] == "gemini"


def test_error_status_mapping(client, monkeypatch):
    # Disable local ONNX fallback so upstream HTTP error codes are exercised deterministically.
    monkeypatch.setattr(config, "IMAGE_ONNX_MODEL", "__missing_onnx__")
    cases = [
        (422, 422, "NIM_CONTENT_SAFETY"),
        (429, 429, "RATE_LIMITED"),
        (401, 502, "NIM_AUTH_ERROR"),
        (500, 502, "NIM_UPSTREAM"),
        (400, 502, "NIM_SUBMIT_FAILED"),
    ]
    for upstream, expected_http, expected_code in cases:
        with patch("providers.requests.post", return_value=_mock_resp(upstream, text="err")):
            r = client.post(
                "/analyze",
                data={"media_type": "photo", "file": (io.BytesIO(_make_jpeg_bytes()), "a.jpg")},
                content_type="multipart/form-data",
            )
        assert r.status_code == expected_http
        assert r.get_json()["code"] == expected_code


def test_text_scam_check_null_ai_probability(client, monkeypatch):
    monkeypatch.setattr(config, "NVIDIA_API_KEY", "")
    r = client.post(
        "/analyze",
        json={"media_type": "text", "text": "URGENT: Digital arrest warrant! Share OTP and send money via UPI now."},
    )
    assert r.status_code == 200
    data = r.get_json()
    assert data["_debug"]["ai_probability"] is None
    assert data["scam_risk"] == "high"
    assert data["verdict"] == "LIKELY_AI"


def test_url_check_and_blocked_private_urls(client):
    # Suspicious public URL (rule-based, never fetched)
    r = client.post("/analyze", json={"media_type": "url", "url": "http://sbi-kyc-update.xyz/login"})
    assert r.status_code == 200
    data = r.get_json()
    assert data["_debug"]["ai_probability"] is None
    assert data["scam_risk"] == "high"
    assert data["engine"] == "link-rules"

    # Blocked local/private URLs
    for bad in ("http://127.0.0.1/secret", "http://localhost:8000/health", "http://10.0.0.1/admin", "file:///etc/passwd"):
        r = client.post("/analyze", json={"media_type": "url", "url": bad})
        assert r.status_code == 400
        assert r.get_json()["code"] == "BLOCKED_URL"


def test_ssrf_blocks_private_dns_resolution():
    with patch("ssrf.socket.getaddrinfo", return_value=[(2, 1, 6, "", ("192.168.1.5", 80))]):
        with pytest.raises(UnsafeURLError):
            validate_public_url("https://internal.example.com", resolve_dns=True)

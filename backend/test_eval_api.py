"""Offline pytest suite for /eval/* endpoints."""

from __future__ import annotations

import os
import sys

import pytest
from flask import Flask

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from eval_routes import create_eval_blueprint  # noqa: E402


@pytest.fixture()
def eval_app(tmp_path):
    (tmp_path / "real").mkdir()
    (tmp_path / "fake").mkdir()
    (tmp_path / "scam").mkdir()
    (tmp_path / "inbox").mkdir()

    (tmp_path / "real" / "r1.jpg").write_bytes(b"\xff\xd8\xff\xe0" + b"A" * 200)
    (tmp_path / "fake" / "f1.wav").write_bytes(b"RIFF" + b"B" * 300)
    (tmp_path / "scam" / "s1.png").write_bytes(b"\x89PNG\r\n\x1a\n" + b"C" * 150)
    (tmp_path / "inbox" / "secret.wav").write_bytes(b"RIFF" + b"S" * 50)
    (tmp_path / "fake" / "unlisted.wav").write_bytes(b"unlisted")

    manifest = "\n".join(
        [
            "filename,label,media_type,language,source,licence,expected",
            "real/r1.jpg,real,photo,en,test,CC0,REAL",
            "fake/f1.wav,fake,audio,hi,test,CC0,LIKELY_AI",
            "scam/s1.png,scam,photo,ta,test,CC0,CAUTION",
            "inbox/secret.wav,fake,audio,en,private,private,LIKELY_AI",
        ]
    )
    (tmp_path / "manifest.csv").write_text(manifest, encoding="utf-8")

    app = Flask(__name__)
    app.register_blueprint(create_eval_blueprint(eval_dir=str(tmp_path), include_private=False))
    app.config["TESTING"] = True
    return app.test_client()


def test_eval_summary_excludes_private_and_unlisted(eval_app):
    r = eval_app.get("/eval/summary")
    assert r.status_code == 200
    data = r.get_json()
    assert data["total"] == 3
    assert data["counts"]["byLanguage"] == {"en": 1, "hi": 1, "ta": 1}
    assert "inbox" not in data["counts"]["byFolder"]


def test_eval_samples_filtering_and_invalid_query(eval_app):
    r = eval_app.get("/eval/samples?lang=hi&media_type=audio&label=fake")
    assert r.status_code == 200
    data = r.get_json()
    assert data["total"] == 1
    assert data["items"][0]["filename"] == "fake/f1.wav"

    bad = eval_app.get("/eval/samples?lang=fr")
    assert bad.status_code == 400
    assert bad.get_json()["error"] == "INVALID_QUERY"

    bad_limit = eval_app.get("/eval/samples?limit=999")
    assert bad_limit.status_code == 400
    assert bad_limit.get_json()["error"] == "INVALID_QUERY"


def test_eval_files_range_and_security(eval_app):
    # Full fetch
    r = eval_app.get("/eval/files/fake/f1.wav")
    assert r.status_code == 200
    assert r.headers.get("Accept-Ranges") == "bytes"
    assert len(r.data) == 304

    # Partial range fetch
    r = eval_app.get("/eval/files/fake/f1.wav", headers={"Range": "bytes=0-9"})
    assert r.status_code == 206
    assert r.headers.get("Content-Range") == "bytes 0-9/304"
    assert len(r.data) == 10

    # Private inbox blocked
    assert eval_app.get("/eval/files/inbox/secret.wav").status_code == 404
    assert eval_app.get("/eval/files/inbox/secret.wav").get_json()["error"] == "EVAL_FILE_NOT_FOUND"

    # Unlisted blocked
    assert eval_app.get("/eval/files/fake/unlisted.wav").status_code == 404

    # Traversal blocked
    assert eval_app.get("/eval/files/../manifest.csv").status_code == 404

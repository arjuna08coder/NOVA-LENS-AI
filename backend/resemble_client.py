"""Thin wrapper around the Resemble SDK.

This is the ONLY place in the backend that touches Resemble. The API key is
applied once from config; callers get a configured `Resemble` instance and
never handle credentials themselves.
"""

from __future__ import annotations

from typing import IO, Iterable, Union

from resemble import Resemble

try:
    # Script mode: `python backend/app.py` puts backend/ on sys.path.
    import config  # type: ignore
except ModuleNotFoundError:
    # Package mode: imported as `backend.resemble_client`.
    from backend import config  # type: ignore


class ResembleNotConfigured(RuntimeError):
    """Raised when code is asked to call Resemble without an API key."""


def _resolve_key() -> str:
    key = config.RESEMBLE_API_KEY
    if not key:
        raise ResembleNotConfigured(
            "RESEMBLE_API_KEY is not set. Add it to your .env file or export it "
            "in the environment before starting the server."
        )
    return key


def get_resemble() -> Resemble:
    """Return a `Resemble` client configured with the project's API key."""
    Resemble.api_key(_resolve_key())
    if config.RESEMBLE_BASE_URL:
        Resemble.base_url(config.RESEMBLE_BASE_URL)
    return Resemble


def configured() -> bool:
    """True when a key is available (used by /health to report readiness)."""
    return bool(config.RESEMBLE_API_KEY)


FileLike = Union[IO[bytes], Iterable[bytes]]


def secure_upload(file: FileLike, filename: str = "media.bin") -> dict:
    """Upload media via the Secure Upload API; returns a token (or the error)."""
    client = get_resemble()
    # The SDK's secure_upload accepts an open file object; ensure a name is set.
    if hasattr(file, "name") is False and filename:
        try:
            file = _NamedFile(file, filename)
        except Exception:
            pass
    return client.v2.deepfake_detection.secure_upload(file)


def detect(
    *,
    url: str = None,
    file: FileLike = None,
    pipeline: str = None,
    model_types: str = None,
    intelligence: bool = True,
    audio_source_tracing: bool = True,
    zero_retention_mode: bool = True,
    **extra,
) -> dict:
    """Submit media for deepfake detection (async). Returns the submit response."""
    client = get_resemble()
    pipeline = pipeline or config.DEFAULT_PIPELINE
    return client.v2.deepfake_detection.detect(
        url=url,
        file=file,
        pipeline=pipeline,
        model_types=model_types,
        intelligence=intelligence,
        audio_source_tracing=audio_source_tracing,
        zero_retention_mode=zero_retention_mode,
        **extra,
    )


def poll_to_completion(detection_uuid: str) -> dict:
    """Poll `detect/{uuid}` until it reports completed/failed."""
    import time

    client = get_resemble()
    deadline = time.time() + max(1, config.DETECT_MAX_WAIT_SECONDS)
    last = {"success": False, "item": {"status": "pending"}}
    while time.time() < deadline:
        time.sleep(config.DETECT_POLL_INTERVAL)
        last = client.v2.deepfake_detection.get(detection_uuid)
        if not last.get("success"):
            return last
        status = (last.get("item") or {}).get("status")
        if status in {"completed", "failed"}:
            return last
    return last


class _NamedFile:
    """Give a raw file-like object a .name so requests sets the multipart part."""

    def __init__(self, inner, name: str):
        self.inner = inner
        self.name = name

    def __iter__(self):
        return iter(self.inner)

    def read(self, *a):
        return self.inner.read(*a)

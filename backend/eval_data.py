"""Read-only index over the Nova AI Lens evaluation set (``eval/`` folder).

The dataset is described by ``eval/manifest.csv`` with the columns::

    filename,label,media_type,language,source,licence,expected

where ``filename`` is relative to ``eval/`` (for example
``fake/fake_audio_hi_001.wav``). This module has no Flask dependency so it can
be unit-tested on its own; ``eval_routes.py`` exposes it over HTTP.

Nothing here trusts a client-supplied path: a file is only listed or served
when it appears in the manifest and resolves inside the eval directory.
"""

from __future__ import annotations

import csv
import os
import re
import threading
from pathlib import Path
from typing import Any, Dict, Iterable, List, Mapping, Optional, Tuple
from urllib.parse import quote

EVAL_FILE_URL_PREFIX = "/eval/files/"
EVAL_MAX_SERVED_FILE_BYTES = 50 * 1024 * 1024
EVAL_DEFAULT_LIMIT = 100
EVAL_MAX_LIMIT = 500

_CONTENT_TYPES = {
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".aac": "audio/aac",
    ".ogg": "audio/ogg",
    ".opus": "audio/ogg",
    ".flac": "audio/flac",
    ".amr": "audio/amr",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".bmp": "image/bmp",
    ".mp4": "video/mp4",
    ".m4v": "video/mp4",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".mkv": "video/x-matroska",
    ".avi": "video/x-msvideo",
}

_REQUIRED_COLUMNS = (
    "filename",
    "label",
    "media_type",
    "language",
    "source",
    "licence",
    "expected",
)
_SAFE_FILENAME = re.compile(r"^(real|fake|scam)/[A-Za-z0-9][A-Za-z0-9._-]*$")
_PRIVATE_SOURCE = re.compile(r"^user inbox\b", re.IGNORECASE)
_LABELS = {"real", "fake", "scam"}
_MEDIA_TYPES = {"photo", "video", "audio"}
_LANGS = {"en", "ta", "hi"}


def content_type_for(filename: str) -> str:
    """MIME type from the file extension (``application/octet-stream`` fallback)."""
    return _CONTENT_TYPES.get(Path(filename).suffix.lower(), "application/octet-stream")


def _empty_counts() -> Dict[str, Dict[str, int]]:
    return {"byFolder": {}, "byMediaType": {}, "byLanguage": {}}


def _empty_index() -> Dict[str, Any]:
    return {"entries": [], "byFilename": {}, "totalBytes": 0, "counts": _empty_counts()}


def _encode_filename(filename: str) -> str:
    return "/".join(quote(part, safe="") for part in filename.split("/"))


def _parse_int(name: str, raw: Optional[str], default: int, minimum: int, maximum: Optional[int]) -> int:
    if raw is None or str(raw).strip() == "":
        return default
    text = str(raw).strip()
    if not re.fullmatch(r"\d+", text):
        raise ValueError(f"{name}: must be a whole number")
    value = int(text)
    if value < minimum:
        raise ValueError(f"{name}: must be at least {minimum}")
    if maximum is not None and value > maximum:
        raise ValueError(f"{name}: must be at most {maximum}")
    return value


def normalize_query(params: Mapping[str, str]) -> Dict[str, Any]:
    """Validate list filters from query-string values. Raises ``ValueError`` on bad input."""
    lang = (params.get("lang") or "").strip().lower()
    if lang and lang not in _LANGS:
        raise ValueError("lang: must be one of en, ta, hi")

    media_type = (params.get("media_type") or params.get("mediaType") or "").strip().lower()
    if media_type and media_type not in _MEDIA_TYPES:
        raise ValueError("media_type: must be one of photo, video, audio")

    label = (params.get("label") or "").strip().lower()
    if label and label not in _LABELS:
        raise ValueError("label: must be one of real, fake, scam")

    return {
        "lang": lang or None,
        "media_type": media_type or None,
        "label": label or None,
        "limit": _parse_int("limit", params.get("limit"), EVAL_DEFAULT_LIMIT, 1, EVAL_MAX_LIMIT),
        "offset": _parse_int("offset", params.get("offset"), 0, 0, None),
    }


class EvalDataset:
    """Cached view of ``manifest.csv`` that refreshes itself when the file changes."""

    def __init__(self, eval_dir: os.PathLike | str, include_private: bool = False) -> None:
        self.root = Path(eval_dir).resolve()
        self.manifest_path = self.root / "manifest.csv"
        self.include_private = bool(include_private)
        self._lock = threading.Lock()
        self._mtime_ns: Optional[int] = None
        self._index: Dict[str, Any] = _empty_index()

    # -- loading ----------------------------------------------------------
    def _load(self) -> Dict[str, Any]:
        try:
            mtime_ns = self.manifest_path.stat().st_mtime_ns
        except OSError:
            self._mtime_ns = None
            self._index = _empty_index()
            return self._index

        with self._lock:
            if self._mtime_ns == mtime_ns:
                return self._index
            index = self._build()
            self._mtime_ns = mtime_ns
            self._index = index
            return index

    def _build(self) -> Dict[str, Any]:
        index = _empty_index()
        try:
            handle = self.manifest_path.open("r", encoding="utf-8-sig", newline="")
        except OSError:
            return index

        with handle:
            reader = csv.DictReader(handle)
            header = [name.strip().lower() for name in (reader.fieldnames or [])]
            if not header or any(col not in header for col in _REQUIRED_COLUMNS):
                return index

            for raw in reader:
                row = {(key or "").strip().lower(): (value or "") for key, value in raw.items()}
                filename = row.get("filename", "").strip().replace("\\", "/")
                label = row.get("label", "").strip().lower()
                media_type = row.get("media_type", "").strip().lower()
                language = row.get("language", "").strip().lower()
                source = row.get("source", "").strip()
                licence = row.get("licence", "").strip()
                expected = row.get("expected", "").strip()

                if not filename or ".." in filename or not _SAFE_FILENAME.match(filename):
                    continue
                if label not in _LABELS or media_type not in _MEDIA_TYPES or not language or not expected:
                    continue
                if not self.include_private and _PRIVATE_SOURCE.match(source):
                    continue
                if filename in index["byFilename"]:
                    continue

                absolute = (self.root / filename).resolve()
                try:
                    absolute.relative_to(self.root)
                except ValueError:
                    continue

                try:
                    if not absolute.is_file():
                        continue
                    size_bytes = absolute.stat().st_size
                except OSError:
                    continue
                if size_bytes <= 0 or size_bytes > EVAL_MAX_SERVED_FILE_BYTES:
                    continue

                sample = {
                    "id": filename,
                    "filename": filename,
                    "name": absolute.name,
                    "label": label,
                    "mediaType": media_type,
                    "language": language,
                    "expected": expected,
                    "source": source,
                    "licence": licence,
                    "sizeBytes": size_bytes,
                    "fileUrl": EVAL_FILE_URL_PREFIX + _encode_filename(filename),
                }
                index["entries"].append({"sample": sample, "absolutePath": str(absolute)})
                index["byFilename"][filename] = index["entries"][-1]
                index["totalBytes"] += size_bytes

                counts = index["counts"]
                counts["byFolder"][label] = counts["byFolder"].get(label, 0) + 1
                counts["byMediaType"][media_type] = counts["byMediaType"].get(media_type, 0) + 1
                counts["byLanguage"][language] = counts["byLanguage"].get(language, 0) + 1

        return index

    # -- queries ----------------------------------------------------------
    def list_samples(self, params: Optional[Mapping[str, str]] = None) -> Dict[str, Any]:
        """Return ``{total, limit, offset, counts, items}`` for the given filters."""
        query = normalize_query(params or {})
        index = self._load()
        lang, media_type, label = query["lang"], query["media_type"], query["label"]
        limit, offset = query["limit"], query["offset"]

        filtered = [
            entry["sample"]
            for entry in index["entries"]
            if (lang is None or entry["sample"]["language"] == lang)
            and (media_type is None or entry["sample"]["mediaType"] == media_type)
            and (label is None or entry["sample"]["label"] == label)
        ]
        counts = {key: dict(value) for key, value in index["counts"].items()}
        return {
            "total": len(filtered),
            "limit": limit,
            "offset": offset,
            "counts": counts,
            "items": [dict(sample) for sample in filtered[offset : offset + limit]],
        }

    def summary(self) -> Dict[str, Any]:
        """Return ``{total, totalBytes, counts}`` for the whole visible dataset."""
        index = self._load()
        counts = {key: dict(value) for key, value in index["counts"].items()}
        return {"total": len(index["entries"]), "totalBytes": index["totalBytes"], "counts": counts}

    def file_for(self, filename: str) -> Optional[Dict[str, Any]]:
        """Resolve a manifest filename to a servable file, or ``None`` when unknown/absent."""
        normalized = (filename or "").replace("\\", "/").lstrip("/")
        entry = self._load()["byFilename"].get(normalized)
        if entry is None:
            return None
        sample = entry["sample"]
        return {
            "filename": sample["filename"],
            "absolutePath": entry["absolutePath"],
            "sizeBytes": sample["sizeBytes"],
            "contentType": content_type_for(sample["filename"]),
        }

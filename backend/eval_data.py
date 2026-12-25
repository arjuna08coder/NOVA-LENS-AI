"""Evaluation dataset manifest indexer and query validation."""

from __future__ import annotations

import csv
import mimetypes
from pathlib import Path
from typing import Dict, List, Optional, Tuple

ALLOWED_LANGS = {"en", "ta", "hi"}
ALLOWED_MEDIA_TYPES = {"photo", "video", "audio"}
ALLOWED_LABELS = {"real", "fake", "scam"}
MAX_EVAL_FILE_BYTES = 50 * 1024 * 1024


class InvalidQueryError(ValueError):
    """Raised when /eval/samples receives invalid filter or pagination parameters."""


def _is_private(rel_path: str) -> bool:
    norm = rel_path.replace("\\", "/").lstrip("/")
    return norm.startswith("inbox/") or norm.startswith("private/")


def _safe_resolve(eval_root: Path, rel_path: str) -> Optional[Path]:
    if not rel_path or "\x00" in rel_path:
        return None
    norm = rel_path.replace("\\", "/")
    if norm.startswith("/") or ".." in norm.split("/"):
        return None
    root_resolved = eval_root.resolve()
    candidate = (root_resolved / norm).resolve()
    try:
        candidate.relative_to(root_resolved)
    except ValueError:
        return None
    return candidate


def load_manifest_index(eval_dir: str, *, include_private: bool = False) -> Tuple[List[dict], Dict[str, Path]]:
    """Read manifest.csv and return (visible_items, lookup_by_filename)."""
    eval_root = Path(eval_dir)
    manifest_path = eval_root / "manifest.csv"
    if not manifest_path.is_file():
        return [], {}

    items: List[dict] = []
    lookup: Dict[str, Path] = {}

    with manifest_path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rel = (row.get("filename") or "").strip().replace("\\", "/")
            if not rel:
                continue
            if _is_private(rel) and not include_private:
                continue
            resolved = _safe_resolve(eval_root, rel)
            if resolved is None or not resolved.is_file():
                continue
            size = resolved.stat().st_size
            if size > MAX_EVAL_FILE_BYTES:
                continue

            label = (row.get("label") or "").strip().lower()
            media_type = (row.get("media_type") or "").strip().lower()
            language = (row.get("language") or "").strip().lower()

            item = {
                "id": rel,
                "filename": rel,
                "name": Path(rel).name,
                "label": label,
                "mediaType": media_type,
                "language": language,
                "source": (row.get("source") or "").strip(),
                "licence": (row.get("licence") or "").strip(),
                "expected": (row.get("expected") or "").strip(),
                "sizeBytes": size,
                "fileUrl": f"/eval/files/{rel}",
            }
            items.append(item)
            lookup[rel] = resolved

    return items, lookup


def compute_counts(items: List[dict]) -> dict:
    by_folder: Dict[str, int] = {}
    by_media: Dict[str, int] = {}
    by_lang: Dict[str, int] = {}
    for item in items:
        folder = item["filename"].split("/", 1)[0] if "/" in item["filename"] else item["label"]
        by_folder[folder] = by_folder.get(folder, 0) + 1
        mt = item["mediaType"]
        if mt:
            by_media[mt] = by_media.get(mt, 0) + 1
        lg = item["language"]
        if lg:
            by_lang[lg] = by_lang.get(lg, 0) + 1
    return {
        "byFolder": by_folder,
        "byMediaType": by_media,
        "byLanguage": by_lang,
    }


def parse_samples_query(args) -> dict:
    lang = (args.get("lang") or "").strip().lower() or None
    media_type = (args.get("media_type") or args.get("mediaType") or "").strip().lower() or None
    label = (args.get("label") or "").strip().lower() or None

    if lang is not None and lang not in ALLOWED_LANGS:
        raise InvalidQueryError(f"Invalid lang '{lang}'. Allowed: en, ta, hi.")
    if media_type is not None and media_type not in ALLOWED_MEDIA_TYPES:
        raise InvalidQueryError(f"Invalid media_type '{media_type}'. Allowed: photo, video, audio.")
    if label is not None and label not in ALLOWED_LABELS:
        raise InvalidQueryError(f"Invalid label '{label}'. Allowed: real, fake, scam.")

    raw_limit = args.get("limit")
    if raw_limit is None or str(raw_limit).strip() == "":
        limit = 100
    else:
        try:
            limit = int(raw_limit)
        except ValueError as exc:
            raise InvalidQueryError("limit must be an integer between 1 and 500.") from exc
        if limit < 1 or limit > 500:
            raise InvalidQueryError("limit must be between 1 and 500.")

    raw_offset = args.get("offset")
    if raw_offset is None or str(raw_offset).strip() == "":
        offset = 0
    else:
        try:
            offset = int(raw_offset)
        except ValueError as exc:
            raise InvalidQueryError("offset must be a non-negative integer.") from exc
        if offset < 0:
            raise InvalidQueryError("offset must be 0 or greater.")

    return {
        "lang": lang,
        "media_type": media_type,
        "label": label,
        "limit": limit,
        "offset": offset,
    }


def guess_mime(path: Path) -> str:
    mime, _ = mimetypes.guess_type(str(path))
    return mime or "application/octet-stream"

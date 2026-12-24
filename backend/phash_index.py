"""Offline perceptual-hash (dHash) matcher for known scam screenshots/photos.

Uses only Pillow and NumPy (no extra dependencies, no network calls, no
scraping). Compares uploaded photos against manifest-listed `scam` photos in
`eval/` so reused/recompressed WhatsApp scam images are caught instantaneously.
"""

from __future__ import annotations

import io
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import numpy as np
from PIL import Image

from eval_data import load_manifest_index

# Hamming distance out of 64 bits. <= 8 tolerates WhatsApp resize/JPEG recompression.
DEFAULT_MAX_DISTANCE = 8


@dataclass
class ScamMatch:
    filename: str
    distance: int
    similarity: float  # 0.0 - 1.0


def compute_dhash(image_bytes: bytes, hash_size: int = 8) -> Optional[np.ndarray]:
    """Compute a 64-bit difference hash (boolean vector) from image bytes."""
    try:
        with Image.open(io.BytesIO(image_bytes)) as im:
            gray = im.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.BILINEAR)
            arr = np.asarray(gray, dtype=np.int16)
    except Exception:
        return None
    diff = arr[:, 1:] > arr[:, :-1]
    return diff.flatten()


def hamming_distance(a: np.ndarray, b: np.ndarray) -> int:
    return int(np.count_nonzero(a != b))


class ScamHashIndex:
    def __init__(self, eval_dir: str, *, include_private: bool = False):
        self.eval_dir = eval_dir
        self.include_private = include_private
        self._entries: list[tuple[str, np.ndarray]] = []
        self._loaded = False

    def load(self) -> None:
        items, lookup = load_manifest_index(self.eval_dir, include_private=self.include_private)
        entries: list[tuple[str, np.ndarray]] = []
        for item in items:
            if item.get("label") != "scam" or item.get("mediaType") != "photo":
                continue
            path = lookup.get(item["filename"])
            if path is None or not path.is_file():
                continue
            h = compute_dhash(path.read_bytes())
            if h is not None:
                entries.append((item["filename"], h))
        self._entries = entries
        self._loaded = True

    def find_match(self, image_bytes: bytes, *, max_distance: int = DEFAULT_MAX_DISTANCE) -> Optional[ScamMatch]:
        if not self._loaded:
            self.load()
        if not self._entries:
            return None
        query = compute_dhash(image_bytes)
        if query is None:
            return None

        best_name: Optional[str] = None
        best_dist = 999
        for name, ref_hash in self._entries:
            d = hamming_distance(query, ref_hash)
            if d < best_dist:
                best_dist = d
                best_name = name

        if best_name is not None and best_dist <= max_distance:
            sim = max(0.0, min(1.0, 1.0 - (best_dist / 64.0)))
            return ScamMatch(filename=best_name, distance=best_dist, similarity=sim)
        return None


def match_bytes_against_dir(image_bytes: bytes, eval_dir: str, *, max_distance: int = DEFAULT_MAX_DISTANCE) -> Optional[ScamMatch]:
    idx = ScamHashIndex(eval_dir)
    return idx.find_match(image_bytes, max_distance=max_distance)

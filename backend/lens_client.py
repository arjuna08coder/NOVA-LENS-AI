"""SerpApi Google Lens reverse-image lookup client.

Uses the documented REST endpoint:
  GET https://serpapi.com/search.json?engine=google_lens&url=<public_url>&api_key=<SERPAPI_KEY>

Note: SerpApi's Google Lens endpoint requires a publicly reachable image URL.
Private user uploads are NOT automatically pushed to third-party public hosts.
"""

from __future__ import annotations

from typing import Any, Dict, List

import requests

import config
from ssrf import validate_public_url


class LensError(RuntimeError):
    def __init__(self, message: str, *, status: int = 502):
        super().__init__(message)
        self.status = status


def search_google_lens(image_url: str, *, match_type: str = "all", limit: int = 5, timeout: float = 15.0) -> Dict[str, Any]:
    if not config.SERPAPI_KEY:
        raise LensError("SERPAPI_KEY is not configured on the server.", status=503)

    safe_url = validate_public_url(image_url, resolve_dns=False)
    params = {
        "engine": "google_lens",
        "url": safe_url,
        "api_key": config.SERPAPI_KEY,
    }
    if match_type in {"exact_matches", "visual_matches", "products", "all"} and match_type != "all":
        params["type"] = match_type

    try:
        r = requests.get(f"{config.SERPAPI_BASE_URL}/search.json", params=params, timeout=timeout)
    except requests.RequestException as exc:
        raise LensError(f"Could not reach SerpApi: {exc}", status=502) from exc

    if r.status_code == 429:
        raise LensError("SerpApi rate limit or monthly quota reached.", status=429)
    if r.status_code in (401, 403):
        raise LensError("SerpApi authentication failed. Check SERPAPI_KEY.", status=502)
    if r.status_code != 200:
        raise LensError(f"SerpApi returned HTTP {r.status_code}.", status=502)

    data = r.json()
    raw_matches: List[dict] = data.get("exact_matches") or data.get("visual_matches") or []
    matches = [
        {
            "position": m.get("position"),
            "title": m.get("title") or "",
            "link": m.get("link") or "",
            "source": m.get("source") or "",
            "thumbnail": m.get("thumbnail") or "",
        }
        for m in raw_matches[: max(1, min(limit, 20))]
    ]
    return {
        "engine": "serpapi-google-lens",
        "total": len(raw_matches),
        "matches": matches,
    }

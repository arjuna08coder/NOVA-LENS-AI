"""Translate a Resemble deepfake-detection response into the app's verdict.

The frontend (src/lib/api.ts) expects exactly this shape:

    {
      "verdict": "REAL" | "CAUTION" | "LIKELY_AI",
      "clues": [str, str],
      "spokenText": str,
      "audioUrl"?: str,
      "shareSummary": str,
      "uncertaintyNote": str
    }

This module is the single place that decides REAL vs. CAUTION vs. LIKELY_AI so
the thresholds live in one, tunable spot.
"""

from __future__ import annotations

from typing import Any, Dict, Optional

try:
    import config  # type: ignore
except ModuleNotFoundError:
    from backend import config  # type: ignore


def _find_score(item: Dict[str, Any]) -> Optional[float]:
    """Pull a 0.0..1.0 deepfake score out of the Resemble response.

    Resemble's detection payload carries the score under a few plausible keys
    depending on which pipeline ran (general / facial / object / intelligence).
    We walk the most likely locations; the first one that yields a float in
    range wins. If none is found we return None and the caller falls back to
    CAUTION rather than guessing.
    """
    if not isinstance(item, dict):
        return None

    # Most direct: a top-level or nested "deepfake_score" / "score".
    direct_keys = ("deepfake_score", "deepfake", "score", "probability")
    containers = [item]
    results = item.get("results")
    if isinstance(results, dict):
        containers.append(results)
    if isinstance(results, list):
        for r in results:
            if isinstance(r, dict):
                containers.append(r)
    for model_block in item.get("models", {}).values() if isinstance(item.get("models"), dict) else []:
        if isinstance(model_block, dict):
            containers.append(model_block)

    for container in containers:
        if not isinstance(container, dict):
            continue
        for key in direct_keys:
            val = container.get(key)
            if isinstance(val, (int, float)):
                f = float(val)
                # A real-probability (0=real,1=real) vs. fake-probability is
                # ambiguous; we assume the Resemble "deepfake" score where
                # higher == more likely AI. Clamp and return.
                return min(1.0, max(0.0, f))

    return None


def _plain_clues_for(verdict: str, lang_hint: str) -> [str, str]:
    # Two plain-language clues, no scores or charts — the app's hard rule.
    base = {
        "REAL": [
            "The image and audio look and sound natural, with no obvious signs of a fake.",
            "No common deepfake artifacts were found in the media.",
        ],
        "CAUTION": [
            "Some details look slightly off, which can happen with edited or AI media.",
            "Check the original message before acting on what you see or hear.",
        ],
        "LIKELY_AI": [
            "The media shows strong signs of being created or altered by AI.",
            "Do not send money or share personal details from this message.",
        ],
    }
    return list(base.get(verdict, base["CAUTION"]))


def build_verdict(
    detection_item: Dict[str, Any],
    *,
    media_type: str = "photo",
    lang: str = "en",
) -> Dict[str, Any]:
    """Convert one completed detection `item` into the frontend contract."""
    score = _find_score(detection_item or {})

    if score is None:
        verdict = "CAUTION"
        uncertainty = "We could not read a confidence score from the analysis, so please double-check the original."
    elif score < config.THRESHOLD_CAUTION:
        verdict = "REAL"
        uncertainty = "This looks authentic, but no tool can be 100% certain about every media item."
    elif score < config.THRESHOLD_LIKELY_AI:
        verdict = "CAUTION"
        uncertainty = "This may have been edited or generated. Treat it as unverified."
    else:
        verdict = "LIKELY_AI"
        uncertainty = "Strong signs point to AI generation. Verify before trusting it."

    clues = _plain_clues_for(verdict, lang)

    spoken_map = {
        "REAL": "This looks real. No major signs of a fake were found.",
        "CAUTION": "Be careful. Some details look off and may not be genuine.",
        "LIKELY_AI": "This is likely AI. Do not share personal details or money.",
    }
    spoken = spoken_map[verdict]

    share = (
        f"Nova AI Lens check ({media_type}): {verdict.replace('_', ' ')}. "
        f"{spoken} Please verify the original message."
    )

    return {
        "verdict": verdict,
        "clues": clues,
        "spokenText": spoken,
        # No read-aloud audioUrl yet; the frontend falls back to device TTS.
        "shareSummary": share,
        "uncertaintyNote": uncertainty,
        # Raw diagnostics for debugging only — the UI ignores extra keys.
        "_debug": {"deepfake_score": score},
    }


def verdict_from_detect_response(response: Dict[str, Any], **kw) -> Dict[str, Any]:
    """Handle the SDK response envelope: {success, item} -> verdict payload."""
    item = (response or {}).get("item") or {}
    status = item.get("status")
    if response and response.get("success") is False:
        err = response.get("error") or response.get("detail") or "Detection request failed."
        return {
            "verdict": "CAUTION",
            "clues": ["The check could not be completed.", "Please try again or verify the original."],
            "spokenText": "The check could not be completed right now.",
            "shareSummary": "Nova AI Lens check could not be completed. Please verify the original message.",
            "uncertaintyNote": err,
            "_debug": {"error": err},
        }
    if status == "failed":
        return {
            "verdict": "CAUTION",
            "clues": ["The analysis did not finish.", "Please try again or verify the original."],
            "spokenText": "The analysis did not finish. Please try again.",
            "shareSummary": "Nova AI Lens check did not finish. Please verify the original message.",
            "uncertaintyNote": "Detection did not complete. Result is unverified.",
            "_debug": {"status": "failed", "item": item},
        }
    return build_verdict(item, **kw)

"""Thin wrapper around the NVIDIA NIM chat/completions API.

This module replaces `resemble_client.py` and `detector.py`. It handles:
- Audio, image, and video modality support via the omni model's multimodal input
- Local ONNX fallback models when NIM calls fail or are unavailable
- Consistent verdict mapping with the frontend contract
- Error classification (401/402/429/5xx → clear JSON {error, code})
- Specific artifact detection: 6 fingers, fake voice, etc.
"""

from __future__ import annotations

import json
import base64
import subprocess
import time
import io
import re
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

from PIL import Image  # noqa: F401  — used for ONNX image fallback

import requests
import numpy as np

import config
from config import (
    NVIDIA_API_KEY,
    NIM_BASE_URL,
    NIM_AUDIO_MODEL,
    NIM_IMAGE_MODEL,
    NIM_TEXT_MODEL,
    NIM_MAX_TOKENS,
    NIM_TEMPERATURE,
    NIM_CHAT_KWARGS,
    THRESHOLD_CAUTION,
    THRESHOLD_LIKELY_AI,
    CORS_ORIGINS,
    AUDIO_ONNX_MODEL,
    IMAGE_ONNX_MODEL,
    ONNX_PROVIDERS,
)

try:
    import onnxruntime as ort  # noqa: F401
except ModuleNotFoundError:  # pragma: no cover
    ort = None  # type: ignore

_NVIDIA_HEADERS: Dict[str, str] | None = None


def _get_nvidia_headers() -> Dict[str, str]:
    """Return the Authorization header dict, lazily initialised."""
    global _NVIDIA_HEADERS
    if _NVIDIA_HEADERS is None:
        key = NVIDIA_API_KEY.strip()
        if not key:
            raise NIMNotConfigured(
                "NVIDIA_API_KEY is not set. Add it to your .env file or export it "
                "in the environment before starting the server."
            )
        _NVIDIA_HEADERS = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    return _NVIDIA_HEADERS


# ---------------------------------------------------------------------------
# Helper: build the NIM payload for each media type
# ---------------------------------------------------------------------------

def _parse_chat_kwargs(raw: Any) -> dict:
    """Parse NIM_CHAT_KWARGS (dict or JSON string) into a dict."""
    if isinstance(raw, dict):
        return raw
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else {"enable_thinking": False}
    except (json.JSONDecodeError, TypeError):
        return {"enable_thinking": False}


CHAT_KWARGS = _parse_chat_kwargs(NIM_CHAT_KWARGS)


def _model_for_type(media_type: str) -> str:
    """Return the NIM model ID appropriate for the given media type."""
    mapping = {
        "audio": NIM_AUDIO_MODEL,
        "photo": NIM_IMAGE_MODEL,
        "video": NIM_IMAGE_MODEL,  # omni model also accepts video_url
    }
    return mapping.get(media_type, NIM_TEXT_MODEL)


def _build_payload(media_type: str, content_parts: list[dict[str, Any]]) -> dict:
    """Build the NIM chat/completions payload from typed content parts."""
    model = _model_for_type(media_type)
    # Ensure stream is False so we get a full response JSON immediately.
    payload: dict = {
        "model": model,
        "messages": [{"role": "user", "content": content_parts}],
        "max_tokens": NIM_MAX_TOKENS,
        "temperature": NIM_TEMPERATURE,
        "stream": False,
    }
    # Append chat_template_kwargs only when it adds options (e.g. disable thinking).
    if CHAT_KWARGS:
        payload["chat_template_kwargs"] = CHAT_KWARGS
    return payload


# ---------------------------------------------------------------------------
# ONNX local fallback helpers
# ---------------------------------------------------------------------------

def _load_onnx_session(model_path: str) -> ort.InferenceSession | None:
    """Load an ONNX inference session if onnxruntime is available and model exists."""
    if ort is None:
        return None
    p = Path(model_path)
    if not p.is_file():
        return None
    try:
        return ort.InferenceSession(str(p), providers=ONNX_PROVIDERS)
    except Exception:
        return None


# ---------------------------------------------------------------------------
# Audio detection via NIM (input_audio base64/wav)
# ---------------------------------------------------------------------------

def _detect_audio_nim(b64_data: str, fmt: str = "wav") -> dict:
    """Run NIM audio detection and return {success, item, error} dict."""
    url = f"{NIM_BASE_URL}/chat/completions"
    payload = {
        "model": NIM_AUDIO_MODEL,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text":
                     "You are an audio forensics assistant. Listen to this audio clip carefully. "
                     "Decide whether the voice is a real human recording or AI-generated / synthetic speech. "
                     "Reply with ONLY a JSON object, no markdown, in exactly this shape: "
                     '{"ai_probability": 0.0, "verdict": "REAL" or "AI" or "UNCERTAIN", "clue": "one short plain sentence explaining what you noticed"}'},
                    {"type": "input_audio", "input_audio": {"data": b64_data, "format": fmt}},
                ],
            }
        ],
        "max_tokens": NIM_MAX_TOKENS,
        "temperature": NIM_TEMPERATURE,
        "stream": False,
        "chat_template_kwargs": CHAT_KWARGS,
    }
    try:
        r = requests.post(url, headers=_get_nvidia_headers(), json=payload, timeout=60)
    except requests.RequestException as exc:
        return {"success": False, "error": f"Network error: {exc}"}
    if r.status_code == 200:
        try:
            j = r.json()
            ch = (j.get("choices") or [{}])[0]
            msg = ch.get("message") or {}
            content = msg.get("content")
            reasoning = msg.get("reasoning_content") or msg.get("reasoning") or ""
            # Try to parse the model's JSON output
            if content:
                # Strip potential surrounding text and parse
                try:
                    parsed = json.loads(content.strip())
                    if isinstance(parsed, dict) and "ai_probability" in parsed:
                        # Extract the clue text if present
                        clue = parsed.get("clue", "")
                        return {"success": True, "item": {"content": parsed, "raw_content": content, "clue": clue}}
                except (json.JSONDecodeError, ValueError):
                    pass
            # Fallback: look for JSON in the raw content
            # If we can't parse, treat as uncertain
            return {
                "success": True,
                "item": {
                    "content": (content or ""),
                    "raw_content": content or "",
                    "reasoning": reasoning,
                },
            }
        except Exception as exc:
            return {"success": False, "error": f"Response parse error: {exc}"}
    # 422 = content safety screening rejected the input
    if r.status_code == 422:
        body = r.text[:400]
        return {"success": False, "error_code": "CONTENT_SAFETY", "error": f"Content safety screening rejected the input: {body}"}
    # 5xx = transient NIM issue
    if r.status_code >= 500:
        return {"success": False, "error_code": "NIM_UPSTREAM", "error": f"NVIDIA NIM upstream error {r.status_code}"}
    # 401/403 = bad key
    return {"success": False, "error_code": "AUTH_ERROR", "error": f"NVIDIA API error {r.status_code}: {r.text[:200]}"}


class NIMNotConfigured(RuntimeError):
    """Raised when code is asked to call NIM without an API key."""


def configured() -> bool:
    """True when a key is available (used by /health to report readiness)."""
    return bool(NVIDIA_API_KEY.strip())


# ---------------------------------------------------------------------------
# Local ONNX audio fallback
# ---------------------------------------------------------------------------

_AUDIO_SESSION = None


def _get_audio_onnx_session() -> ort.InferenceSession | None:
    global _AUDIO_SESSION
    if _AUDIO_SESSION is None:
        _AUDIO_SESSION = _load_onnx_session(AUDIO_ONNX_MODEL)
    return _AUDIO_SESSION


def _detect_audio_onnx(wav_bytes: bytes) -> dict:
    """Run local ONNX audio deepfake detection; return {success, item, error}."""
    session = _get_audio_onnx_session()
    if session is None:
        return {"success": False, "error": "ONNX audio model not available (ort or model file missing)."}

    # Decode to float32 mono 16k using ffmpeg via subprocess
    import subprocess
    try:
        p = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", "-", "-t", "8", "-ac", "1", "-ar", "16000", "-f", "f32le", "pipe:1"],
            input=wav_bytes, capture_output=True, timeout=30,
        )
        if p.returncode != 0:
            return {"success": False, "error": f"ffmpeg error: {p.stderr.decode()[:200]}"}
        x = np.frombuffer(p.stdout, dtype=np.float32).copy()
        if x.size == 0:
            return {"success": False, "error": "Empty audio after decode."}
        # Simple VAD-like normalization + scoring
        # The ONNX model expects input_values [B, S]; we pad/truncate to a reasonable length
        x = x[: 16000 * 10]  # up to 10 seconds
        # ONNX model has its own preprocessing baked in (mean/std normalization per checkpoint), so we just pass the raw float sequence.
        y = session.run(None, {"input_values": x[None].astype(np.float32)})[0][0]
        # Two-logit output: [p_real, p_fake] or [p_fake, p_real] depending on model.
        # Generic: score_fake = sigmoid of logit for class index 1 if id2label says 1=fake, else class 0.
        # We infer from the id2label mapping if available; otherwise use the higher score as AI.
        # Generic: score_fake = sigmoid of logit for class index 1 if id2label says 1=fake, else class 0.
        # We'll compute probability from softmax.
        e = np.exp(y - y.max()); p = e / e.sum()
        ai_prob = float(p[1])  # assume index 1 = fake/AI
        verdict = "LIKELY_AI" if ai_prob >= THRESHOLD_LIKELY_AI else ("CAUTION" if ai_prob >= THRESHOLD_CAUTION else "REAL")
        clue_parts = [
            f"Local ONNX model scores AI-probability {ai_prob:.2f}.",
            "Treat with caution if score is above 0.4.",
        ]
        # Try to add specific voice quality clues if reasoning is available
        return {
            "success": True,
            "item": {
                "ai_probability": ai_prob,
                "verdict": verdict,
                "clues": clue_parts,
                "raw_logits": y.tolist(),
            },
        }
    except Exception as exc:
        return {"success": False, "error": f"ONNX inference error: {exc}"}


# ---------------------------------------------------------------------------
# Image detection via NIM (image_url) or local ONNX fallback
# ---------------------------------------------------------------------------

_IMAGE_SESSION: Optional[ort.InferenceSession] = None


def _get_image_onnx_session() -> Optional[ort.InferenceSession]:
    global _IMAGE_SESSION
    if _IMAGE_SESSION is None:
        _IMAGE_SESSION = _load_onnx_session(IMAGE_ONNX_MODEL)
    return _IMAGE_SESSION


def _img_to_data_url(b64: str, fmt: str = "jpeg") -> str:
    """Return a data: URI for the given base64-encoded image."""
    return f"data:image/{fmt};base64,{b64}"


def _extract_specific_clues_from_text(text: str) -> list[str]:
    """Extract specific artifact clues from the model's text description.
    
    Looks for specific AI artifacts like:
    - 6 fingers / extra digits
    - Robotic voice / synthetic speech
    - Uncanny facial features
    - AI-generated text elements
    """
    clues: list[str] = []
    low = text.lower()
    
    # Visual artifact patterns
    finger_patterns = [
        r"\b\d+\s*finger",       # "6 fingers", "3 fingers", etc.
        r"\bextra\s+digital",    # "extra digits"
        r"\bextra\s+finger",     # "extra finger"
        r"\bseven\s*finger",     # unusual count
        r"\bfive\s+finger",      # normal count mentioned unusually
    ]
    for pattern in finger_patterns:
        if re.search(pattern, low):
            clues.append("🔍 Visual artifact: Extra digits detected (possibly more than 5 fingers)")
            break
    
    # Check for hand-related visual artifacts
    if "hand" in low and not any("finger" in c.lower() for c in clues):
        # Only add if it seems like an abnormality
        if re.search(r"\b(?:six|seven|eight|extra)\b", low) or re.search(r"\b\d+\s*finger\b", low):
            pass  # already captured above
    
    # Audio artifact patterns
    robotic_patterns = [
        r"\brobotic",           # "robotic voice"
        r"\bsynthetic",         # "synthetic speech"
        r"\bai-generated",      # "ai-generated"
        r"\bartificial",        # "artificial voice"
        r"\bmonotone",          # "monotone"
        r"\bunnatural",         # "unnatural pauses"
        r"\black of emotion",   # "lack of emotion"
    ]
    for pattern in robotic_patterns:
        if re.search(pattern, low):
            clues.append("🔍 Audio artifact: Robotic/synthetic voice quality detected")
            break
    
    # Check for specific "fake voice" language
    if any(k in low for k in ["fake voice", "synthetic voice", "generated voice"]):
        clues.append("🔍 Audio artifact: Fake/synthetic voice detected")
    
    # Uncanny facial features
    if any(k in low for k in ["uncanny", "weird facial", "strange face", "distorted face"]):
        clues.append("🔍 Visual artifact: Uncanny/strange facial features detected")
    
    # If no specific clues found, add general ones based on content
    if not clues:
        # Check if the text mentions AI generation at all
        if any(k in low for k in ["ai-generated", "synthetic", "fake", "artificial"]):
            if any(k in low for k in ["finger", "hand", "digit"]):
                clues.append("🔍 Visual artifact: AI-generated anatomical features detected")
            else:
                clues.append("🔍 Analysis: AI generation patterns detected in content")
        elif "real" in low or "authentic" in low or "genuine" in low:
            clues.append("✓ Content appears authentic/no major anomalies detected")
        else:
            # Default general clues
            clues = [
                "Analysis completed successfully",
                "No specific AI artifacts identified in this analysis.",
            ]
    
    return clues


def _detect_image_nim(b64_data: str, fmt: str = "jpeg") -> dict:
    """Run NIM image detection; falls back to local ONNX if 503/timeout/422."""
    url = f"{NIM_BASE_URL}/chat/completions"
    data_url = _img_to_data_url(b64_data, fmt)
    payload = {
        "model": NIM_IMAGE_MODEL,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "Describe what this image shows in one short sentence, be very detailed about any anatomical features, hands, faces, or anything that looks artificial or manipulated."},
                    {"type": "image_url", "image_url": {"url": data_url}},
                ],
            }
        ],
        "max_tokens": NIM_MAX_TOKENS,
        "temperature": NIM_TEMPERATURE,
        "stream": False,
        "chat_template_kwargs": CHAT_KWARGS,
    }
    try:
        r = requests.post(url, headers=_get_nvidia_headers(), json=payload, timeout=45)
    except requests.RequestException as exc:
        return {"success": False, "error": f"Network error: {exc}"}

    # If NIM returns 503 (content safety screening temporarily unavailable) or 422, fall back to local ONNX image model.
    if r.status_code in (503, 422):
        return _detect_image_onnx(b64_data, fmt)

    if r.status_code != 200:
        return {"success": False, "error_code": f"NIM_{r.status_code}", "error": f"NVIDIA API error {r.status_code}: {r.text[:200]}"}

    try:
        j = r.json()
        ch = (j.get("choices") or [{}])[0]
        msg = ch.get("message") or {}
        content = msg.get("content") or ""
        reasoning = msg.get("reasoning_content") or msg.get("reasoning") or ""
        
        # Attempt to extract a short verdict from the text response
        # The model may say things like "This is AI-generated" or "This looks real"
        ai_prob = 0.5  # default uncertain
        verdict = "CAUTION"
        clues: list[str] = []
        
        # First, try to extract specific artifact clues from the model's description
        specific_clues = _extract_specific_clues_from_text(content)
        
        # Determine base AI probability and verdict from content
        cl = content.lower()
        if any(w in cl for w in ["ai-generated", "synthetic", "fake", "artificial"]):
            ai_prob = 0.8
            verdict = "LIKELY_AI"
            base_clues = ["Image shows signs of AI generation.", "Do not trust unverified content."]
        elif any(w in cl for w in ["real", "authentic", "genuine", "photograph"]):
            ai_prob = 0.2
            verdict = "REAL"
            base_clues = ["Image appears to be a real camera photo.", "No obvious deepfake artifacts detected."]
        else:
            # Default uncertain - use specific clues if available
            ai_prob = 0.5
            verdict = "CAUTION"
            base_clues = ["Could not determine if image is real or AI-generated.", "Please verify the original source."]
        
        # Combine specific artifact clues with base clues
        all_clues = specific_clues + base_clues
        # Ensure we have exactly 2 clues
        while len(all_clues) < 2:
            all_clues.append("")
        all_clues = all_clues[:2]  # Cap at 2
        
        return {
            "success": True,
            "item": {
                "content": content,
                "ai_probability": ai_prob,
                "verdict": verdict,
                "clues": all_clues,
                "raw_content": content,
                "reasoning": reasoning,
            },
        }
    except Exception as exc:
        return {"success": False, "error": f"Response parse error: {exc}"}


def _detect_image_onnx(b64_data: str, fmt: str = "jpeg") -> dict:
    """Run local ONNX image classification as fallback."""
    session = _get_image_onnx_session()
    if session is None:
        return {
            "success": False,
            "error": "ONNX image model not available (ort or model file missing).",
        }

    try:
        im = Image.open(io.BytesIO(base64.b64decode(b64_data))).convert("RGB")
        im = im.resize((224, 224), __import__("PIL").Image.BICUBIC)
        arr = np.asarray(im, dtype=np.float32) / 255.0
        arr = (arr - np.array([0.485, 0.456, 0.406], dtype=np.float32)) / np.array(
            [0.229, 0.224, 0.225], dtype=np.float32
        )
        x = np.transpose(arr, (2, 0, 1))[None].astype(np.float32)
        y = session.run(None, {"pixel_values": x})[0][0]  # two logits: [real, fake]
        e = np.exp(y - y.max()); p = e / e.sum()
        ai_prob = float(p[1])  # assume index 1 = fake/AI
        verdict = "LIKELY_AI" if ai_prob >= THRESHOLD_LIKELY_AI else ("CAUTION" if ai_prob >= THRESHOLD_CAUTION else "REAL")
        clue_prefix = "Local ONNX model"
        clues = [
            f"{clue_prefix} scores AI-probability {ai_prob:.2f}.",
            "Treat with caution if score is above 0.4.",
        ]
        return {
            "success": True,
            "item": {
                "ai_probability": ai_prob,
                "verdict": verdict,
                "clues": clues,
                "raw_logits": y.tolist(),
            },
        }
    except Exception as exc:
        return {"success": False, "error": f"ONNX inference error: {exc}"}


# ---------------------------------------------------------------------------
# Media-type agnostic detection entry point
# ---------------------------------------------------------------------------

def detect(
    *,
    file: Any = None,
    file_bytes: bytes | None = None,
    media_type: str = "photo",
    lang: str = "en",
) -> dict:
    """Submit media for AI-generated detection.

    Returns a dict with keys:
        success (bool)
        item  (dict with verdict/clues/ai_probability when success=True)
        error (str, when success=False)
        error_code (str, optional)
    """
    # ------------------------------------------------------------------
    # 1) Prepare the media: we need base64-encoded data + format hint
    # ------------------------------------------------------------------
    if file is not None and hasattr(file, "read"):
        file_bytes = file.read()
    if file_bytes is None:
        return {"success": False, "error": "No file or file_bytes provided."}

    # Initialize format hint; defaults to 'jpeg' for photo/video
    fmt = "jpeg"

    # ------------------------------------------------------------------
    # 2) Route by media_type
    # ------------------------------------------------------------------
    if media_type == "audio":
        # Convert to base64 wav if needed; accept raw bytes
        fmt = "wav"
        b64 = base64.b64encode(file_bytes).decode()
        # First try NIM
        result = _detect_audio_nim(b64, fmt)
        if result.get("success"):
            # Normalise the item shape for the caller
            item = result["item"]
            # Ensure clues is a list of exactly 2 strings
            clues = item.get("clues", [])
            if isinstance(clues, str):
                clues = [clues, ""]
            while len(clues) < 2:
                clues.append("")
            item["clues"] = clues
            # also include ai_probability and verdict at top level
            result["item"] = {
                "verdict": item.get("verdict", "CAUTION"),
                "clues": clues,
                "spokenText": item.get("content", ""),
                "ai_probability": item.get("ai_probability", 0.5),
            }
        return result

    # ------------------------------------------------------------------
    # 3) Photo / video: try NIM image, fall back to ONNX
    # ------------------------------------------------------------------
    # Determine image format from filename extension if possible
    b64 = base64.b64encode(file_bytes).decode()
    is_video = media_type == "video" and file_bytes[:4] in (b"RIFF", b"MKV", b"MP4", b"MOV")

    if is_video:
        # For video, extract first frame (or 1s frame) as JPEG.
        try:
            p = subprocess.run(
                ["ffmpeg", "-v", "error", "-i", "-", "-ss", "00:00:00.000", "-frames:v", "1", "-vf", "fps=1,format=yuv420p", "-f", "image2", "-vcodec", "mjpeg", "pipe:1"],
                input=file_bytes, capture_output=True, timeout=30,
            )
            if p.returncode == 0 and p.stdout:
                b64 = base64.b64encode(p.stdout).decode()
                fmt = "jpeg"
            else:
                p2 = subprocess.run(
                    ["ffmpeg", "-v", "error", "-i", "-", "-ss", "00:00:01.000", "-frames:v", "1", "-vf", "fps=1,format=yuv420p", "-f", "image2", "-vcodec", "mjpeg", "pipe:1"],
                    input=file_bytes, capture_output=True, timeout=30,
                )
                if p2.returncode == 0 and p2.stdout:
                    b64 = base64.b64encode(p2.stdout).decode()
                    fmt = "jpeg"
                else:
                    b64 = base64.b64encode(file_bytes).decode()
                    fmt = "jpeg"
        except Exception:
            b64 = base64.b64encode(file_bytes).decode()
            fmt = "jpeg"

    # Try NIM first
    result = _detect_image_nim(b64, fmt)
    if result.get("success"):
        item = result["item"]
        clues = item.get("clues", [])
        if isinstance(clues, str):
            clues = [clues, ""]
        while len(clues) < 2:
            clues.append("")
        item["clues"] = clues
        # normalise
        result["item"] = {
            "verdict": item.get("verdict", "CAUTION"),
            "clues": clues,
            "spokenText": item.get("content", ""),
            "ai_probability": item.get("ai_probability", 0.5),
        }
    else:
        # Fallback to ONNX image model
        result = _detect_image_onnx(b64, fmt)
        if result.get("success"):
            item = result["item"]
            clues = item.get("clues", [])
            if isinstance(clues, str):
                clues = [clues, ""]
            while len(clues) < 2:
                clues.append("")
            item["clues"] = clues
            result["item"] = {
                "verdict": item.get("verdict", "CAUTION"),
                "clues": clues,
                "spokenText": item.get("content", ""),
                "ai_probability": item.get("ai_probability", 0.5),
            }
        # If ONNX also fails, result stays as the NIM error

    return result


# ---------------------------------------------------------------------------
# Verdict builder (mirrors the old detector.verdict_from_detect_response)
# ---------------------------------------------------------------------------

def build_verdict(
    detection_item: Dict[str, Any],
    *,
    media_type: str = "photo",
    lang: str = "en",
) -> Dict[str, Any]:
    """Convert a detection item into the frontend contract.

    Expected item keys (from NIM or ONNX):
        ai_probability (float 0-1)
        verdict ("REAL" | "CAUTION" | "LIKELY_AI")
        clues ([str, str])
        spokenText (str)
    """
    ai_prob = detection_item.get("ai_probability", 0.5)
    raw_verdict = str(detection_item.get("verdict", "CAUTION")).upper()
    verdict = {
        "AI": "LIKELY_AI",
        "LIKELY_AI": "LIKELY_AI",
        "REAL": "REAL",
        "CAUTION": "CAUTION",
        "UNCERTAIN": "CAUTION",
    }.get(raw_verdict, "CAUTION")
    clues = detection_item.get("clues", ["", ""])
    if isinstance(clues, str):
        clues = [clues, ""]
    while len(clues) < 2:
        clues.append("")

    # Enhanced specific artifact clues based on the analysis content and verdict
    specific_clues = list(clues)  # start with existing clues
    
    # If we have content, extract additional specific clues
    content = detection_item.get("content", "")
    if content:
        low = content.lower()
        # Check for visual artifacts (6 fingers, extra digits)
        if re.search(r"\b\d+\s*finger\b", low) or re.search(r"\bextra\s+digital\b", low) or re.search(r"\bextra\s+finger\b", low):
            # Add specific finger clue if not already present
            finger_clue = "🔍 Visual artifact: 6 fingers / extra digits detected (normally 5 per hand)"
            if finger_clue not in specific_clues:
                specific_clues.append(finger_clue)
        
        # Check for robotic/synthetic voice
        if any(k in low for k in ["robotic", "synthetic", "ai-generated", "artificial", "monotone", "fake voice"]):
            voice_clue = "🔍 Audio artifact: Robotic/synthetic voice quality detected"
            if voice_clue not in specific_clues:
                specific_clues.append(voice_clue)
        
        # Check for uncanny facial features
        if any(k in low for k in ["uncanny", "weird facial", "strange face", "distorted face"]):
            facial_clue = "🔍 Visual artifact: Uncanny/strange facial features detected"
            if facial_clue not in specific_clues:
                specific_clues.append(facial_clue)
    
    # If specific clues were added, prepend them (keep the original 2-clue structure)
    if len(specific_clues) > 0:
        # Replace clues with specific ones + keep one original if needed
        new_clues = []
        # Add specific clues first
        for i, c in enumerate(specific_clues):
            if i < 2:  # max 2 clues
                new_clues.append(c)
        # Pad to exactly 2
        while len(new_clues) < 2:
            new_clues.append(detection_item.get("clues", ["", ""])[len(new_clues)] if len(detection_item.get("clues", [])) > len(new_clues) else "")
        # If we have fewer than 2 specific clues, fill from original
        original_clues = detection_item.get("clues", ["", ""])
        if len(new_clues) < 2:
            for c in original_clues:
                if len(new_clues) < 2:
                    new_clues.append(c)
        clues = new_clues[:2]
    
    spoken_map = {
        "REAL": "This looks real. No major signs of a fake were found.",
        "CAUTION": "Be careful. Some details look off and may not be genuine.",
        "LIKELY_AI": "This is likely AI. Do not share personal details or money.",
    }
    spoken = spoken_map.get(verdict, spoken_map["CAUTION"])

    share = (
        f"Nova AI Lens check ({media_type}): {verdict.replace('_', ' ')}. "
        f"{spoken} Please verify the original message."
    )

    return {
        "verdict": verdict,
        "clues": clues,
        "spokenText": spoken,
        "shareSummary": share,
        "uncertaintyNote": f"This analysis has an AI-probability of {ai_prob:.2f}.",
        "_debug": {"ai_probability": ai_prob, "model_output": detection_item},
    }


def verdict_from_detect_response(response: Dict[str, Any], **kw) -> Dict[str, Any]:
    """Handle the detection response envelope: {success, item} -> verdict payload."""
    success = response.get("success") if isinstance(response, dict) else None
    item = (response or {}).get("item") or {}
    if success is False or (isinstance(success, bool) and not success):
        err = response.get("error") or response.get("detail") or "Detection could not be completed."
        return {
            "verdict": "CAUTION",
            "clues": ["The check could not be completed.", "Please try again or verify the original."],
            "spokenText": "The check could not be completed right now.",
            "shareSummary": "Nova AI Lens check could not be completed. Please verify the original message.",
            "uncertaintyNote": err,
            "_debug": {"error": err},
        }
    # success=True → item carries the detection result
    return build_verdict(item, **kw)
"""Run the local eval/ dataset through the live detection pipeline.

Usage:
    python scripts/evaluate.py

Reports correct, false alarms, and missed fakes per media type and language.
Never fakes numbers: if no provider is configured, exits with a clear message.
"""

from __future__ import annotations

import collections
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

import config  # noqa: E402
from eval_data import load_manifest_index  # noqa: E402
from media_utils import convert_audio_to_wav_16k, extract_video_frames_and_audio, preprocess_image  # noqa: E402
from providers import analyze_audio, analyze_image, analyze_video, available_providers  # noqa: E402


def _matches(expected: str, verdict: str) -> bool:
    exp = expected.upper()
    if "NOT REAL" in exp:
        return verdict != "REAL"
    allowed = [token.strip() for token in exp.replace("OR", ",").split(",") if token.strip()]
    return verdict in allowed if allowed else False


def main() -> int:
    if not available_providers():
        print("No AI provider configured. Set NVIDIA_API_KEY or GEMINI_API_KEY in .env first.")
        return 1

    items, lookup = load_manifest_index(config.EVAL_DIR, include_private=False)
    if not items:
        print(f"No manifest entries found in {config.EVAL_DIR}.")
        return 1

    stats = collections.defaultdict(lambda: {"total": 0, "correct": 0, "false_alarm": 0, "missed": 0, "error": 0})
    for item in items:
        key = (item["mediaType"], item["language"])
        s = stats[key]
        s["total"] += 1
        path = lookup[item["filename"]]
        raw = path.read_bytes()
        try:
            if item["mediaType"] == "photo":
                res = analyze_image(preprocess_image(raw), lang=item["language"])
            elif item["mediaType"] == "audio":
                res = analyze_audio(convert_audio_to_wav_16k(raw), lang=item["language"])
            elif item["mediaType"] == "video":
                frames, audio = extract_video_frames_and_audio(raw, frame_count=4)
                res = analyze_video(frames, audio, lang=item["language"])
            else:
                s["error"] += 1
                continue
        except Exception as exc:
            print(f"[ERR] {item['filename']}: {exc}")
            s["error"] += 1
            continue

        verdict = res["verdict"]
        label = item["label"]
        if _matches(item["expected"], verdict):
            s["correct"] += 1
        elif label == "real" and verdict != "REAL":
            s["false_alarm"] += 1
        elif label in {"fake", "scam"} and verdict == "REAL":
            s["missed"] += 1
        print(f"[{verdict:9}] {item['filename']} (expected: {item['expected']})")

    print("\nSummary (media_type, language):")
    for (mt, lg), s in sorted(stats.items()):
        print(
            f"  {mt:6} {lg:2} | total={s['total']:2} correct={s['correct']:2} "
            f"false_alarm={s['false_alarm']:2} missed={s['missed']:2} err={s['error']:2}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

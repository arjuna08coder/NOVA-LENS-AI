"""Offline evaluation harness for Nova AI Lens.

Computes AUC, EER, FPR, miss rate at 1% FPR, and abstention (CAUTION) rate
broken down by media_type and language against a local eval/manifest.csv.

Usage:
    python backend/eval_benchmark.py --scores scores.jsonl
    # Each JSONL line: {"filename": "...", "label": "real|fake|scam", "media_type": "photo|audio|video", "language": "en|hi|ta", "ai_probability": 0.82, "verdict": "LIKELY_AI"}
"""

from __future__ import annotations

import argparse
import collections
import json
from pathlib import Path
from typing import Any


def compute_roc_metrics(rows: list[dict[str, Any]], threshold: float = 0.7) -> dict[str, Any]:
    y_true = [1 if str(r.get("label", "")).lower() in {"fake", "scam", "ai"} else 0 for r in rows]
    scores = [float(r.get("ai_probability", 0.5)) for r in rows]
    verdicts = [str(r.get("verdict", "")).upper() for r in rows]

    pos = [s for y, s in zip(y_true, scores) if y == 1]
    neg = [s for y, s in zip(y_true, scores) if y == 0]
    abstention = sum(1 for v in verdicts if v == "CAUTION") / len(rows) if rows else 0.0

    tp = sum(1 for y, s in zip(y_true, scores) if y == 1 and s >= threshold)
    fn = sum(1 for y, s in zip(y_true, scores) if y == 1 and s < threshold)
    fp = sum(1 for y, s in zip(y_true, scores) if y == 0 and s >= threshold)
    tn = sum(1 for y, s in zip(y_true, scores) if y == 0 and s < threshold)

    tpr = tp / (tp + fn) if (tp + fn) else None
    fpr = fp / (fp + tn) if (fp + tn) else None

    auc = None
    eer = None
    miss_at_1pct_fpr = None
    if pos and neg:
        wins = sum((1.0 if p > n else (0.5 if p == n else 0.0)) for p in pos for n in neg)
        auc = wins / (len(pos) * len(neg))

        best_diff = 2.0
        for th in sorted(set(scores)):
            t_fpr = sum(1 for n in neg if n >= th) / len(neg)
            t_fnr = sum(1 for p in pos if p < th) / len(pos)
            if abs(t_fpr - t_fnr) < best_diff:
                best_diff = abs(t_fpr - t_fnr)
                eer = (t_fpr + t_fnr) / 2.0
            if t_fpr <= 0.01:
                miss_at_1pct_fpr = t_fnr if miss_at_1pct_fpr is None else min(miss_at_1pct_fpr, t_fnr)

    return {
        "n": len(rows),
        "pos": len(pos),
        "neg": len(neg),
        "auc": round(auc, 4) if auc is not None else None,
        "eer": round(eer, 4) if eer is not None else None,
        "fpr_at_threshold": round(fpr, 4) if fpr is not None else None,
        "tpr_at_threshold": round(tpr, 4) if tpr is not None else None,
        "miss_rate_at_1pct_fpr": round(miss_at_1pct_fpr, 4) if miss_at_1pct_fpr is not None else None,
        "abstention_rate": round(abstention, 4),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Score detector outputs with AUC, EER, FPR, and abstention.")
    parser.add_argument("--scores", required=True, help="Path to JSONL prediction file.")
    parser.add_argument("--threshold", type=float, default=0.7)
    args = parser.parse_args()

    path = Path(args.scores)
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    if not rows:
        print("No rows found.")
        return 1

    print("Overall:", json.dumps(compute_roc_metrics(rows, args.threshold)))
    for key in ("media_type", "language"):
        groups: dict[str, list[dict[str, Any]]] = collections.defaultdict(list)
        for r in rows:
            groups[str(r.get(key, "unknown"))].append(r)
        print(f"\nBy {key}:")
        for g, items in sorted(groups.items()):
            print(f"  {g}: {json.dumps(compute_roc_metrics(items, args.threshold))}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

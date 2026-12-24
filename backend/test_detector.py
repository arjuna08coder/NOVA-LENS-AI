"""Offline checks for the detector — no live Resemble call needed.

Run:  python backend/test_detector.py
"""

import os
import sys

_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

import detector  # noqa: E402


def _item(score: float) -> dict:
    # Mimic a Resemble detection `item` with a top-level deepfake score.
    return {"status": "completed", "deepfake_score": score}


def expect(label: str, actual: str, want: str):
    ok = actual == want
    print(f"[{'OK' if ok else 'FAIL'}] {label}: got {actual!r}, expected {want!r}")
    return ok


def main():
    results = []
    results.append(expect("clearly real (0.1)", detector.build_verdict(_item(0.1))["verdict"], "REAL"))
    results.append(expect("caution band (0.5)", detector.build_verdict(_item(0.5))["verdict"], "CAUTION"))
    results.append(expect("likely AI (0.9)", detector.build_verdict(_item(0.9))["verdict"], "LIKELY_AI"))

    # A completed item without any readable score must degrade to CAUTION, not crash.
    v = detector.build_verdict({"status": "completed"})
    results.append(expect("missing score degrades to CAUTION", v["verdict"], "CAUTION"))

    # Envelope handling: a failed submit must not throw and must flag unverified.
    failed = detector.verdict_from_detect_response({"success": False, "error": "bad key"})
    results.append(expect("failed envelope -> CAUTION", failed["verdict"], "CAUTION"))

    # Contract shape: every key the frontend reads is present.
    full = detector.build_verdict(_item(0.2))
    for key in ("verdict", "clues", "spokenText", "shareSummary", "uncertaintyNote"):
        results.append(expect(f"contract has {key!r}", key in full, True))
    results.append(expect("clues is a 2-tuple", len(full["clues"]) == 2, True))

    print()
    if all(results):
        print(f"All {len(results)} detector checks passed.")
        return 0
    print(f"{results.count(False)} of {len(results)} checks FAILED.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())

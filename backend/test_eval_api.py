"""Offline checks for the evaluation dataset API (/eval/*).

Run:  python backend/test_eval_api.py

The first half builds a small throwaway dataset (including a private inbox row,
an oversized file, a bogus manifest row and a path-traversal attempt) so the
edge cases are deterministic. The second half runs the same blueprint against
the real ``eval/`` folder in the repo when it is present.
"""

import os
import shutil
import sys
import tempfile
from pathlib import Path

_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

from flask import Flask  # noqa: E402

import eval_data  # noqa: E402
from eval_routes import create_eval_blueprint  # noqa: E402

REPO_EVAL_DIR = Path(_HERE).resolve().parent / "eval"


def make_client(eval_dir, include_private=False):
    app = Flask(__name__)
    app.register_blueprint(
        create_eval_blueprint(eval_dir=eval_dir, include_private=include_private)
    )
    app.config["TESTING"] = True
    return app.test_client()


def build_fixture(root: Path):
    """Write a small dataset covering every manifest case the API must handle."""
    (root / "real").mkdir(parents=True)
    (root / "fake").mkdir(parents=True)
    (root / "scam").mkdir(parents=True)
    (root / "inbox" / "real").mkdir(parents=True)

    png = b"\x89PNG\r\n\x1a\n" + b"0123456789" * 10
    wav = b"RIFF" + b"\x00" * 99
    mp4 = b"\x00\x00\x00\x18ftypmp42" + bytes(range(256))

    (root / "real" / "real_photo_ta_001.png").write_bytes(png)
    (root / "fake" / "fake_audio_en_001.wav").write_bytes(wav)
    (root / "scam" / "scam_video_hi_001.mp4").write_bytes(mp4)
    (root / "real" / "private_photo_en_001.png").write_bytes(png)
    (root / "inbox" / "real" / "inbox_photo_en_001.png").write_bytes(png)
    # Listed in the manifest but way over the served size limit.
    (root / "fake" / "too_big.wav").write_bytes(b"\x00" * (eval_data.EVAL_MAX_SERVED_FILE_BYTES + 1))
    # Not listed anywhere: must never be served.
    (root / "scam" / "unlisted_photo_hi_001.png").write_bytes(png)

    manifest = "\n".join(
        [
            "filename,label,media_type,language,source,licence,expected",
            "real/real_photo_ta_001.png,real,photo,ta,Common Voice / self-authored,CC0,REAL",
            "fake/fake_audio_en_001.wav,fake,audio,en,IndicSynth test,CC-BY-NC-4.0,LIKELY_AI or CAUTION",
            "scam/scam_video_hi_001.mp4,scam,video,hi,self-authored fictional,CC0-style,not REAL",
            "real/private_photo_en_001.png,real,photo,en,User inbox (private),private,REAL",
            "inbox/real/inbox_photo_en_001.png,real,photo,en,User inbox (private),private,REAL",
            "fake/too_big.wav,fake,audio,en,IndicSynth test,CC-BY-NC-4.0,LIKELY_AI or CAUTION",
            "fake/missing_on_disk.wav,fake,audio,en,IndicSynth test,CC-BY-NC-4.0,LIKELY_AI or CAUTION",
            "../outside.png,real,photo,en,bad,CC0,REAL",
            "scam/../real/real_photo_ta_001.png,scam,photo,ta,bad,CC0,not REAL",
            "real/dup.png,real,photo,en,first row wins,CC0,REAL",
            "real/dup.png,real,photo,en,second row ignored,CC0,REAL",
            "real/nolabel.png,,photo,en,missing label,CC0,REAL",
            "",
        ]
    )
    (root / "manifest.csv").write_text(manifest, encoding="utf-8")
    # A file outside the dataset root that a traversal attempt might target.
    (root.parent / "outside.png").write_bytes(png)


def check(label, condition, detail=""):
    ok = bool(condition)
    print(f"[{'OK' if ok else 'FAIL'}] {label}" + (f" - {detail}" if detail else ""))
    return ok


def run_fixture_tests():
    results = []
    tmp = Path(tempfile.mkdtemp(prefix="nova_eval_test_"))
    try:
        root = tmp / "eval"
        build_fixture(root)
        client = make_client(root)
        private_client = make_client(root, include_private=True)

        # -- summary ----------------------------------------------------------
        res = client.get("/eval/summary")
        body = res.get_json()
        results.append(check("GET /eval/summary -> 200", res.status_code == 200, str(res.status_code)))
        results.append(check("summary hides private + unlisted + oversize rows", body["total"] == 3, str(body["total"])))
        results.append(check("summary counts.byFolder", body["counts"]["byFolder"] == {"real": 1, "fake": 1, "scam": 1}, str(body["counts"]["byFolder"])))
        results.append(check("summary counts.byMediaType", body["counts"]["byMediaType"] == {"photo": 1, "audio": 1, "video": 1}, str(body["counts"]["byMediaType"])))
        results.append(check("summary counts.byLanguage", body["counts"]["byLanguage"] == {"ta": 1, "en": 1, "hi": 1}, str(body["counts"]["byLanguage"])))
        expected_bytes = (root / "real" / "real_photo_ta_001.png").stat().st_size + (root / "fake" / "fake_audio_en_001.wav").stat().st_size + (root / "scam" / "scam_video_hi_001.mp4").stat().st_size
        results.append(check("summary totalBytes matches visible files", body["totalBytes"] == expected_bytes, f"{body['totalBytes']} vs {expected_bytes}"))

        # -- samples / filters -------------------------------------------------
        res = client.get("/eval/samples")
        body = res.get_json()
        results.append(check("GET /eval/samples -> 200", res.status_code == 200, str(res.status_code)))
        results.append(check("list total + 3 items", body["total"] == 3 and len(body["items"]) == 3, f"{body['total']}/{len(body['items'])}"))
        results.append(check("list defaults limit/offset", body["limit"] == 100 and body["offset"] == 0, f"{body['limit']}/{body['offset']}"))
        first = body["items"][0]
        results.append(check("item has camelCase fields", set(first) == {"id", "filename", "name", "label", "mediaType", "language", "expected", "source", "licence", "sizeBytes", "fileUrl"}, str(sorted(first))))
        results.append(check("item fileUrl format", first["fileUrl"] == "/eval/files/real/real_photo_ta_001.png", first["fileUrl"]))
        results.append(check("item name is basename", first["name"] == "real_photo_ta_001.png", first["name"]))

        body = client.get("/eval/samples?lang=hi").get_json()
        results.append(check("filter lang=hi", body["total"] == 1 and body["items"][0]["label"] == "scam", str(body["total"])))

        body = client.get("/eval/samples?media_type=audio").get_json()
        results.append(check("filter media_type=audio", body["total"] == 1 and body["items"][0]["id"] == "fake/fake_audio_en_001.wav", str(body["total"])))

        body = client.get("/eval/samples?mediaType=photo&lang=ta").get_json()
        results.append(check("filter mediaType=camelCase + lang", body["total"] == 1 and body["items"][0]["language"] == "ta", str(body["total"])))

        body = client.get("/eval/samples?label=fake").get_json()
        results.append(check("filter label=fake", body["total"] == 1 and body["items"][0]["label"] == "fake", str(body["total"])))

        body = client.get("/eval/samples?label=real").get_json()
        results.append(check("private inbox row hidden by default", body["total"] == 1 and all("private" not in i["id"] for i in body["items"]), str(body["total"])))

        pbody = private_client.get("/eval/samples?label=real").get_json()
        results.append(check("EVAL_INCLUDE_PRIVATE=true shows User inbox row", pbody["total"] == 2 and any(i["id"] == "real/private_photo_en_001.png" for i in pbody["items"]), str(pbody["total"])))
        results.append(check("inbox/ files never listed even when private", all(not i["id"].startswith("inbox/") for i in pbody["items"])))

        body = client.get("/eval/samples?limit=1&offset=1").get_json()
        results.append(check("pagination limit/offset", body["total"] == 3 and len(body["items"]) == 1 and body["limit"] == 1 and body["offset"] == 1 and body["items"][0]["id"] == "fake/fake_audio_en_001.wav", str(body["items"])))

        res = client.get("/eval/samples?limit=9999")
        body = res.get_json()
        results.append(check("limit above max -> 400", res.status_code == 400 and "limit" in body.get("message", ""), f"{res.status_code} {body}"))

        body = client.get("/eval/samples?limit=500").get_json()
        results.append(check("limit=500 accepted", body["limit"] == 500, str(body.get("limit"))))

        for query in ("lang=fr", "media_type=text", "label=maybe", "limit=0", "limit=abc", "offset=-1"):
            res = client.get("/eval/samples?" + query)
            body = res.get_json()
            results.append(check(f"bad query {query} -> 400", res.status_code == 400 and body.get("error") == "INVALID_QUERY" and "message" in body, f"{res.status_code} {body}"))

        # -- files -------------------------------------------------------------
        png_bytes = (root / "real" / "real_photo_ta_001.png").read_bytes()
        res = client.get("/eval/files/real/real_photo_ta_001.png")
        results.append(check("GET file -> 200", res.status_code == 200, str(res.status_code)))
        results.append(check("file body matches bytes", res.data == png_bytes, f"{len(res.data)} bytes"))
        results.append(check("file Content-Type image/png", res.headers.get("Content-Type", "").startswith("image/png"), res.headers.get("Content-Type", "")))
        results.append(check("file Accept-Ranges: bytes", res.headers.get("Accept-Ranges") == "bytes", res.headers.get("Accept-Ranges", "")))
        results.append(check("file X-Content-Type-Options: nosniff", res.headers.get("X-Content-Type-Options") == "nosniff", res.headers.get("X-Content-Type-Options", "")))
        results.append(check("file Cache-Control present", "max-age" in res.headers.get("Cache-Control", ""), res.headers.get("Cache-Control", "")))

        res = client.get("/eval/files/scam/scam_video_hi_001.mp4")
        results.append(check("mp4 -> video/mp4", res.status_code == 200 and res.headers.get("Content-Type", "").startswith("video/mp4"), res.headers.get("Content-Type", "")))
        res = client.get("/eval/files/fake/fake_audio_en_001.wav")
        results.append(check("wav -> audio/x-wav or audio/wav", res.status_code == 200 and "wav" in res.headers.get("Content-Type", ""), res.headers.get("Content-Type", "")))

        # Range request (206)
        res = client.get("/eval/files/real/real_photo_ta_001.png", headers={"Range": "bytes=0-15"})
        results.append(check("Range 0-15 -> 206", res.status_code == 206, str(res.status_code)))
        results.append(check("Range body is first 16 bytes", res.data == png_bytes[:16], f"{len(res.data)} bytes"))
        results.append(check("Range Content-Range", res.headers.get("Content-Range") == f"bytes 0-15/{len(png_bytes)}", res.headers.get("Content-Range", "")))
        results.append(check("Range Content-Length", res.headers.get("Content-Length") == "16", res.headers.get("Content-Length", "")))

        res = client.get("/eval/files/scam/scam_video_hi_001.mp4", headers={"Range": "bytes=200-"})
        mp4_bytes = (root / "scam" / "scam_video_hi_001.mp4").read_bytes()
        results.append(check("Range open-ended -> 206 tail", res.status_code == 206 and res.data == mp4_bytes[200:] and res.headers.get("Content-Range") == f"bytes 200-{len(mp4_bytes) - 1}/{len(mp4_bytes)}", f"{res.status_code} {len(res.data)} {res.headers.get('Content-Range', '')}"))

        res = client.get("/eval/files/real/real_photo_ta_001.png", headers={"Range": "bytes=-10"})
        results.append(check("Range suffix -> 206 last 10 bytes", res.status_code == 206 and res.data == png_bytes[-10:], f"{res.status_code} {len(res.data)}"))

        res = client.get("/eval/files/real/real_photo_ta_001.png", headers={"Range": "bytes=999999-1000000"})
        results.append(check("unsatisfiable Range -> 416", res.status_code == 416 and res.headers.get("Content-Range") == f"bytes */{len(png_bytes)}", f"{res.status_code} {res.headers.get('Content-Range', '')}"))

        res = client.get("/eval/files/real/real_photo_ta_001.png")
        results.append(check("normal GET after Range still 200", res.status_code == 200 and res.data == png_bytes, str(res.status_code)))

        # -- not found / blocked -----------------------------------------------
        for path, why in [
            ("/eval/files/scam/unlisted_photo_hi_001.png", "unlisted file"),
            ("/eval/files/real/private_photo_en_001.png", "private row (hidden)"),
            ("/eval/files/fake/too_big.wav", "oversized row"),
            ("/eval/files/fake/missing_on_disk.wav", "missing file"),
            ("/eval/files/inbox/real/inbox_photo_en_001.png", "inbox file"),
            ("/eval/files/../outside.png", "traversal ../"),
            ("/eval/files/..%2Foutside.png", "encoded traversal %2F"),
            ("/eval/files/real/../../outside.png", "nested traversal"),
            ("/eval/files/%2e%2e/outside.png", "encoded .."),
            ("/eval/files/C:%5CWindows%5Cwin.ini", "absolute Windows path"),
            ("/eval/files/", "empty path"),
        ]:
            res = client.get(path)
            results.append(check(f"blocked: {why} -> 404", res.status_code == 404 and (res.get_json() or {}).get("error") == "EVAL_FILE_NOT_FOUND", f"{res.status_code} {res.get_json()}"))

        # Private file becomes reachable only through the include_private app.
        res = private_client.get("/eval/files/real/private_photo_en_001.png")
        results.append(check("private row reachable only with include_private", res.status_code == 200 and res.data == png_bytes, str(res.status_code)))
        res = private_client.get("/eval/files/../outside.png")
        results.append(check("traversal still blocked with include_private", res.status_code == 404, str(res.status_code)))

        # Manifest changes are picked up without restarting (mtime cache).
        with (root / "manifest.csv").open("a", encoding="utf-8") as fh:
            fh.write("real/added_later.png,real,photo,en,self-authored,CC0,REAL\n")
        (root / "real" / "added_later.png").write_bytes(png_bytes)
        # Force a distinct mtime (NTFS resolution can be coarse on some filesystems).
        st = (root / "manifest.csv").stat()
        os.utime(root / "manifest.csv", ns=(st.st_atime_ns, st.st_mtime_ns + 5_000_000_000))
        body = client.get("/eval/summary").get_json()
        results.append(check("manifest change is picked up (mtime cache)", body["total"] == 4, str(body["total"])))

        # Missing manifest -> empty, still 200.
        empty_dir = tmp / "empty_eval"
        empty_dir.mkdir()
        empty_client = make_client(empty_dir)
        results.append(check("missing manifest -> empty summary 200", empty_client.get("/eval/summary").get_json() == {"total": 0, "totalBytes": 0, "counts": {"byFolder": {}, "byMediaType": {}, "byLanguage": {}}}, str(empty_client.get("/eval/summary").get_json())))
        results.append(check("missing manifest -> file 404", empty_client.get("/eval/files/real/real_photo_ta_001.png").status_code == 404))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return results


def run_repo_dataset_tests():
    results = []
    if not (REPO_EVAL_DIR / "manifest.csv").is_file():
        print(f"[SKIP] repo eval dataset not found at {REPO_EVAL_DIR}")
        return results
    client = make_client(REPO_EVAL_DIR)
    body = client.get("/eval/summary").get_json()
    print(f"       repo dataset summary: {body}")
    results.append(check("repo dataset has 50 samples", body["total"] == 50, str(body["total"])))
    results.append(check("repo dataset totalBytes > 0", body["totalBytes"] > 0, str(body["totalBytes"])))
    results.append(check("repo folder counts", body["counts"]["byFolder"].get("fake") == 20 and body["counts"]["byFolder"].get("scam") == 30 and body["counts"]["byFolder"].get("real", 0) == 0, str(body["counts"]["byFolder"])))
    results.append(check("repo media type counts", body["counts"]["byMediaType"] == {"photo": 15, "audio": 35} or body["counts"]["byMediaType"] == {"photo": 15, "audio": 35, "video": 0}, str(body["counts"]["byMediaType"])))
    results.append(check("repo language counts", body["counts"]["byLanguage"] == {"en": 10, "hi": 20, "ta": 20}, str(body["counts"]["byLanguage"])))

    listed = client.get("/eval/samples?limit=500").get_json()
    results.append(check("all 50 listed with limit=500", len(listed["items"]) == 50, str(len(listed["items"]))))
    results.append(check("every listed fileUrl resolves 200", all(client.get(i["fileUrl"]).status_code == 200 for i in listed["items"]), f"{sum(client.get(i['fileUrl']).status_code == 200 for i in listed['items'])}/50"))
    results.append(check("manifest.csv itself not served", client.get("/eval/files/manifest.csv").status_code == 404))
    results.append(check("README.md not served", client.get("/eval/files/README.md").status_code == 404))

    hi_audio = client.get("/eval/samples?lang=hi&media_type=audio").get_json()
    results.append(check("hi audio filter -> 15 samples", hi_audio["total"] == 15 and all(i["language"] == "hi" and i["mediaType"] == "audio" for i in hi_audio["items"]), str(hi_audio["total"])))

    res = client.get("/eval/files/scam/scam_photo_hi_001.png", headers={"Range": "bytes=0-99"})
    results.append(check("repo photo Range 0-99 -> 206 with 100 bytes", res.status_code == 206 and len(res.data) == 100, f"{res.status_code} {len(res.data)}"))

    res = client.get("/eval/files/scam/scam_photo_hi_001.png")
    results.append(check("repo photo full -> 200 image/png", res.status_code == 200 and res.headers.get("Content-Type", "").startswith("image/png") and int(res.headers.get("Content-Length", -1)) == len(res.data), f"{res.status_code} {res.headers.get('Content-Type')} {len(res.data)}"))

    res = client.get("/eval/files/fake/fake_audio_hi_001.wav", headers={"Range": "bytes=0-43"})
    results.append(check("repo wav header is RIFF/WAVE", res.status_code == 206 and res.data[:4] == b"RIFF" and res.data[8:12] == b"WAVE", f"{res.status_code} {res.data[:4]!r} {res.data[8:12]!r}"))
    return results


def main():
    results = run_fixture_tests()
    results += run_repo_dataset_tests()
    failed = sum(1 for r in results if not r)
    print(f"\n{len(results) - failed}/{len(results)} checks passed")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())

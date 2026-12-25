"""Flask blueprint exposing read-only /eval/* endpoints with HTTP Range support."""

from __future__ import annotations

import re
from pathlib import Path

from flask import Blueprint, Response, jsonify, request

from eval_data import (
    InvalidQueryError,
    compute_counts,
    guess_mime,
    load_manifest_index,
    parse_samples_query,
)

_RANGE_RE = re.compile(r"^bytes=(\d*)-(\d*)$")


def _serve_with_range(file_path: Path) -> Response:
    size = file_path.stat().st_size
    mime = guess_mime(file_path)
    range_header = request.headers.get("Range")

    if not range_header:
        with file_path.open("rb") as f:
            data = f.read()
        resp = Response(data, status=200, mimetype=mime)
        resp.headers["Accept-Ranges"] = "bytes"
        resp.headers["Content-Length"] = str(size)
        return resp

    match = _RANGE_RE.match(range_header.strip())
    if not match:
        return Response(status=416, headers={"Content-Range": f"bytes */{size}"})

    start_s, end_s = match.group(1), match.group(2)
    if start_s == "" and end_s == "":
        return Response(status=416, headers={"Content-Range": f"bytes */{size}"})

    if start_s == "":
        length = int(end_s)
        start = max(0, size - length)
        end = size - 1
    else:
        start = int(start_s)
        end = int(end_s) if end_s != "" else size - 1

    if start >= size or start > end:
        return Response(status=416, headers={"Content-Range": f"bytes */{size}"})
    end = min(end, size - 1)
    chunk_len = end - start + 1

    with file_path.open("rb") as f:
        f.seek(start)
        chunk = f.read(chunk_len)

    resp = Response(chunk, status=206, mimetype=mime)
    resp.headers["Accept-Ranges"] = "bytes"
    resp.headers["Content-Range"] = f"bytes {start}-{end}/{size}"
    resp.headers["Content-Length"] = str(len(chunk))
    return resp


def create_eval_blueprint(*, eval_dir: str, include_private: bool = False) -> Blueprint:
    bp = Blueprint("eval", __name__, url_prefix="/eval")

    @bp.route("/summary", methods=["GET"])
    def eval_summary():
        items, _ = load_manifest_index(eval_dir, include_private=include_private)
        total_bytes = sum(i["sizeBytes"] for i in items)
        return jsonify(
            total=len(items),
            totalBytes=total_bytes,
            counts=compute_counts(items),
        )

    @bp.route("/samples", methods=["GET"])
    def eval_samples():
        try:
            q = parse_samples_query(request.args)
        except InvalidQueryError as exc:
            return jsonify(error="INVALID_QUERY", message=str(exc)), 400

        items, _ = load_manifest_index(eval_dir, include_private=include_private)
        filtered = [
            i
            for i in items
            if (q["lang"] is None or i["language"] == q["lang"])
            and (q["media_type"] is None or i["mediaType"] == q["media_type"])
            and (q["label"] is None or i["label"] == q["label"])
        ]
        page = filtered[q["offset"] : q["offset"] + q["limit"]]
        return jsonify(
            total=len(filtered),
            limit=q["limit"],
            offset=q["offset"],
            counts=compute_counts(filtered),
            items=page,
        )

    @bp.route("/files/<path:filename>", methods=["GET"])
    def eval_file(filename: str):
        norm = filename.replace("\\", "/")
        if norm.startswith("/") or ".." in norm.split("/"):
            return jsonify(error="EVAL_FILE_NOT_FOUND"), 404
        _, lookup = load_manifest_index(eval_dir, include_private=include_private)
        target = lookup.get(norm)
        if target is None or not target.is_file():
            return jsonify(error="EVAL_FILE_NOT_FOUND"), 404
        return _serve_with_range(target)

    return bp

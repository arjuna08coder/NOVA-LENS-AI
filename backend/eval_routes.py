"""HTTP routes for the evaluation dataset (``/eval/*``).

Registered by ``backend/app.py``; also usable on its own in tests::

    app = Flask(__name__)
    app.register_blueprint(create_eval_blueprint(eval_dir="eval"))

Routes
------
GET /eval/samples?lang=&media_type=&label=&limit=&offset=   list samples + counts
GET /eval/summary                                          totals + counts
GET /eval/files/<path:filename>                            stream a manifest-listed file
"""

from __future__ import annotations

import os
from typing import Any, Dict

from flask import Blueprint, jsonify, request, send_file

from eval_data import EvalDataset


def _error(status: int, code: str, message: str):
    response = jsonify({"error": code, "message": message})
    response.status_code = status
    return response


def create_eval_blueprint(*, eval_dir: os.PathLike | str, include_private: bool = False) -> Blueprint:
    """Build the ``/eval`` blueprint bound to one dataset directory."""
    blueprint = Blueprint("eval_dataset", __name__)
    dataset = EvalDataset(eval_dir, include_private=include_private)

    @blueprint.get("/eval/samples")
    def list_samples():
        params: Dict[str, Any] = {key: request.args.get(key) for key in (
            "lang",
            "media_type",
            "mediaType",
            "label",
            "limit",
            "offset",
        )}
        try:
            payload = dataset.list_samples(params)
        except ValueError as exc:
            return _error(400, "INVALID_QUERY", str(exc))
        return jsonify(payload), 200

    @blueprint.get("/eval/summary")
    def summary():
        return jsonify(dataset.summary()), 200

    @blueprint.get("/eval/files/<path:filename>")
    def get_file(filename: str):
        found = dataset.file_for(filename)
        if found is None:
            return _error(404, "EVAL_FILE_NOT_FOUND", "No evaluation file matches that path.")
        try:
            response = send_file(
                found["absolutePath"],
                mimetype=found["contentType"],
                conditional=True,
                max_age=300,
            )
        except OSError:
            return _error(404, "EVAL_FILE_NOT_FOUND", "No evaluation file matches that path.")
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @blueprint.get("/eval/files/")
    @blueprint.get("/eval/files")
    def missing_file():
        return _error(404, "EVAL_FILE_NOT_FOUND", "No evaluation file matches that path.")

    return blueprint

"""Vercel Flask entry point for the CredBridge local demo backend."""
from __future__ import annotations

import os
from pathlib import Path

from flask import Flask, jsonify, render_template, request

import server as demo


if os.environ.get("VERCEL"):
    demo.DB = Path("/tmp/credbridge/trustnet.sqlite3")
demo.DB.parent.mkdir(parents=True, exist_ok=True)
demo.init_db()

app = Flask(__name__, template_folder="templates", static_folder="public", static_url_path="")
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024


class _HandlerAdapter:
    """Bridge the existing demo service methods to Flask JSON responses."""

    def __init__(self, payload=None):
        self.payload = payload or {}

    def read_json(self):
        return self.payload

    def send_json(self, value, status=200):
        return jsonify(value), status

    def gemini(self, model, body):
        return demo.Handler.gemini(self, model, body)


def _call_handler(method, payload=None, *args):
    adapter = _HandlerAdapter(payload)
    target = getattr(demo.Handler, method)
    if method == "reset":
        return target(adapter)
    if method == "update_profile":
        return target(adapter, *args, payload)
    return target(adapter, payload, *args)


@app.get("/")
def index():
    return render_template("index.html")


@app.route("/api/<path:api_path>", methods=["GET", "POST", "PUT", "DELETE"])
def api(api_path):
    method = request.method
    if method == "GET":
        if api_path == "health":
            return jsonify({"ok": True, "mode": "simulated"})
        if api_path == "gemini-status":
            return jsonify({"configured": bool(os.environ.get("GEMINI_API_KEY"))})
        if api_path == "state":
            try:
                days = int(request.args.get("days", "30"))
            except ValueError:
                days = 30
            if days not in (7, 30, 90):
                days = 30
            with demo.connect() as db:
                return jsonify(demo.build_state(db, days))
        if api_path == "transactions":
            with demo.connect() as db:
                rows = db.execute("SELECT * FROM transactions ORDER BY created_at DESC").fetchall()
            return jsonify({"transactions": [dict(row) for row in rows]})
        if api_path == "profiles":
            with demo.connect() as db:
                rows = db.execute("SELECT id,name,segment,months,score,surplus,emi,risk,note,created_at,updated_at FROM borrower_profiles ORDER BY created_at").fetchall()
            return jsonify({"profiles": [dict(row) for row in rows]})
        return jsonify({"error": "Route not found"}), 404

    payload = request.get_json(silent=True)
    if payload is not None and not isinstance(payload, dict):
        return jsonify({"error": "Send a JSON object."}), 400
    payload = payload or {}

    if method == "POST":
        handlers = {
            "guide": "guide",
            "chat": "chat",
            "speech": "speech",
            "transactions": "create_transaction",
            "profiles": "create_profile",
            "negotiate": "negotiate",
            "offer-action": "offer_action",
        }
        if api_path == "reset":
            return _call_handler("reset")
        if api_path in handlers:
            return _call_handler(handlers[api_path], payload)

    if method == "PUT" and api_path.startswith("profiles/"):
        profile_id = api_path.removeprefix("profiles/")
        if "/" not in profile_id and profile_id:
            return _call_handler("update_profile", payload, profile_id)

    if method == "DELETE" and api_path.startswith("profiles/"):
        profile_id = api_path.removeprefix("profiles/")
        if not profile_id or "/" in profile_id:
            return jsonify({"error": "Profile not found."}), 404
        if profile_id == "rishe":
            return jsonify({"error": "The active demo profile cannot be deleted."}), 400
        with demo.connect() as db:
            cursor = db.execute("DELETE FROM borrower_profiles WHERE id=?", (profile_id,))
            if not cursor.rowcount:
                return jsonify({"error": "Profile not found."}), 404
        return jsonify({"ok": True, "id": profile_id})

    return jsonify({"error": "Route not found"}), 404


@app.errorhandler(413)
def request_too_large(_error):
    return jsonify({"error": "Request is too large."}), 413


@app.errorhandler(500)
def internal_error(_error):
    return jsonify({"error": "The CredBridge demo could not complete that request."}), 500

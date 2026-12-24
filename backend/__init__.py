"""Nova AI Lens backend.

Uses the Resemble deepfake-detection API to decide whether uploaded media
(photo / video / voice note) looks real or AI-generated, and returns the
verdict in the shape the frontend expects.

Run:
    python backend/app.py
(or: flask --app backend.app run)

Requires RESEMBLE_API_KEY in the environment or in a .env file.
"""

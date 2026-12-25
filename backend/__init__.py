"""Nova AI Lens backend.

Uses the NVIDIA NIM API for deepfake-detection of uploaded media
(photo / video / voice note) and returns the verdict in the shape the
frontend expects.

Run:
    python backend/app.py
(or: flask --app backend.app run)

Requires NVIDIA_API_KEY in the environment or in a .env file.
"""
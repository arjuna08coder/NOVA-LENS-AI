# Nova AI Lens

Senior-friendly, mobile-first app for checking photos, videos, and voice notes
for AI fakes and scams. Includes a Resemble-based backend that decides whether
uploaded media looks **real** or **AI-generated** and returns a plain-language
verdict to the UI.

## Repository layout

```
.
├─ src/                 # React frontend (Vite)
│  ├─ components/Layout.tsx   # hero video → last-frame landing flow
│  ├─ pages/                  # Home, Analyze, Verdict, FamilyAlert, History, Login
│  ├─ lib/api.ts              # analysis client (currently the mock)
│  └─ assets/nova-hero.mp4    # hero video + last-frame poster
├─ backend/             # Python (Flask) backend
│  ├─ app.py               # POST /analyze, GET /health
│  ├─ resemble_client.py   # the only file that touches Resemble
│  ├─ detector.py          # Resemble response → REAL/CAUTION/LIKELY_AI
│  ├─ config.py            # loads RESEMBLE_API_KEY from .env
│  └─ test_detector.py     # offline unit checks (no API call)
├─ requirements.txt      # Python deps
├─ .env.example          # key template (copy to .env)
└─ .gitignore            # keeps .env, node_modules, dist out of git
```

## Prerequisites

- **Python 3.9+** with `pip`
- **Node.js 18+** with `npm`
- A **Resemble API key** — create one at https://app.resemble.ai/account/api

---

## 1. Backend (Resemble detection)

```powershell
# From the project root
pip install -r requirements.txt

# Create your secret file from the template, then add your key
copy .env.example .env      # Windows
#   cp .env.example .env    # macOS / Linux
# Then edit .env:
#   RESEMBLE_API_KEY=your_key_here

# Start the API server
python backend/app.py
```

The server listens on `http://0.0.0.0:8000` by default (override with the
`FLASK_HOST` / `FLASK_PORT` env vars).

Check it's ready:

```powershell
curl http://127.0.0.1:8000/health
# → {"key_present": true, "ready": true, ...}
```

If `ready` is `false`, the key wasn't loaded — confirm `.env` has a real
`RESEMBLE_API_KEY` and **restart the server** (the key is read at boot).

### Run the backend's offline tests (no API call needed)

```powershell
python backend/test_detector.py
```

---

## 2. Frontend (React app)

```powershell
npm install
npm run dev
```

This starts the Vite dev server at `http://localhost:5173`.

### Production build

```powershell
npm run build     # outputs to dist/
npm run preview   # serve the built files locally to verify
```

---

## 3. Running it all

Start both, in two terminals:

```powershell
# Terminal 1 — backend
python backend/app.py

# Terminal 2 — frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The hero video plays for ~4 seconds and then
lands on its last frame with the menu and features on top.

---

## API reference

### `POST /analyze`

Multipart form (or JSON with `url`).

| field        | required | notes                                   |
|--------------|----------|----------------------------------------|
| `file`       | one of   | the photo / video / audio file          |
| `media_type` | yes      | `photo` \| `video` \| `voice`           |
| `lang`       | no       | `en` \| `ta` \| `hi` (spoken text)      |

Response shape (the verdict contract the UI reads):

```json
{
  "verdict": "REAL | CAUTION | LIKELY_AI",
  "clues": ["...", "..."],
  "spokenText": "This looks real...",
  "shareSummary": "Nova AI Lens check ...",
  "uncertaintyNote": "...",
  "_debug": { "deepfake_score": 0.12 }
}
```

### `GET /health`

```json
{ "ready": true, "key_present": true,
  "threshold_caution": 0.4, "threshold_likely_ai": 0.7 }
```

---

## Current status / known gap

The backend is live, but the **frontend still uses the mock** in
`src/lib/api.ts` — so the app currently shows simulated verdicts instead of
the real Resemble detection. To use real detection, point that client at the
backend's `POST /analyze` endpoint. The video/landing UI flow is independent
of this and already works.

## Security note

`.env` (your real API key) is git-ignored and must **never** be committed.
Only `.env.example` is tracked. Anyone cloning this repo must create their own
`.env` from the template and add their own key.

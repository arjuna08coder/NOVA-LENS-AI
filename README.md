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

## How detection works

`POST /analyze` runs your media through whichever provider keys are configured
(server-side, in this order):

1. **NVIDIA NIM** (`NVIDIA_API_KEY`) — multimodal reasoning over images/frames/audio
2. **Google Gemini** (`GEMINI_API_KEY`) — same role on the free AI Studio tier
3. **Local ONNX fallback** (optional, if you provide weights in `backend/models/`)

Supporting features:
- **Groq Whisper** (`GROQ_API_KEY`, optional) — transcribes voice notes before analysis
- **SerpApi Google Lens** (`SERPAPI_KEY`, optional) — reverse-image scam match via `POST /lens`
- **Forensics + dHash scam index** — C2PA/watermark checks and near-duplicate scam-photo matching, no external call needed

The frontend sends the picked file to this backend and shows the verdict; if
no provider is configured, the app falls back to demo verdicts so the flow
never breaks.

## Deployment

### Backend → Render (one-click blueprint)

The repo includes `render.yaml`:

1. [Render dashboard](https://render.com) → **New → Blueprint** → select `arjuna08coder/NOVA-LENS-AI`, branch `master`.
2. It creates the `nova-lens-api` web service (builds from `requirements.txt`, starts `python backend/app.py`, health-checks `/health`).
3. In the service's **Environment** tab, set:
   - `GEMINI_API_KEY` **or** `NVIDIA_API_KEY` (at least one — required)
   - `GROQ_API_KEY` (optional — voice transcription)
   - `SERPAPI_KEY` (optional — Lens scam lookup)
   - `CORS_ORIGINS` = your frontend URL, e.g. `https://nova-lens-cduhhzwvd-acme-7fc0.vercel.app`
4. Verify: `GET https://<service>.onrender.com/health` → `"ready": true`.

> Free Render instances sleep after ~15 min idle; the first request after a
> sleep is slow (model init + provider cold start). A paid instance removes it.

### Frontend → Vercel

The Vite app deploys as-is (build command `npm run build`, output `dist/`).
In **Settings → Environment Variables** add exactly one:

| Variable | Value |
|---|---|
| `VITE_API_BASE_URL` | `https://<your-render-service>.onrender.com` |

No API keys on Vercel — the frontend only talks to your backend.
`VITE_API_BASE_URL` is build-time: after changing it, **redeploy** (a new git
push already triggers this).

## Security note

All provider keys live in the backend's `.env` / PaaS environment and are
git-ignored (`.env`). Only `.env.example` is tracked. The browser never sees
a key: every AI call goes through your backend.

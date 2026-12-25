# Nova AI Lens

Senior-friendly, mobile-first app for checking photos, videos, and voice notes
for AI fakes and scams. Uses NVIDIA NIM for on-demand AI detection.

## Repository layout

```
.
├─ src/                 # React frontend (Vite)
│  ├─ components/Layout.tsx   # hero video → last-frame landing flow
│  ├─ pages/                  # Home, Analyze, Verdict, FamilyAlert, History, Login, Dataset
│  ├─ lib/api.ts              # live analysis client: uploads the file to POST /analyze
│  ├─ lib/apiBase.ts          # backend origin resolution (dev proxy / :8000)
│  ├─ lib/evalApi.ts          # evaluation dataset API client
│  └─ assets/nova-hero.mp4    # hero video + last-frame poster
├─ backend/             # Python (Flask) backend
│  ├─ app.py               # POST /analyze, GET /health, /eval/* blueprint
│  ├─ nim_client.py         # the only file that touches NVIDIA NIM
│  ├─ config.py             # loads NVIDIA_API_KEY / EVAL_DIR from .env
│  ├─ eval_data.py         # evaluation dataset manifest index + query validation
│  ├─ eval_routes.py       # /eval/samples, /eval/summary, /eval/files/<filename>
│  ├─ models/              # optional local ONNX fallback models (git-ignored)
│  ├─ test_detector.py     # offline unit checks (no API call)
│  ├─ test_analyze.py      # offline /analyze checks (upload, errors, CORS)
│  └─ test_eval_api.py     # offline eval API checks (fixtures + repo dataset)
├─ eval/                 # local evaluation dataset (git-ignored, test-only, < 500 MB)
├─ requirements.txt      # Python deps
├─ .env.example          # key template (copy to .env)
└─ .gitignore            # keeps .env, node_modules, dist, eval out of git
```

## Prerequisites

- **Python 3.9+** with `pip`
- **Node.js 18+** with `npm`
- A **NVIDIA API key** — create one at https://integrate.api.nvidia.com/ and
  save it as `NVIDIA_API_KEY` in `.env`. The key must include the `nvapi-`
  prefix; without it chat calls return 401 `"Invalid JWT serialization: Missing
  dot delimiter(s)"`. Never echo or commit API keys.

---

## 1. Backend (NIM detection)

```powershell
# From the project root
pip install -r requirements.txt

# Create your secret file from the template, then add your key
copy .env.example .env      # Windows
#   cp .env.example .env    # macOS / Linux
# Then edit .env:
#   NVIDIA_API_KEY=nvapi-...

# Start the API server
python backend/app.py
```

The server listens on `http://0.0.0.0:8000` by default (override with the
`FLASK_HOST` / `FLASK_PORT` env vars).

Check it's ready:

```powershell
curl http://127.0.0.1:8000/health
# → {"ready": true, "engine": "nvidia-nim", "key_present": true, ...}
```

If `ready` is `false`, the key wasn't loaded — confirm `.env` has a real
`NVIDIA_API_KEY` and **restart the server** (the key is read at boot).

### Run the backend's offline tests (no API call needed)

```powershell
python backend/test_detector.py
python backend/test_analyze.py
python backend/test_eval_api.py
```

### Live detection notes

- `POST /analyze` uploads the file to NVIDIA NIM (`/v1/chat/completions` with
  `input_audio` for audio, `image_url` for photos/video), and returns a verdict
  contract. The backend handles timeouts, 422 content-safety rejections, and
  falls back to local ONNX models when NIM is unavailable or returns 503.
- NIM may return HTTP 422 `"input rejected by content safety screening"` for
  certain images; the backend falls back to the local ONNX image model in that
  case. Audio via `input_audio` base64/wav works reliably.
- NIM may return HTTP 503 `"content safety screening is temporarily unavailable"`
  — the backend retries once and also falls back to local ONNX models.
- NIM may return HTTP 401/403 for bad keys; the app reports this clearly.
- Demo presets in the menu (Real / Caution / Likely AI) are only a UI preview
  of the verdict screens — they never stand in for a live check.
- Other error codes from `/analyze`: `NIM_CONTENT_SAFETY` (422),
  `NIM_AUTH_ERROR` (502), `NIM_UPSTREAM` (502), `NIM_SUBMIT_FAILED` (502),
  `NO_FILE` (0), `NIM_UNREACHABLE` (502).
- Costs/quotas depend on the user's NVIDIA account; keep uploads resized/short
  where possible and handle 429/402/401 clearly.

### /analyze response shape on success (the verdict contract the UI reads):

```json
{
  "verdict": "REAL | CAUTION | LIKELY_AI",
  "clues": ["...", "..."],
  "spokenText": "This looks real...",
  "shareSummary": "Nova AI Lens check ...",
  "uncertaintyNote": "...",
  "_debug": { "ai_probability": 0.12 }
}
```

### Failure response table

| status | `code`                         | when                                                 |
|--------|--------------------------------|------------------------------------------------------|
| 400    | –                              | no `file` / `url`, or bad `media_type`               |
| 422    | `NIM_CONTENT_SAFETY`           | content safety screening rejected the input          |
| 502    | `NIM_AUTH_ERROR`               | key missing/forbidden on the NVIDIA side             |
| 502    | `NIM_SUBMIT_FAILED`            | other rejected submit (plan limit, bad file)         |
| 502    | `NIM_UNREACHABLE`              | network / SDK exception                              |
| 503    | –                              | `NVIDIA_API_KEY` not configured                    |

### /health response shape

```json
{ "ready": true, "engine": "nvidia-nim",
  "key_present": true, "model_audit": "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning" }
```

### Running the backend's offline tests (no API call needed)

```powershell
python backend/test_detector.py
python backend/test_analyze.py
python backend/test_eval_api.py
```

---  

## 2. Evaluation dataset (real local samples)

The `/dataset` page in the app is fed live by the backend from `eval/`, a local
folder of real test-only media. Nothing in `eval/` is committed (it is in
`.gitignore`), nothing is uploaded anywhere, and the files must never be used
for training.

```
eval/
  manifest.csv     # filename,label,media_type,language,source,licence,expected
  real/            # genuine photos / videos / voice notes   expected = REAL
  fake/            # AI-generated or manipulated media        expected = LIKELY_AI or CAUTION
  scam/            # fictional scam messages (images, audio)  expected = not REAL
  inbox/           # drop your own files here; never listed or served by the API
```

The API serves **only** files recorded in `manifest.csv`, and files below
`inbox/` are never listed or served. Rows marked private are hidden unless
`EVAL_INCLUDE_PRIVATE=true`. Files above 50 MB are skipped when the manifest is
indexed.

Environment variables (see `.env.example`):

| variable               | default        | meaning                                             |
|------------------------|----------------|-----------------------------------------------------|
| `EVAL_DIR`             | `<repo>/eval`  | folder that holds `manifest.csv` and the media files |
| `EVAL_INCLUDE_PRIVATE` | `false`        | show rows whose filename starts with `inbox/` or `private/` |
| `VITE_API_BASE_URL`    | (empty)        | backend origin for the built frontend; empty uses the dev proxy |

### `GET /eval/summary`

```json
{
  "total": 50,
  "totalBytes": 8385319,
  "counts": {
    "byFolder": { "fake": 20, "scam": 30 },
    "byMediaType": { "audio": 35, "photo": 15 },
    "byLanguage": { "en": 10, "hi": 20, "ta": 20 }
  }
}
```

### `GET /eval/samples`

Query parameters: `lang` (`en` | `ta` | `hi`), `media_type` (also accepted as
`mediaType`; `photo` | `video` | `audio`), `label` (`real` | `fake` | `scam`),
`limit` (1–500, default 100), `offset` (whole number ≥ 0). Invalid values return
HTTP 400 with `{ "error": "INVALID_QUERY", "message": "..." }`.

```json
{
  "total": 15,
  "limit": 12,
  "offset": 0,
  "counts": { "byFolder": {}, "byMediaType": {}, "byLanguage": {} },
  "items": [
    {
      "id": "fake/fake_audio_hi_001.wav",
      "filename": "fake/fake_audio_hi_001.wav",
      "name": "fake_audio_hi_001.wav",
      "label": "fake",
      "mediaType": "audio",
      "language": "hi",
      "expected": "LIKELY_AI or CAUTION",
      "source": "IndicSynth (HF)",
      "licence": "CC-BY-NC-4.0",
      "sizeBytes": 191084,
      "fileUrl": "/eval/files/fake/fake_audio_hi_001.wav"
    }
  ]
}
```

### `GET /eval/files/<path:filename>`

Streams a manifest-listed file with its media type and supports `Range`
requests (`206 Partial Content`), so `<audio>` / `<video>` seeking works. Any
path that is not a visible manifest row — including unlisted files, `inbox/`
paths, private rows and files outside `eval/` — returns
`404 { "error": "EVAL_FILE_NOT_FOUND" }`.

### Frontend `/dataset` page

The app has an "Evaluation dataset" page at route `/dataset` (reachable from
the menu and from the home screen). It shows the live summary (files, total
size, counts by folder/media/language), filter chips for language, media type
and label, paginated sample cards (12 per page) with an inline audio player and
photo preview dialog, and keeps the active filters in the URL
(`/dataset?lang=hi&media=audio&label=fake&offset=12`) so a view can be shared
or reloaded. In Vite dev mode `/eval` is proxied to `http://127.0.0.1:8000`
(see `vite.config.ts`); for the built site set `VITE_API_BASE_URL` or serve the
backend on port 8000.

> The dataset media may include research/evaluation-only material (for example
> CC-BY-NC-4.0). Check each row's `licence` and `source` before reusing a file.

---  

## 3. Frontend (React app)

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

## 4. Running it all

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
| `url`        | one of   | public media URL instead of `file`      |
| `media_type` | yes      | `photo` \| `video` \| `voice`           |
| `lang`       | no       | `en` \| `ta` \| `hi` (verdict copy)      |

Response shape on success (the verdict contract the UI reads):

```json
{
  "verdict": "REAL | CAUTION | LIKELY_AI",
  "clues": ["...", "..."],
  "spokenText": "This looks real...",
  "shareSummary": "Nova AI Lens check ...",
  "uncertaintyNote": "...",
  "_debug": { "ai_probability": 0.12 }
}
```

Failure responses are JSON `{ "error": "...", "code": "..." }`, for example:

| status | `code`                         | when                                                 |
|--------|--------------------------------|------------------------------------------------------|
| 400    | –                              | no `file` / `url`, or bad `media_type`               |
| 422    | `NIM_CONTENT_SAFETY`           | content safety screening rejected the input          |
| 502    | `NIM_AUTH_ERROR`               | key missing/forbidden on the NVIDIA side             |
| 502    | `NIM_SUBMIT_FAILED`            | other rejected submit (plan limit, bad file)         |
| 502    | `NIM_UNREACHABLE`              | network / SDK exception                              |
| 503    | –                              | `NVIDIA_API_KEY` not configured                    |

### `GET /health`

```json
{ "ready": true, "engine": "nvidia-nim",
  "key_present": true, "model_audit": "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning" }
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

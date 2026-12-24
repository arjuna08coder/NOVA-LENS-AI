# Nova AI Lens

Mobile-first, senior-friendly PWA that helps older adults in India check photos, videos, voice notes, messages, and links for signs of AI fakery and scams.

## Key principles
- **Free tiers & open source only:** NVIDIA NIM (free tier), Google Gemini (AI Studio free tier), optional Groq Whisper (`whisper-large-v3`, 25 MB free tier limit), and optional local ONNX fallback weights.
- **Honest verdicts:** API returns `REAL | CAUTION | LIKELY_AI`, but `REAL` is always shown as **"No strong signs found"** (never "Safe" or "Genuine").
- **Two separate signals:** `ai_probability` (model estimate, kept under `_debug` and never shown as a percentage) and `scam_risk` (`low | medium | high`). High `scam_risk` always overrides a low `ai_probability`.
- **Safe by default:** Link checks are rule-based and never fetch or open the link. Uploaded files are validated by magic bytes, processed temporarily, and never saved or logged.
- **Languages:** Full UI, errors, and verdicts in English (`en`), Hindi (`hi`), and Tamil (`ta`) with Web Speech API read-aloud.

## Free API key sign-up
1. **NVIDIA NIM:** https://build.nvidia.com/ → generate `nvapi-...` key → `NVIDIA_API_KEY`.
2. **Google Gemini (free tier):** https://aistudio.google.com/app/apikey → `GEMINI_API_KEY`. Verify the current free-tier Flash model ID in AI Studio and set `GEMINI_MODEL`.
3. **Groq Whisper (optional STT):** https://console.groq.com/keys → `GROQ_API_KEY` (`whisper-large-v3`, 25 MB limit).

All keys stay server-side in `.env`. Never commit `.env` or expose keys to the browser.

## Install `ffmpeg`
- **Windows:** `winget install Gyan.FFmpeg`
- **macOS:** `brew install ffmpeg`
- **Ubuntu/Debian:** `sudo apt install ffmpeg`

## Quick start
```powershell
# 1. Backend
pip install -r requirements.txt
copy .env.example .env    # add NVIDIA_API_KEY / GEMINI_API_KEY / GROQ_API_KEY
python backend/app.py     # http://127.0.0.1:8000

# 2. Frontend (separate terminal)
npm install
npm run dev               # http://localhost:5173
```

## Verification & tests
Offline backend suite (all providers mocked):
```powershell
python -m pytest backend/test_analyze.py backend/test_eval_api.py -v
```

Frontend typecheck and production build:
```powershell
npm run build
```

Live dataset evaluation (requires a real API key in `.env`):
```powershell
python scripts/evaluate.py
```

## Evaluation dataset (`eval/`)
Copied from `D:\NOVA-LENS-AI\eval` (git-ignored, test-only, never uploaded by git). Currently contains 50 manifest-listed entries:
- `fake/`: 20 audio clips (10 Hindi, 10 Tamil)
- `scam/`: 15 audio clips (5 en, 5 hi, 5 ta) + 15 photos (5 en, 5 hi, 5 ta)
- `real/`: none included yet (add genuine samples to measure false alarms)

## Optional local ONNX fallbacks
Weights are **not** auto-downloaded and are git-ignored. If you place verified weights under `backend/models/` and install `onnxruntime`, set:
- `AUDIO_ONNX_MODEL=backend/models/audio_deepfake_w2v.onnx`
- `IMAGE_ONNX_MODEL=backend/models/sdxl_detector.onnx`
- `VIDEO_ONNX_MODEL=backend/models/deepfake_vit_int8.onnx`

Verify each model's licence, preprocessing, and class-index order (`0=real, 1=fake`) on known samples before trusting output.

## Known limits
- Live AI-fake detection accuracy on the 50-sample `eval/` set has **not** been measured here because no API keys are configured in `.env`.
- `nvidia/nemotron-3.5-super-vl-120b-a12b` is optional/early-access and is never the only path.
- Android Web Share Target (`manifest.webmanifest`) uses `GET` text/url sharing; file sharing requires the built-in file picker fallback on browsers that restrict POST share targets.
- Demo Sign-In (`/login`) is cosmetic only and is not real authentication.
- `eval/` has no `real/` samples yet, so false-alarm rate cannot be measured until genuine clips are added.

## 60-second demo script
See [DEMO_SCRIPT.md](DEMO_SCRIPT.md).

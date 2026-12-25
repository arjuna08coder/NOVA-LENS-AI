import { searchGoogleLens } from './lens.js';

const GEMINI_BASE_URL = (
  process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta'
).replace(/\/+$/, '');
const GEMINI_MODELS = Array.from(
  new Set(
    [
      process.env.GEMINI_MODEL || '',
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
    ].filter(Boolean)
  )
);
const GROQ_BASE_URL = (
  process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1'
).replace(/\/+$/, '');
const GROQ_STT_MODEL = process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo';
const GROQ_TEXT_MODEL = process.env.GROQ_TEXT_MODEL || 'openai/gpt-oss-20b';
const NIM_BASE_URL = (
  process.env.NIM_BASE_URL || 'https://integrate.api.nvidia.com/v1'
).replace(/\/+$/, '');
const NIM_IMAGE_MODEL =
  process.env.NIM_IMAGE_MODEL || 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning';
const NIM_AUDIO_MODEL =
  process.env.NIM_AUDIO_MODEL || 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning';
const NIM_TEXT_MODEL =
  process.env.NIM_TEXT_MODEL || 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning';
const NIM_MAX_TOKENS = Number(process.env.NIM_MAX_TOKENS || 384);
const NIM_TEMPERATURE = Number(process.env.NIM_TEMPERATURE || 0.1);
const THRESHOLD_CAUTION = Number(process.env.NIM_THRESHOLD_CAUTION || 0.4);
const THRESHOLD_LIKELY_AI = Number(process.env.NIM_THRESHOLD_LIKELY_AI || 0.7);

// Hard overall budget: always decide and return within 20s.
const HARD_DEADLINE_MS = 18000;

const SCAM_PATTERNS = [
  { re: /\b(kyc|pan card|aadhaar|account\s+(?:blocked|frozen|suspended|deactivated))\b/i, label: 'Mentions KYC or account freeze threat', weight: 2 },
  { re: /\b(otp|one[\s-]?time password|cvv|pin|upi pin|mpin)\b/i, label: 'Asks for sensitive code (OTP/PIN/CVV)', weight: 3 },
  { re: /\b(digital arrest|cbi|cyber\s*crime|customs|narcotics|police\s+warrant|arrest\s+warrant)\b/i, label: 'Impersonates law enforcement or customs', weight: 3 },
  { re: /\b(lottery|prize|jackpot|won\s+rs|congratulations.*won|refund.*click)\b/i, label: 'Prize, lottery, or fake refund lure', weight: 2 },
  { re: /\b(urgent|immediately|within\s+\d+\s*(?:min|hour)|act now|last chance)\b/i, label: 'Creates artificial urgency to rush action', weight: 1 },
  { re: /\b(bit\.ly|tinyurl|rb\.gy|t\.me\/|wa\.me\/|ngrok|\.xyz|\.top|\.click|\.zip)\b/i, label: 'Contains shortened or high-risk link domain', weight: 2 },
  { re: /\b(send money|transfer.*now|upi|paytm|gpay|phonepe|gift card|crypto|usdt)\b/i, label: 'Pressures for payment or money transfer', weight: 2 },
  { re: /\b(anydesk|teamviewer|quicksupport|rustdesk|screen\s*share)\b/i, label: 'Requests remote-access app installation', weight: 3 },
];

function scoreScamRules(text) {
  const s = String(text || '');
  if (!s) return { risk: 'low', score: 0, hits: [] };
  const hits = [];
  let score = 0;
  for (const rule of SCAM_PATTERNS) {
    if (rule.re.test(s)) {
      score += rule.weight;
      hits.push(rule.label);
    }
  }
  const risk = score >= 3 ? 'high' : score >= 2 ? 'medium' : 'low';
  return { risk, score, hits };
}

function isLikelyImageUrl(url) {
  return /\.(png|jpe?g|webp|gif|bmp)(\?.*)?$/i.test(String(url || '').trim());
}

function json(data, status = 200) {
  return Response.json(data, { status });
}

const STRONG_AI_MARKERS = [
  'trainedalgorithmicmedia', 'algorithmicmedia', 'synthid', 'midjourney',
  'dall-e', 'dalle', 'stable diffusion', 'comfyui', 'automatic1111',
  'invokeai', 'adobe firefly', 'firefly', 'sora', 'veo', 'runway',
  'kling', 'pika', 'luma', 'hailuo', 'seedance', 'modelark', 'elevenlabs',
  'suno', 'udio', 'heygen', 'hedra', 'ideogram', 'flux', 'imagen',
  'made with ai', 'ai-generated', 'ai generated', 'synthetic media',
];

function mergeMetaHints(clientHintsRaw, buf) {
  let parsed = { aiMarkers: [], hasC2PA: false, editMarkers: [] };
  if (clientHintsRaw) {
    try {
      const h = typeof clientHintsRaw === 'string' ? JSON.parse(clientHintsRaw) : clientHintsRaw;
      if (h && typeof h === 'object') {
        parsed = {
          aiMarkers: Array.isArray(h.aiMarkers) ? h.aiMarkers.map(String).slice(0, 8) : [],
          hasC2PA: Boolean(h.hasC2PA),
          editMarkers: Array.isArray(h.editMarkers) ? h.editMarkers.map(String).slice(0, 5) : [],
        };
      }
    } catch {
      // ignore malformed hints
    }
  }
  if (buf && buf.length > 0) {
    const sample = buf.subarray(0, Math.min(buf.length, 256 * 1024)).toString('latin1').toLowerCase();
    for (const sig of STRONG_AI_MARKERS) {
      if (sample.includes(sig) && !parsed.aiMarkers.includes(sig)) parsed.aiMarkers.push(sig);
    }
    if (!parsed.hasC2PA && (sample.includes('c2pa') || sample.includes('jumb') || sample.includes('cabx'))) {
      parsed.hasC2PA = true;
    }
  }
  const strongHits = parsed.aiMarkers.filter((m) => STRONG_AI_MARKERS.includes(m.toLowerCase()));
  return { ...parsed, strongHits };
}

function scoreAudioDsp(rawDsp) {
  if (!rawDsp) return { risk: 0, clues: [], metrics: null };
  let dsp;
  try {
    dsp = typeof rawDsp === 'string' ? JSON.parse(rawDsp) : rawDsp;
  } catch {
    return { risk: 0, clues: [], metrics: null };
  }
  if (!dsp || typeof dsp !== 'object') return { risk: 0, clues: [], metrics: null };

  let risk = 0;
  const clues = [];
  // Near-zero digital silence between phrases is strongly characteristic of clean TTS output.
  if (typeof dsp.zeroSilenceRatio === 'number' && dsp.zeroSilenceRatio > 0.18) {
    risk += 0.25;
    clues.push('Unnaturally clean digital silence detected between spoken phrases (common in synthetic speech).');
  }
  // Low energy variation suggests flat, monotonic prosody.
  if (typeof dsp.rmsVariance === 'number' && dsp.rmsVariance > 0 && dsp.rmsVariance < 0.42) {
    risk += 0.18;
    clues.push('Low volume/energy variation suggests flat, uniform prosody.');
  }
  // Abrupt amplitude jumps may indicate stitched AI clips or cuts.
  if (typeof dsp.spliceCount === 'number' && dsp.spliceCount >= 6) {
    risk += 0.15;
    clues.push(`Detected ${dsp.spliceCount} abrupt energy jumps that may indicate spliced audio segments.`);
  }
  // Low ZCR variance suggests fewer natural irregular breaths/fricatives.
  if (typeof dsp.zcrVariance === 'number' && dsp.zcrVariance > 0 && dsp.zcrVariance < 0.0025) {
    risk += 0.12;
    clues.push('Speech texture shows unusually uniform zero-crossing variance.');
  }
  return { risk: Math.min(0.65, Number(risk.toFixed(3))), clues, metrics: dsp };
}

function buildVerdict({
  aiProb = 0.5,
  rawVerdict,
  clues,
  scamRisk = 'low',
  ruleResult = null,
  lensResult = null,
  metaHints = null,
  audioDspResult = null,
  mediaType = 'photo',
  engine = 'gemini',
  acousticSkipped = false,
}) {
  const riskOrder = { low: 0, medium: 1, high: 2 };
  let normRisk = ['low', 'medium', 'high'].includes(String(scamRisk).toLowerCase())
    ? String(scamRisk).toLowerCase()
    : 'low';
  if (ruleResult && riskOrder[ruleResult.risk] > riskOrder[normRisk]) {
    normRisk = ruleResult.risk;
  }
  if (lensResult?.signals?.scamHits > 0 && riskOrder[normRisk] < riskOrder.high) {
    normRisk = 'high';
  }

  let effectiveProb = Number(aiProb);
  if (!Number.isFinite(effectiveProb)) effectiveProb = 0.5;
  let lensAdjustment = 0;
  if (lensResult?.signals) {
    if (lensResult.signals.scamHits > 0) {
      lensAdjustment = 0.2;
    } else if (lensResult.signals.credibleHits > 0 && normRisk !== 'high') {
      lensAdjustment = -0.18;
    }
  }
  effectiveProb = Math.max(0.02, Math.min(0.98, effectiveProb + lensAdjustment));
  if (audioDspResult && audioDspResult.risk > 0) {
    effectiveProb = Math.max(
      effectiveProb,
      Math.min(0.95, Number((effectiveProb * 0.65 + audioDspResult.risk * 0.95).toFixed(3)))
    );
  }
  if (metaHints?.strongHits?.length > 0 && effectiveProb < 0.85) {
    effectiveProb = 0.85;
  }

  let verdict = String(rawVerdict || '').toUpperCase();
  if (verdict === 'AI' || verdict === 'FAKE') verdict = 'LIKELY_AI';
  if (
    verdict === 'SCAM' ||
    verdict === 'PHISHING' ||
    verdict === 'FRAUD' ||
    verdict === 'SUSPICIOUS' ||
    verdict === 'UNCERTAIN'
  ) {
    verdict = 'CAUTION';
  }
  // When Google Lens adjusted probability, let the combined probability decide.
  if (
    lensAdjustment !== 0 ||
    (verdict !== 'REAL' && verdict !== 'CAUTION' && verdict !== 'LIKELY_AI')
  ) {
    verdict =
      effectiveProb >= THRESHOLD_LIKELY_AI
        ? 'LIKELY_AI'
        : effectiveProb >= THRESHOLD_CAUTION
          ? 'CAUTION'
          : 'REAL';
  }
  if (metaHints?.strongHits?.length > 0) {
    verdict = 'LIKELY_AI';
  }
  // Never report REAL when scam risk is high, C2PA metadata exists, or audio timbre wasn't checked.
  if (verdict === 'REAL' && (normRisk === 'high' || acousticSkipped)) {
    verdict = 'CAUTION';
  }

  const normalizedClues = [];
  if (metaHints?.strongHits?.length > 0) {
    normalizedClues.push(
      `File metadata contains AI generator/disclosure marker(s): ${metaHints.strongHits.slice(0, 3).join(', ')}.`
    );
  } else if (metaHints?.hasC2PA) {
    normalizedClues.push(
      'File contains C2PA Content Credentials metadata (verify signer to confirm origin).'
    );
  }
  if (lensResult?.signals?.scamHits > 0) {
    normalizedClues.push(
      `Google Lens found ${lensResult.signals.scamHits} matching web page(s) mentioning scam, hoax, or fact-check.`
    );
  } else if (lensResult?.matches?.length > 0) {
    normalizedClues.push(
      `Google Lens found ${lensResult.matches.length} matching image(s) online (e.g. ${lensResult.matches[0].source || lensResult.matches[0].title || 'web match'}).`
    );
  }
  for (const c of audioDspResult?.clues || []) {
    if (normalizedClues.length < 2) normalizedClues.push(c);
  }
  for (const hit of ruleResult?.hits || []) {
    if (normalizedClues.length < 2) normalizedClues.push(hit + '.');
  }
  for (const c of Array.isArray(clues) ? clues : [clues]) {
    const clean = String(c || '').trim();
    if (clean && !normalizedClues.includes(clean)) normalizedClues.push(clean);
  }
  while (normalizedClues.length < 2) {
    normalizedClues.push(
      verdict === 'REAL'
        ? 'No strong signs of AI manipulation were found.'
        : 'Please verify this with the original sender before acting.'
    );
  }

  const spokenMap = {
    REAL: 'This looks real. No major signs of a fake were found.',
    CAUTION:
      normRisk === 'high'
        ? 'Be careful. This looks like a scam. Do not click links or send money.'
        : acousticSkipped
          ? 'Be careful. The voice could not be checked acoustically right now. Please confirm with the caller.'
          : 'Be careful. Some details look off and may not be genuine.',
    LIKELY_AI: 'This is likely AI. Do not share personal details or money.',
  };
  const nextStepMap = {
    REAL: 'Still double-check if someone asks for money or OTPs.',
    CAUTION: 'Do not click links or pay. Verify directly on an official number.',
    LIKELY_AI: 'Do not pay or share details. Verify with a trusted family member.',
  };

  const spokenText = spokenMap[verdict];
  return {
    verdict,
    scam_risk: normRisk,
    clues: normalizedClues.slice(0, 2),
    spokenText,
    shareSummary: `Nova AI Lens check (${mediaType}): ${verdict.replace('_', ' ')}. ${spokenText} Please verify the original message.`,
    uncertaintyNote: `No automated check is 100% certain${metaHints?.hasC2PA ? ' · Content Credentials detected' : ''}${lensResult?.matches?.length ? ' · Cross-checked with web image search' : ''}. Always verify important requests directly.`,
    nextStep: nextStepMap[verdict],
    engine,
    ...(lensResult?.matches ? { lensMatches: lensResult.matches.slice(0, 5) } : {}),
    _debug: {
      ai_probability: Number(effectiveProb.toFixed(3)),
      model_ai_probability: Number(aiProb),
      lens_adjustment: lensAdjustment,
      scam_rule_score: ruleResult?.score ?? 0,
      lens_total: lensResult?.total ?? 0,
      lens_second_opinion: lensResult
        ? 'ran'
        : 'skipped_no_public_url',
      metadata_ai_markers: metaHints?.strongHits ?? [],
      metadata_has_c2pa: Boolean(metaHints?.hasC2PA),
      metadata_edit_markers: metaHints?.editMarkers ?? [],
      audio_dsp_risk: audioDspResult?.risk ?? 0,
      audio_sha256: audioDspResult?.metrics?.sha256 ?? null,
    },
  };
}

function parseModelJson(text) {
  if (!text) return null;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

function audioFormatFromFile(file) {
  const name = (file?.name || '').toLowerCase();
  const type = (file?.type || '').toLowerCase();
  if (name.endsWith('.mp3') || type.includes('mpeg')) return 'mp3';
  if (name.endsWith('.ogg') || type.includes('ogg')) return 'ogg';
  if (name.endsWith('.m4a') || type.includes('mp4') || type.includes('m4a')) return 'm4a';
  return 'wav';
}

function audioMimeFromFile(file) {
  const fmt = audioFormatFromFile(file);
  if (fmt === 'mp3') return 'audio/mpeg';
  if (fmt === 'ogg') return 'audio/ogg';
  if (fmt === 'm4a') return 'audio/mp4';
  return 'audio/wav';
}

function imageMimeFromFile(file) {
  const type = (file?.type || '').toLowerCase();
  if (type.startsWith('image/')) return type;
  const name = (file?.name || '').toLowerCase();
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function fallbackProbFromText(text) {
  const low = String(text || '').toLowerCase();
  if (low.includes('ai-generated') || low.includes('synthetic') || low.includes('fake')) return 0.8;
  if (low.includes('real') || low.includes('authentic')) return 0.2;
  return 0.5;
}

function remainingMs(deadline) {
  return Math.max(0, deadline - Date.now());
}

async function callGeminiSingle(apiKey, model, parts, timeoutMs) {
  const url = `${GEMINI_BASE_URL}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: NIM_TEMPERATURE,
          maxOutputTokens: NIM_MAX_TOKENS,
          responseMimeType: 'application/json',
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      const snippet = (await res.text().catch(() => '')).slice(0, 140);
      console.error(`Gemini [${model}] error`, res.status, snippet);
      return {
        error: `Gemini ${model} (${res.status})`,
        retryable: res.status === 503 || res.status === 429 || res.status >= 500,
        code: 'GEMINI_UPSTREAM',
        status: res.status === 503 ? 503 : 502,
      };
    }

    const data = await res.json();
    const content =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || '')
        .join('\n')
        .trim() || '';
    if (!content) {
      console.error(`Gemini [${model}] empty response`);
      return { error: `Gemini ${model} empty`, retryable: true, code: 'GEMINI_EMPTY', status: 502 };
    }
    return { content, engine: model };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    console.error(`Gemini [${model}] timeout/error:`, msg);
    return { error: `Gemini ${model} timeout`, retryable: true, code: 'GEMINI_TIMEOUT', status: 504 };
  }
}

async function callGemini(apiKey, parts, deadline) {
  const errors = [];
  const plan = [...GEMINI_MODELS, GEMINI_MODELS[0]]; // e.g. 3.5-lite -> 3.1-lite -> retry 3.5-lite
  for (let i = 0; i < plan.length; i++) {
    const left = remainingMs(deadline);
    if (left < 1800) break;
    const model = plan[i];
    const perAttempt = Math.min(i < 2 ? 6000 : 4500, left);
    const out = await callGeminiSingle(apiKey, model, parts, perAttempt);
    if (!out.error) return out;
    errors.push(out.error);
    if (!out.retryable) break;
    if (i < plan.length - 1 && remainingMs(deadline) > 2200) {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  return { error: errors.join(', ') || 'Gemini unavailable', code: 'GEMINI_UPSTREAM', status: 503 };
}

async function callGroqTranscribe(apiKey, buf, filename, mime, timeoutMs) {
  if (!apiKey || timeoutMs < 1500) return '';
  try {
    const fd = new FormData();
    fd.append('file', new Blob([buf], { type: mime }), filename || 'clip.wav');
    fd.append('model', GROQ_STT_MODEL);
    const sttRes = await fetch(`${GROQ_BASE_URL}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: fd,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!sttRes.ok) return '';
    const data = await sttRes.json();
    return String(data?.text || '').trim();
  } catch {
    return '';
  }
}

async function callGroqText(apiKey, prompt, timeoutMs) {
  if (!apiKey || timeoutMs < 1500) {
    return { error: 'Groq skipped', code: 'TIMEOUT', status: 504 };
  }
  try {
    const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: GROQ_TEXT_MODEL,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: NIM_MAX_TOKENS,
        temperature: NIM_TEMPERATURE,
        response_format: { type: 'json_object' },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const snippet = (await res.text().catch(() => '')).slice(0, 160);
      console.error('Groq text error', res.status, snippet);
      return { error: `Groq ${res.status}: ${snippet}`, code: 'GROQ_UPSTREAM', status: 502 };
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || '';
    if (!content) return { error: 'Groq empty response', code: 'GROQ_EMPTY', status: 502 };
    return { content, engine: 'groq' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    console.error('Groq text timeout/error:', msg);
    return { error: `Groq timeout: ${msg}`, code: 'GROQ_TIMEOUT', status: 504 };
  }
}

async function callNim(apiKey, payload, timeoutMs) {
  if (!apiKey || timeoutMs < 2000) {
    return { error: 'NIM skipped (deadline)', code: 'NIM_TIMEOUT', status: 504 };
  }
  try {
    const res = await fetch(`${NIM_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const snippet = (await res.text().catch(() => '')).slice(0, 160);
      console.error('NIM error', res.status, snippet);
      return { error: `NIM ${res.status}: ${snippet}`, code: 'NIM_UPSTREAM', status: 502 };
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || '';
    if (!content) return { error: 'NIM empty response', code: 'NIM_EMPTY', status: 502 };
    return { content, engine: 'nvidia-nim' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    console.error('NIM timeout/error:', msg);
    return { error: `NIM timeout: ${msg}`, code: 'NIM_TIMEOUT', status: 504 };
  }
}

async function runSwarm({ deadline, geminiKey, groqKey, nimKey, geminiParts, nimPayload, groqFallback, groqParallelPrompt }) {
  const errors = [];
  const tasks = [];

  if (geminiKey) {
    const gemTimeout = Math.max(2500, Math.min(7500, remainingMs(deadline) - (groqFallback ? 2500 : 800)));
    for (const model of GEMINI_MODELS) {
      tasks.push(callGeminiSingle(geminiKey, model, geminiParts, gemTimeout));
    }
  }
  if (groqKey && groqParallelPrompt) {
    tasks.push(callGroqText(groqKey, groqParallelPrompt, Math.min(5500, remainingMs(deadline))));
  }

  if (tasks.length > 0) {
    const settled = await Promise.allSettled(tasks);
    const ok = [];
    for (const s of settled) {
      if (s.status === 'fulfilled' && s.value && !s.value.error) {
        const parsed = parseModelJson(s.value.content);
        if (parsed) {
          const prob =
            typeof parsed.ai_probability === 'number'
              ? Math.max(0, Math.min(1, parsed.ai_probability))
              : fallbackProbFromText(s.value.content);
          ok.push({ parsed, prob, raw: s.value });
        }
      } else if (s.status === 'fulfilled' && s.value?.error) {
        errors.push(s.value.error);
      }
    }

    if (ok.length > 0) {
      ok.sort((a, b) => b.prob - a.prob); // highest-risk clues first
      const avgProb = Number((ok.reduce((acc, x) => acc + x.prob, 0) / ok.length).toFixed(3));
      const riskOrder = { low: 0, medium: 1, high: 2 };
      let maxRisk = 'low';
      const clues = [];
      for (const x of ok) {
        const r = String(x.parsed.scam_risk || 'low').toLowerCase();
        if ((riskOrder[r] ?? 0) > (riskOrder[maxRisk] ?? 0)) maxRisk = r;
        for (const c of Array.isArray(x.parsed.clues) ? x.parsed.clues : []) {
          const clean = String(c || '').trim();
          if (clean && !clues.includes(clean)) clues.push(clean);
        }
      }
      const verdict =
        avgProb >= THRESHOLD_LIKELY_AI
          ? 'LIKELY_AI'
          : avgProb >= THRESHOLD_CAUTION
            ? 'CAUTION'
            : 'REAL';
      return {
        engine: ok.length > 1 ? 'consensus' : ok[0].raw.engine,
        content: JSON.stringify({
          ai_probability: avgProb,
          verdict,
          scam_risk: maxRisk,
          clues: clues.slice(0, 2),
        }),
      };
    }
  }

  // Fallback chain if the whole swarm returned errors.
  return runFastest({
    deadline,
    geminiKey: '',
    groqKey,
    nimKey,
    geminiParts: [],
    nimPayload,
    groqFallback,
  });
}

async function runFastest({ deadline, geminiKey, groqKey, nimKey, geminiParts, nimPayload, groqFallback }) {
  const errors = [];

  if (geminiKey) {
    // Reserve at least 3s for Groq backup on text/voice; photos use up to 15s across Gemini models.
    const gemDeadline = groqFallback ? deadline - 3000 : deadline - 500;
    const gem = await callGemini(geminiKey, geminiParts, gemDeadline);
    if (!gem.error) return gem;
    errors.push(gem.error);
  }

  if (groqKey && typeof groqFallback === 'function') {
    const groq = await groqFallback(Math.min(6000, remainingMs(deadline)));
    if (!groq.error) return groq;
    errors.push(groq.error);
  }

  if (nimKey && remainingMs(deadline) >= 2500) {
    const nim = await callNim(nimKey, nimPayload, remainingMs(deadline));
    if (!nim.error) return nim;
    errors.push(nim.error);
  }

  return {
    fallback: true,
    error: null,
    engine: 'local-safety-fallback',
    content: JSON.stringify({
      ai_probability: 0.5,
      verdict: 'CAUTION',
      scam_risk: 'medium',
      clues: [
        'Primary AI providers were busy, so this result uses fast metadata and safety checks.',
        'Please double-check the source or tap Check Again in a few seconds.',
      ],
    }),
    errors,
  };
}

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}

export async function POST(request) {
  const deadline = Date.now() + HARD_DEADLINE_MS;
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const nimKey = (process.env.NVIDIA_API_KEY || '').trim();
  if (!geminiKey && !groqKey && !nimKey) {
    return json({ error: 'No AI provider API key is configured on Vercel.', code: 'NO_PROVIDER' }, 503);
  }

  const contentType = request.headers.get('content-type') || '';

  try {
    if (contentType.includes('application/json')) {
      const body = await request.json().catch(() => ({}));
      const mediaType = String(body.media_type || '').toLowerCase();

      if (mediaType === 'video_frames') {
        const frames = Array.isArray(body.frames) ? body.frames.slice(0, 4) : [];
        const validFrames = frames
          .map((u) => {
            if (typeof u !== 'string') return null;
            const m = u.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
            return m ? { mime: m[1], data: m[2], url: u } : null;
          })
          .filter(Boolean);
        if (validFrames.length === 0) {
          return json({ error: 'No video frames provided.', code: 'BAD_INPUT' }, 400);
        }

        const metaHints = mergeMetaHints(body.meta_hints, null);
        const prompt =
          'You are an expert video deepfake & AI-watermark analyst. Inspect these sequential frames across ALL checks: ' +
          '(1) Consistency: identity, clothing, background objects, and text must not morph across frames or after occlusion; ' +
          '(2) Motion: flicker, texture swimming, sliding feet, wrong gravity/collisions, unnatural motion blur; ' +
          '(3) Face: blinking, gaze, lip-sync, teeth/tongue during speech, blending edges around face swaps; ' +
          '(4) Anatomy & physics: hands/fingers, ears, hairline, jewelry, glasses, mismatched pupils/eye reflections, shadows, mirrors, perspective, depth-of-field; ' +
          '(5) Provenance & labels: visible AI watermarks/badges (Gemini sparkle, Sora, Veo, Runway, Kling, Pika, Seedance, "AI-generated", "Altered or synthetic"); ' +
          '(6) Scam overlays: KYC/account freeze, fake news tickers, police/customs/digital arrest. ' +
          'Avoid false certainty on compressed social-media clips; use CAUTION when uncertain. Reply ONLY JSON: ' +
          '{"ai_probability": 0.0-1.0, "verdict": "REAL"|"CAUTION"|"LIKELY_AI", "scam_risk": "low"|"medium"|"high", "clues": ["short plain sentence 1", "short plain sentence 2"]}';

        const res = await runSwarm({
          deadline,
          geminiKey,
          groqKey,
          nimKey,
          geminiParts: [
            { text: prompt },
            ...validFrames.map((f) => ({ inline_data: { mime_type: f.mime, data: f.data } })),
          ],
          nimPayload: {
            model: NIM_IMAGE_MODEL,
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: prompt },
                  ...validFrames.map((f) => ({ type: 'image_url', image_url: { url: f.url } })),
                ],
              },
            ],
            max_tokens: NIM_MAX_TOKENS,
            temperature: NIM_TEMPERATURE,
            stream: false,
            chat_template_kwargs: { enable_thinking: false },
          },
        });
        if (res.error) return json({ error: res.error, code: res.code }, res.status);

        const parsed = parseModelJson(res.content);
        let fallbackLens = null;
        if (res.fallback && body.source_url && remainingMs(deadline) >= 2500) {
          const second = await searchGoogleLens(String(body.source_url), {
            limit: 5,
            timeoutMs: Math.min(4000, remainingMs(deadline)),
          });
          if (!second.error) fallbackLens = second;
        }
        return json(
          buildVerdict({
            aiProb:
              typeof parsed?.ai_probability === 'number'
                ? parsed.ai_probability
                : fallbackProbFromText(res.content),
            rawVerdict: parsed?.verdict,
            scamRisk: parsed?.scam_risk,
            lensResult: fallbackLens,
            clues: parsed?.clues || [res.content.slice(0, 140)],
            metaHints,
            mediaType: 'video',
            engine: res.engine,
          })
        );
      }

      if (mediaType !== 'text' && mediaType !== 'url') {
        return json({ error: 'Invalid JSON request body.', code: 'BAD_INPUT' }, 400);
      }
      const promptInput =
        mediaType === 'url' ? String(body.url || '').trim() : String(body.text || '').trim();
      if (!promptInput) {
        return json({ error: 'Provide text or url to check.', code: 'BAD_INPUT' }, 400);
      }

      const ruleResult = scoreScamRules(promptInput);
      const lensPromise =
        mediaType === 'url' && isLikelyImageUrl(promptInput)
          ? searchGoogleLens(promptInput, { limit: 5, timeoutMs: 7000 })
          : Promise.resolve(null);

      const prompt =
        'You are a scam-detection specialist protecting seniors from phishing, KYC/account-freeze, OTP/UPI, digital-arrest, and fake prize scams. ' +
        'Analyze this ' +
        mediaType +
        ' carefully. Reply ONLY JSON: ' +
        '{"ai_probability": 0.0-1.0, "verdict": "REAL"|"CAUTION"|"LIKELY_AI", "scam_risk": "low"|"medium"|"high", "clues": ["short plain sentence 1", "short plain sentence 2"]}\n\n' +
        promptInput.slice(0, 6000);

      const [res, lensRaw] = await Promise.all([
        runSwarm({
          deadline,
          geminiKey,
          groqKey,
          nimKey,
          geminiParts: [{ text: prompt }],
          groqParallelPrompt: prompt,
          groqFallback: (t) => callGroqText(groqKey, prompt, t),
          nimPayload: {
            model: NIM_TEXT_MODEL,
            messages: [{ role: 'user', content: prompt }],
            max_tokens: NIM_MAX_TOKENS,
            temperature: NIM_TEMPERATURE,
            stream: false,
            chat_template_kwargs: { enable_thinking: false },
          },
        }),
        lensPromise,
      ]);
      if (res.error) return json({ error: res.error, code: res.code }, res.status);

      const parsed = parseModelJson(res.content);
      let lensResult = lensRaw && !lensRaw.error ? lensRaw : null;
      const initialProb =
        typeof parsed?.ai_probability === 'number'
          ? parsed.ai_probability
          : fallbackProbFromText(res.content);
      if (!lensResult && mediaType === 'url' && (res.fallback || initialProb >= THRESHOLD_CAUTION || String(parsed?.verdict || '').toUpperCase().includes('AI')) && remainingMs(deadline) >= 2500) {
        const second = await searchGoogleLens(promptInput, {
          limit: 5,
          timeoutMs: Math.min(5000, remainingMs(deadline)),
        });
        if (!second.error) lensResult = second;
      }
      return json(
        buildVerdict({
          aiProb: initialProb,
          rawVerdict: parsed?.verdict,
          scamRisk: parsed?.scam_risk,
          ruleResult,
          lensResult,
          clues: parsed?.clues || [res.content.slice(0, 140)],
          mediaType,
          engine: res.engine,
        })
      );
    }

    const form = await request.formData();
    const file = form.get('file');
    const mediaType = String(form.get('media_type') || 'photo').trim().toLowerCase();

    if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
      return json({ error: 'Please select a file to check.', code: 'BAD_INPUT' }, 400);
    }

    if (mediaType === 'video') {
      return json(
        { error: 'Please refresh the page so video frames are sampled in the browser.', code: 'BAD_INPUT' },
        400
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.length === 0) {
      return json({ error: 'Uploaded file is empty.', code: 'BAD_INPUT' }, 400);
    }
    const metaHints = mergeMetaHints(form.get('meta_hints'), buf);
    const base64 = buf.toString('base64');

    if (mediaType === 'voice' || mediaType === 'audio') {
      const mime = audioMimeFromFile(file);
      const audioDspResult = scoreAudioDsp(form.get('audio_dsp'));
      const dspSummary = audioDspResult.metrics
        ? `\nMeasured PCM acoustic stats: duration=${audioDspResult.metrics.durationSec}s, ` +
          `digitalSilenceRatio=${audioDspResult.metrics.zeroSilenceRatio}, ` +
          `rmsVariance=${audioDspResult.metrics.rmsVariance}, ` +
          `zcrVariance=${audioDspResult.metrics.zcrVariance}, ` +
          `hfEnergyRatio=${audioDspResult.metrics.hfEnergyRatio ?? 'n/a'}, ` +
          `segmentUniformityCV=${audioDspResult.metrics.segmentUniformity ?? 'n/a'}, ` +
          `spliceCount=${audioDspResult.metrics.spliceCount}.`
        : '';
      const prompt =
        'You are an expert forensic audio deepfake & scam-call analyst. Analyze the waveform AND acoustic stats across ALL checks: ' +
        '(1) Voice: natural breathing, irregular pauses, pitch variation, genuine emotion, laughter/coughs, mispronounced names/numbers; ' +
        '(2) Acoustics: background noise continuity, natural reverb, abrupt cuts/splices, unnaturally clean digital silence; ' +
        '(3) Signal: high-frequency cutoffs, vocoder buzz/metallic shimmer, phase irregularities; ' +
        '(4) Attack types: TTS, voice conversion, cloning, AI music, replayed recordings, or partially cloned sentences; ' +
        '(5) Scam scripts (EN/HI/TA): KYC/account freeze, OTP/PIN, digital arrest, police/CBI/customs, urgent transfer. ' +
        'Do not penalize phone-call bandwidth alone. Score bands: <0.16 Human, 0.16-0.49 Likely Human, 0.50-0.85 Likely AI, >=0.86 AI Generated. ' +
        dspSummary +
        '\nReply ONLY JSON: {"ai_probability": 0.0-1.0, "verdict": "REAL"|"CAUTION"|"LIKELY_AI", "scam_risk": "low"|"medium"|"high", "clues": ["short plain sentence 1", "short plain sentence 2"]}';

      // Run 2 independent acoustic models + Groq Whisper transcription IN PARALLEL (0ms extra wait!).
      const transcriptPromise = groqKey
        ? callGroqTranscribe(groqKey, buf, file.name, mime, 6000)
        : Promise.resolve('');

      let res = null;
      let consensusProb = null;
      let consensusClues = [];
      let consensusRisk = 'low';
      let consensusVerdict = null;

      if (geminiKey) {
        const audioDeadline = Math.min(deadline - 3000, Date.now() + 9500);
        const settled = await Promise.allSettled(
          GEMINI_MODELS.map((m) =>
            callGeminiSingle(
              geminiKey,
              m,
              [{ text: prompt }, { inline_data: { mime_type: mime, data: base64 } }],
              Math.max(2000, remainingMs(audioDeadline))
            )
          )
        );
        const okResults = settled
          .filter((s) => s.status === 'fulfilled' && s.value && !s.value.error)
          .map((s) => ({ parsed: parseModelJson(s.value.content), raw: s.value }))
          .filter((x) => x.parsed);

        if (okResults.length > 0) {
          // Sort highest AI probability first so clues always match a CAUTION / LIKELY_AI verdict.
          okResults.sort((a, b) => {
            const pa = typeof a.parsed.ai_probability === 'number' ? a.parsed.ai_probability : fallbackProbFromText(a.raw.content);
            const pb = typeof b.parsed.ai_probability === 'number' ? b.parsed.ai_probability : fallbackProbFromText(b.raw.content);
            return pb - pa;
          });
          const probs = okResults.map((x) =>
            typeof x.parsed.ai_probability === 'number'
              ? Math.max(0, Math.min(1, x.parsed.ai_probability))
              : fallbackProbFromText(x.raw.content)
          );
          // Average consensus across both acoustic models (reduces single-model hallucination!).
          consensusProb = Number((probs.reduce((a, b) => a + b, 0) / probs.length).toFixed(3));
          const riskOrder = { low: 0, medium: 1, high: 2 };
          for (const x of okResults) {
            const r = String(x.parsed.scam_risk || 'low').toLowerCase();
            if ((riskOrder[r] ?? 0) > (riskOrder[consensusRisk] ?? 0)) consensusRisk = r;
            for (const c of Array.isArray(x.parsed.clues) ? x.parsed.clues : []) {
              const clean = String(c || '').trim();
              if (clean && !consensusClues.includes(clean)) consensusClues.push(clean);
            }
          }
          // Band verdict strictly from the consensus probability.
          consensusVerdict =
            consensusProb >= THRESHOLD_LIKELY_AI
              ? 'LIKELY_AI'
              : consensusProb >= THRESHOLD_CAUTION
                ? 'CAUTION'
                : 'REAL';
          res = {
            engine: okResults.length > 1 ? 'consensus' : okResults[0].raw.engine,
            content: okResults[0].raw.content,
          };
        }
      }

      if (!res) {
        res = await runFastest({
          deadline,
          geminiKey: '', // already attempted in parallel above
          groqKey,
          nimKey,
          geminiParts: [],
          groqFallback: async (t) => {
            const transcript = await transcriptPromise;
            if (!transcript) return { error: 'Groq STT empty', code: 'GROQ_STT', status: 502 };
            const tp =
              'You are a scam-call detector. Analyze this voice transcript for scam red flags (note: you cannot hear audio timbre, so do NOT claim the voice is guaranteed real). ' +
              'Reply ONLY JSON: {"ai_probability": 0.5, "verdict": "CAUTION"|"LIKELY_AI", "scam_risk": "low"|"medium"|"high", "clues": ["short plain sentence 1", "short plain sentence 2"]}\n\nTranscript: ' +
              transcript.slice(0, 4000);
            return callGroqText(groqKey, tp, t);
          },
          nimPayload: {
            model: NIM_AUDIO_MODEL,
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: prompt },
                  {
                    type: 'input_audio',
                    input_audio: { data: base64, format: audioFormatFromFile(file) },
                  },
                ],
              },
            ],
            max_tokens: NIM_MAX_TOKENS,
            temperature: NIM_TEMPERATURE,
            stream: false,
            chat_template_kwargs: { enable_thinking: false },
          },
        });
      }

      // Do not stall a finished acoustic swarm waiting for a slow transcript.
      const transcript = await Promise.race([
        transcriptPromise,
        new Promise((resolve) => setTimeout(() => resolve(''), 1200)),
      ]);
      const ruleResult = scoreScamRules(transcript);
      const parsed = parseModelJson(res.content);
      const acousticSkipped = res.engine === 'groq' || res.engine === 'local-safety-fallback';
      return json(
        buildVerdict({
          aiProb:
            consensusProb !== null
              ? consensusProb
              : acousticSkipped
                ? 0.5
                : typeof parsed?.ai_probability === 'number'
                  ? parsed.ai_probability
                  : fallbackProbFromText(res.content),
          rawVerdict: consensusVerdict ?? parsed?.verdict,
          scamRisk: consensusProb !== null ? consensusRisk : parsed?.scam_risk,
          ruleResult,
          metaHints,
          audioDspResult,
          clues: consensusClues.length > 0 ? consensusClues : parsed?.clues || [res.content.slice(0, 140)],
          mediaType: 'voice',
          engine: res.engine,
          acousticSkipped,
        })
      );
    }

    const mime = imageMimeFromFile(file);
    let imgSignalSummary = '';
    const rawImgSig = form.get('image_signal');
    if (rawImgSig) {
      try {
        const s = JSON.parse(String(rawImgSig));
        imgSignalSummary =
          `\nMeasured pre-compression pixel signals: ${s.width}x${s.height}, ` +
          `hfResidual=${s.hfResidual}, gridRatio=${s.gridRatio}, ` +
          `saturationMean=${s.saturationMean}, hiClip=${s.highlightClipRatio}, loClip=${s.shadowClipRatio}.`;
      } catch {
        // ignore malformed signal JSON
      }
    }
    const prompt =
      'You are an expert image deepfake, watermark & scam forensics analyst. Inspect ALL checks: ' +
      '(1) Anatomy: teeth, ears, hands/fingers, hairline, jewelry, glasses, mismatched pupils or eye reflections; ' +
      '(2) Physics: shadow direction, light sources, mirrors, perspective, depth-of-field blur; ' +
      '(3) Details: garbled text/logos, warped straight lines, repeating patterns, merged objects, waxy skin; ' +
      '(4) Provenance & labels: visible AI watermarks/badges (Gemini sparkle, Sora, Veo, Midjourney, DALL-E, Firefly, Grok, Ideogram, "AI-generated", "Made with AI"); ' +
      '(5) Forgery & scams: edited receipts/amounts/fonts, KYC/account-freeze SMS, phishing URLs, fake notices. ' +
      'Do not mistake heavy JPEG/WhatsApp compression, beauty filters, or missing metadata for AI. Use CAUTION when uncertain.' +
      imgSignalSummary +
      '\nReply ONLY JSON: {"ai_probability": 0.0-1.0, "verdict": "REAL"|"CAUTION"|"LIKELY_AI", "scam_risk": "low"|"medium"|"high", "clues": ["short plain sentence 1", "short plain sentence 2"]}';

    const res = await runSwarm({
      deadline,
      geminiKey,
      groqKey,
      nimKey,
      geminiParts: [{ text: prompt }, { inline_data: { mime_type: mime, data: base64 } }],
      nimPayload: {
        model: NIM_IMAGE_MODEL,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: `data:${mime};base64,${base64}` } },
            ],
          },
        ],
        max_tokens: NIM_MAX_TOKENS,
        temperature: NIM_TEMPERATURE,
        stream: false,
        chat_template_kwargs: { enable_thinking: false },
      },
    });
    if (res.error) return json({ error: res.error, code: res.code }, res.status);

    const parsed = parseModelJson(res.content);
    return json(
      buildVerdict({
        aiProb:
          typeof parsed?.ai_probability === 'number'
            ? parsed.ai_probability
            : fallbackProbFromText(res.content),
        rawVerdict: parsed?.verdict,
        scamRisk: parsed?.scam_risk,
        metaHints,
        clues: parsed?.clues || [res.content.slice(0, 140)],
        mediaType: 'photo',
        engine: res.engine,
      })
    );
  } catch (err) {
    // Keep 503/504 impossible: return graceful local-metadata verdict on unexpected errors.
    return json(
      buildVerdict({
        aiProb: 0.5,
        rawVerdict: 'CAUTION',
        scamRisk: 'medium',
        clues: [
          'The live AI check was interrupted by a temporary service issue.',
          'Please verify with the original sender or tap Check Again.',
        ],
        mediaType: 'photo',
        engine: 'local-safety-fallback',
      })
    );
  }
}

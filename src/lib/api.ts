import type { Lang } from './i18n';
import { t } from './i18n';
import { API_BASE } from './apiBase';

export type Verdict = 'REAL' | 'CAUTION' | 'LIKELY_AI';

export interface AnalysisResult {
  verdict: Verdict;
  clues: [string, string];
  spokenText: string;
  audioUrl?: string;
  shareSummary: string;
  uncertaintyNote: string;
}

export interface AnalyzeOptions {
  mediaType: 'photo' | 'video' | 'voice';
  lang: Lang;
  /** The picked photo, video or voice note. Sent to POST /analyze. */
  file?: File;
  /** Preview a verdict screen without calling the backend (demo presets). */
  demoPreset?: Verdict;
  signal?: AbortSignal;
}

/** A failed live check with a machine-readable code from the backend. */
export class AnalyzeError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'ANALYZE_FAILED', status = 0) {
    super(message);
    this.name = 'AnalyzeError';
    this.code = code;
    this.status = status;
  }
}

function isVerdict(value: unknown): value is Verdict {
  return value === 'REAL' || value === 'CAUTION' || value === 'LIKELY_AI';
}

/** Keep only the contract fields the UI reads, whatever extra keys arrive. */
function normalizeResult(raw: unknown): AnalysisResult {
  const body = (raw ?? {}) as Record<string, unknown>;
  const clues = Array.isArray(body.clues) ? body.clues.map((c) => String(c ?? '')) : [];
  if (!isVerdict(body.verdict) || clues.length === 0) {
    throw new AnalyzeError('The checking service returned an unexpected result.', 'ANALYZE_BAD_RESPONSE', 502);
  }
  return {
    verdict: body.verdict,
    clues: [clues[0] ?? '', clues[1] ?? clues[0] ?? ''],
    spokenText: String(body.spokenText ?? ''),
    audioUrl: typeof body.audioUrl === 'string' && body.audioUrl ? body.audioUrl : undefined,
    shareSummary: String(body.shareSummary ?? ''),
    uncertaintyNote: String(body.uncertaintyNote ?? ''),
  };
}

function getDemoClues(verdict: Verdict, lang: Lang): [string, string] {
  if (lang === 'ta') {
    switch (verdict) {
      case 'REAL':
        return [
          'எல்லா ஓரங்களும் இயற்கையாகத் தெரிகின்றன.',
          'குரல் இயல்பான வேகத்திலும் தோன்றியிலும் உள்ளது.',
        ];
      case 'CAUTION':
        return [
          'பின்னணி சற்று மங்கலாக உள்ளது; இது AI ஆல் உருவாக்கப்பட்டதாக இருக்கலாம்.',
          'முகத்தின் வலது பக்கம் இடது பக்கத்துடன் சரியாக பொருந்தவில்லை.',
        ];
      case 'LIKELY_AI':
        return [
          'கைகளில் உள்ள விரல்கள் அசாதாரணமாக அல்லது மங்கலாகத் தெரிகின்றன.',
          'குரல் ஒலி இயந்திரம் போல் ஒலிக்கிறது மற்றும் சுவாச இடைவெளிகள் இல்லை.',
        ];
    }
  }

  if (lang === 'hi') {
    switch (verdict) {
      case 'REAL':
        return [
          'सभी किनारे प्राकृतिक दिखते हैं।',
          'आवाज़ की गति और टोन सामान्य हैं।',
        ];
      case 'CAUTION':
        return [
          'पृष्ठभूमि थोड़ी धुंधली है; यह AI द्वारा बनाया गया हो सकता है।',
          'चेहरे का दायाँ भाग बाएँ भाग से सही ढंग से मेल नहीं खाता।',
        ];
      case 'LIKELY_AI':
        return [
          'हाथों की उंगलियाँ असामान्य या धुंधली दिख रही हैं।',
          'आवाज़ यंत्रवत लग रही है और साँस लेने के बीच ठीक से ठहराव नहीं है।',
        ];
    }
  }

  switch (verdict) {
    case 'REAL':
      return [
        'Edges around the face and hands look natural and consistent.',
        'Voice tone and breathing sound normal for a real recording.',
      ];
    case 'CAUTION':
      return [
        'Background lighting looks slightly uneven, which can happen in AI-generated media.',
        'One eye reflects light differently than the other—a common AI artifact.',
      ];
    case 'LIKELY_AI':
      return [
        'Fingers appear blurred or have an unusual number of joints.',
        'Voice sounds robotic with no natural pauses for breathing.',
      ];
  }
}

function getDemoSpokenText(verdict: Verdict, lang: Lang): string {
  const label =
    verdict === 'REAL'
      ? t('verdictReal', lang)
      : verdict === 'CAUTION'
        ? t('verdictCaution', lang)
        : t('verdictLikelyAI', lang);

  if (lang === 'ta') {
    return `தீர்ப்பு: ${label}. இரண்டு குறிப்புகள் கண்டறியப்பட்டன. தயவுசெய்து கவனமாக இருங்கள்.`;
  }
  if (lang === 'hi') {
    return `निर्णय: ${label}. दो सुराग मिले। कृपया सावधान रहें।`;
  }
  return `Verdict: ${label}. Two clues found. Please stay cautious.`;
}

function getDemoShareSummary(verdict: Verdict, clues: [string, string], lang: Lang): string {
  const label =
    verdict === 'REAL'
      ? t('verdictReal', lang)
      : verdict === 'CAUTION'
        ? t('verdictCaution', lang)
        : t('verdictLikelyAI', lang);

  if (lang === 'ta') {
    return `Nova AI Lens தீர்ப்பு: ${label}\n\nகுறிப்புகள்:\n1. ${clues[0]}\n2. ${clues[1]}\n\nதயவுசெய்து அசல் செய்தியை சரிபார்க்கவும்.`;
  }
  if (lang === 'hi') {
    return `Nova AI Lens निर्णय: ${label}\n\nसुराग:\n1. ${clues[0]}\n2. ${clues[1]}\n\nकृपया मूल संदेश जाँचें।`;
  }
  return `Nova AI Lens result: ${label}\n\nClues:\n1. ${clues[0]}\n2. ${clues[1]}\n\nPlease check the original message.`;
}

function getDemoUncertaintyNote(lang: Lang): string {
  return t('uncertaintyNote', lang);
}

export function getDemoPreset(verdict: Verdict, lang: Lang): AnalysisResult {
  const clues = getDemoClues(verdict, lang);
  return {
    verdict,
    clues,
    spokenText: getDemoSpokenText(verdict, lang),
    shareSummary: getDemoShareSummary(verdict, clues, lang),
    uncertaintyNote: getDemoUncertaintyNote(lang),
  };
}

export async function analyzeMedia(options: AnalyzeOptions): Promise<AnalysisResult> {
  const { mediaType, lang, file, demoPreset, signal } = options;

  // Demo presets are an explicit UI preview (menu → Demo presets), never a
  // stand-in for a live check.
  if (demoPreset) {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => resolve(getDemoPreset(demoPreset, lang)), 800);
      signal?.addEventListener('abort', () => {
        clearTimeout(timeoutId);
        reject(new Error('Analysis cancelled'));
      });
    });
  }

  if (!file) {
    throw new AnalyzeError('Choose a photo, video or voice note to check.', 'NO_FILE', 0);
  }

  // Real check: upload to the Flask backend, which holds the NVIDIA NIM key and
  // answers with the verdict contract.
  const form = new FormData();
  const fallbackName = mediaType === 'voice' ? 'voice-note' : mediaType === 'video' ? 'video' : 'photo';
  form.append('file', file, file.name || fallbackName);
  form.append('media_type', mediaType);
  form.append('lang', lang);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/analyze`, {
      method: 'POST',
      body: form,
      signal,
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError' || signal?.aborted) {
      throw new Error('Analysis cancelled');
    }
    throw new AnalyzeError(
      'The checking service is not reachable. Start the backend with "python backend/app.py" and try again.',
      'ANALYZE_UNREACHABLE',
      0
    );
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // Non-JSON body: handled below with the generic HTTP message.
  }

  if (!res.ok) {
    const errBody = (body ?? {}) as Record<string, unknown>;
    const message =
      typeof errBody.error === 'string' && errBody.error
        ? errBody.error
        : typeof errBody.message === 'string' && errBody.message
          ? errBody.message
          : `The check could not be completed (HTTP ${res.status}).`;
    const code = typeof errBody.code === 'string' && errBody.code ? errBody.code : 'ANALYZE_FAILED';
    throw new AnalyzeError(message, code, res.status);
  }

  return normalizeResult(body);
}

export function getAnalysingStepLabel(index: number, lang: Lang): string {
  const keys: Array<keyof import('./i18n').StringSet> = [
    'analyzingStep1',
    'analyzingStep2',
    'analyzingStep3',
    'analyzingStep4',
  ];
  const key = keys[index % keys.length];
  return t(key, lang);
}
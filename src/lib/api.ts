import type { Lang } from './i18n';
import { t } from './i18n';
import { API_BASE } from './apiBase';

export type Verdict = 'REAL' | 'CAUTION' | 'LIKELY_AI';

export interface LensMatch {
  position?: number | null;
  title: string;
  link: string;
  source: string;
  thumbnail?: string;
}

export interface AnalysisResult {
  verdict: Verdict;
  clues: [string, string];
  spokenText: string;
  audioUrl?: string;
  shareSummary: string;
  uncertaintyNote: string;
  aiProbability?: number;
  scamRisk?: 'low' | 'medium' | 'high';
  engine?: string;
  nextStep?: string;
  lensMatches?: LensMatch[];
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
  const debug =
    body._debug && typeof body._debug === 'object'
      ? (body._debug as Record<string, unknown>)
      : {};
  const rawProb =
    typeof debug.ai_probability === 'number'
      ? debug.ai_probability
      : typeof body.ai_probability === 'number'
        ? body.ai_probability
        : undefined;
  const rawRisk = String(body.scam_risk ?? '').toLowerCase();
  const scamRisk =
    rawRisk === 'low' || rawRisk === 'medium' || rawRisk === 'high' ? rawRisk : undefined;
  const lensMatches = Array.isArray(body.lensMatches)
    ? body.lensMatches
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .slice(0, 5)
        .map((m) => ({
          title: String(m.title ?? ''),
          link: String(m.link ?? ''),
          source: String(m.source ?? ''),
          thumbnail: typeof m.thumbnail === 'string' ? m.thumbnail : undefined,
        }))
    : undefined;
  return {
    verdict: body.verdict,
    clues: [clues[0] ?? '', clues[1] ?? clues[0] ?? ''],
    spokenText: String(body.spokenText ?? ''),
    audioUrl: typeof body.audioUrl === 'string' && body.audioUrl ? body.audioUrl : undefined,
    shareSummary: String(body.shareSummary ?? ''),
    uncertaintyNote: String(body.uncertaintyNote ?? ''),
    aiProbability: rawProb !== undefined && Number.isFinite(rawProb) ? rawProb : undefined,
    scamRisk,
    engine: typeof body.engine === 'string' && body.engine ? body.engine : undefined,
    nextStep: typeof body.nextStep === 'string' && body.nextStep ? body.nextStep : undefined,
    lensMatches: lensMatches && lensMatches.length > 0 ? lensMatches : undefined,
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

const AI_TOOL_SIGNATURES = [
  'c2pa', 'jumb', 'cabx', 'contentcredentials', 'trainedalgorithmicmedia',
  'algorithmicmedia', 'synthid', 'midjourney', 'dall-e', 'dalle',
  'stable diffusion', 'comfyui', 'automatic1111', 'invokeai', 'adobe firefly',
  'firefly', 'sora', 'veo', 'runway', 'kling', 'pika', 'luma', 'hailuo',
  'seedance', 'modelark', 'elevenlabs', 'suno', 'udio', 'heygen', 'hedra',
  'ideogram', 'flux', 'imagen', 'meta ai', 'made with ai', 'ai-generated',
  'ai generated', 'synthetic media',
];

const EDIT_TOOL_SIGNATURES = [
  'photoshop', 'capcut', 'premiere', 'after effects', 'canva', 'snapseed',
  'davinci resolve', 'ffmpeg', 'lavf',
];

async function scanOriginalFileForensics(file: File): Promise<{
  aiMarkers: string[];
  hasC2PA: boolean;
  editMarkers: string[];
}> {
  try {
    const headSize = Math.min(file.size, 256 * 1024);
    const tailSize = file.size > 256 * 1024 ? Math.min(file.size - headSize, 64 * 1024) : 0;
    const headBuf = new Uint8Array(await file.slice(0, headSize).arrayBuffer());
    const tailBuf =
      tailSize > 0
        ? new Uint8Array(await file.slice(file.size - tailSize, file.size).arrayBuffer())
        : new Uint8Array(0);
    const decoder = new TextDecoder('latin1');
    const text = (decoder.decode(headBuf) + '\n' + decoder.decode(tailBuf)).toLowerCase();

    const aiMarkers = AI_TOOL_SIGNATURES.filter((sig) => text.includes(sig));
    const hasC2PA =
      text.includes('c2pa') ||
      text.includes('jumb') ||
      text.includes('cabx') ||
      text.includes('contentcredentials');
    const editMarkers = EDIT_TOOL_SIGNATURES.filter((sig) => text.includes(sig));
    return { aiMarkers: aiMarkers.slice(0, 8), hasC2PA, editMarkers: editMarkers.slice(0, 5) };
  } catch {
    return { aiMarkers: [], hasC2PA: false, editMarkers: [] };
  }
}

const MAX_PICK_BYTES = 1024 * 1024 * 1024; // 1 GB user-selectable limit
const MAX_REQUEST_BYTES = 3.8 * 1024 * 1024; // keep actual HTTP payload under Vercel's 4.5 MB edge cap

function encodeWav16kMono(audioBuffer: AudioBuffer, maxSeconds = 25): Blob {
  const sampleRate = 16000;
  const duration = Math.min(audioBuffer.duration, maxSeconds);
  const outLength = Math.max(1, Math.floor(duration * sampleRate));
  const out = new Float32Array(outLength);
  const channels = audioBuffer.numberOfChannels;
  const ratio = audioBuffer.sampleRate / sampleRate;

  for (let i = 0; i < outLength; i++) {
    const srcPos = i * ratio;
    const idx = Math.min(audioBuffer.length - 1, Math.floor(srcPos));
    let sum = 0;
    for (let ch = 0; ch < channels; ch++) {
      sum += audioBuffer.getChannelData(ch)[idx];
    }
    out[i] = Math.max(-1, Math.min(1, sum / channels));
  }

  const buffer = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + outLength * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, outLength * 2, true);
  for (let i = 0; i < outLength; i++) {
    view.setInt16(44 + i * 2, out[i] < 0 ? out[i] * 0x8000 : out[i] * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

interface AudioDspMetrics {
  durationSec: number;
  sampleRate: number;
  zeroSilenceRatio: number; // fraction of 20ms frames with near-zero digital silence
  zcrVariance: number;      // variance of zero-crossing rate across frames
  rmsVariance: number;      // normalized energy variability (prosody/dynamics)
  crestFactor: number;      // peak / RMS ratio
  hfEnergyRatio: number;    // high-freq diff energy vs total energy (flags cutoff/vocoder)
  segmentUniformity: number;// CV of 1s chunk RMS (low = suspiciously uniform TTS)
  spliceCount: number;      // abrupt energy jumps between adjacent frames
  clippingRatio: number;    // samples hitting +/-0.99
  sha256?: string;
}

interface ImageSignalMetrics {
  width: number;
  height: number;
  hfResidual: number;       // Laplacian-like high-frequency residual mean
  gridRatio: number;        // odd/even checkerboard upsampling energy ratio
  saturationMean: number;   // mean RGB chroma spread
  highlightClipRatio: number;
  shadowClipRatio: number;
}

async function computeSha256Prefix(file: File): Promise<string | undefined> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return undefined;
  try {
    const cap = Math.min(file.size, 8 * 1024 * 1024); // hash up to first 8 MB fast
    const buf = await file.slice(0, cap).arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 16);
  } catch {
    return undefined;
  }
}

function analyzePcmBuffer(audioBuffer: AudioBuffer): Omit<AudioDspMetrics, 'sha256'> {
  const sr = audioBuffer.sampleRate;
  const len = Math.min(audioBuffer.length, Math.floor(sr * 30)); // inspect up to 30s
  const ch0 = audioBuffer.getChannelData(0);
  const frameSize = Math.max(1, Math.floor(sr * 0.02)); // 20ms frame
  const numFrames = Math.floor(len / frameSize);
  if (numFrames < 4) {
    return {
      durationSec: Number(audioBuffer.duration.toFixed(2)),
      sampleRate: sr,
      zeroSilenceRatio: 0,
      zcrVariance: 0,
      rmsVariance: 0,
      crestFactor: 0,
      hfEnergyRatio: 0,
      segmentUniformity: 0,
      spliceCount: 0,
      clippingRatio: 0,
    };
  }

  let peak = 0;
  let clipped = 0;
  let zeroSilenceFrames = 0;
  let spliceCount = 0;
  let totalEnergy = 0;
  let hfEnergy = 0;
  const rmsList: number[] = [];
  const zcrList: number[] = [];

  for (let f = 0; f < numFrames; f++) {
    const start = f * frameSize;
    let sumSq = 0;
    let crossings = 0;
    let prev = ch0[start];
    for (let i = 0; i < frameSize; i++) {
      const s = ch0[start + i];
      const abs = Math.abs(s);
      if (abs > peak) peak = abs;
      if (abs >= 0.99) clipped++;
      sumSq += s * s;
      const diff = s - prev;
      hfEnergy += diff * diff;
      totalEnergy += s * s;
      if ((s >= 0 && prev < 0) || (s < 0 && prev >= 0)) crossings++;
      prev = s;
    }
    const rms = Math.sqrt(sumSq / frameSize);
    if (rms < 0.0005) zeroSilenceFrames++;
    if (f > 0 && Math.abs(rms - rmsList[f - 1]) > 0.22) spliceCount++;
    rmsList.push(rms);
    zcrList.push(crossings / frameSize);
  }

  // Per-second segment RMS variability (detects overly uniform synthetic delivery).
  const framesPerSec = 50; // 20ms frames
  const segRms: number[] = [];
  for (let i = 0; i + framesPerSec <= rmsList.length; i += framesPerSec) {
    let s = 0;
    for (let j = 0; j < framesPerSec; j++) s += rmsList[i + j];
    segRms.push(s / framesPerSec);
  }

  const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const variance = (arr: number[]) => {
    const m = mean(arr);
    return arr.reduce((a, b) => a + (b - m) * (b - m), 0) / arr.length;
  };
  const meanRms = mean(rmsList);
  const rmsVar = meanRms > 0 ? Math.sqrt(variance(rmsList)) / meanRms : 0;
  const segMean = segRms.length > 1 ? mean(segRms) : 0;
  const segCv = segMean > 0 ? Math.sqrt(variance(segRms)) / segMean : 0;

  return {
    durationSec: Number(audioBuffer.duration.toFixed(2)),
    sampleRate: sr,
    zeroSilenceRatio: Number((zeroSilenceFrames / numFrames).toFixed(4)),
    zcrVariance: Number(variance(zcrList).toFixed(6)),
    rmsVariance: Number(rmsVar.toFixed(4)),
    crestFactor: Number((meanRms > 0 ? peak / meanRms : 0).toFixed(2)),
    hfEnergyRatio: Number((totalEnergy > 0 ? hfEnergy / totalEnergy : 0).toFixed(4)),
    segmentUniformity: Number(segCv.toFixed(4)),
    spliceCount,
    clippingRatio: Number((clipped / len).toFixed(5)),
  };
}

async function prepareAudioForUpload(
  file: File
): Promise<{ uploadFile: File; dsp: AudioDspMetrics | null }> {
  const sha256 = await computeSha256Prefix(file);
  if (typeof window === 'undefined') {
    return { uploadFile: file, dsp: null };
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return { uploadFile: file, dsp: null };
  const ctx = new AudioCtx();
  try {
    // Only decode files up to 80 MB directly in browser memory; huge files fall back cleanly.
    if (file.size > 80 * 1024 * 1024) {
      return { uploadFile: file, dsp: null };
    }
    const arr = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr);
    const metrics = analyzePcmBuffer(decoded);
    const dsp: AudioDspMetrics = { ...metrics, sha256 };
    if (file.size > MAX_REQUEST_BYTES) {
      const wavBlob = encodeWav16kMono(decoded, 25);
      const baseName = (file.name || 'voice-note').replace(/\.[^.]+$/, '');
      return { uploadFile: new File([wavBlob], `${baseName}.wav`, { type: 'audio/wav' }), dsp };
    }
    return { uploadFile: file, dsp };
  } catch {
    return { uploadFile: file, dsp: null };
  } finally {
    ctx.close().catch(() => {});
  }
}

async function extractVideoFrames(file: File, count = 4): Promise<string[]> {
  if (typeof document === 'undefined') return [];
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Video load timed out')), 12000);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Could not decode video'));
      };
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const maxDim = 640;
    let w = video.videoWidth || 640;
    let h = video.videoHeight || 360;
    if (w > maxDim || h > maxDim) {
      const scale = Math.min(maxDim / w, maxDim / h);
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];

    const fractions = count === 1 ? [0.1] : [0.08, 0.35, 0.65, 0.9].slice(0, count);
    const frames: string[] = [];
    for (const frac of fractions) {
      const targetTime = Math.min(Math.max(0, duration * frac), Math.max(0, duration - 0.05));
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 4000);
        video.onseeked = () => {
          clearTimeout(timer);
          resolve();
        };
        video.currentTime = targetTime;
      });
      ctx.drawImage(video, 0, 0, w, h);
      frames.push(canvas.toDataURL('image/jpeg', 0.65));
    }
    return frames;
  } finally {
    video.src = '';
    URL.revokeObjectURL(url);
  }
}

function measureImageSignals(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): ImageSignalMetrics | null {
  try {
    const sampleW = Math.min(w, 256);
    const sampleH = Math.min(h, 256);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    let hfSum = 0;
    let hfCount = 0;
    let evenGrid = 0;
    let oddGrid = 0;
    let satSum = 0;
    let hiClip = 0;
    let loClip = 0;
    const total = sampleW * sampleH;
    const luma = (idx: number) => 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];

    for (let y = 0; y < sampleH; y++) {
      for (let x = 0; x < sampleW; x++) {
        const idx = (y * sampleW + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        satSum += mx - mn;
        if (r >= 253 && g >= 253 && b >= 253) hiClip++;
        if (r <= 2 && g <= 2 && b <= 2) loClip++;
        if (x > 0 && x < sampleW - 1 && y > 0 && y < sampleH - 1) {
          const c = luma(idx);
          const lap = Math.abs(4 * c - luma(idx - 4) - luma(idx + 4) - luma(idx - sampleW * 4) - luma(idx + sampleW * 4));
          hfSum += lap;
          hfCount++;
          if ((x + y) % 2 === 0) evenGrid += lap;
          else oddGrid += lap;
        }
      }
    }
    const gridRatio = oddGrid > 0 ? evenGrid / oddGrid : 1;
    return {
      width: w,
      height: h,
      hfResidual: Number((hfCount > 0 ? hfSum / hfCount : 0).toFixed(2)),
      gridRatio: Number(gridRatio.toFixed(4)),
      saturationMean: Number((total > 0 ? satSum / total : 0).toFixed(2)),
      highlightClipRatio: Number((total > 0 ? hiClip / total : 0).toFixed(4)),
      shadowClipRatio: Number((total > 0 ? loClip / total : 0).toFixed(4)),
    };
  } catch {
    return null;
  }
}

async function compressImageForUpload(
  file: File
): Promise<{ uploadFile: File; signal: ImageSignalMetrics | null }> {
  if (!file.type.startsWith('image/') || typeof document === 'undefined') {
    return { uploadFile: file, signal: null };
  }
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      const url = URL.createObjectURL(file);
      el.onload = () => {
        URL.revokeObjectURL(url);
        resolve(el);
      };
      el.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err);
      };
      el.src = url;
    });

    const maxDim = 1024;
    let { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) return { uploadFile: file, signal: null };
    if (w > maxDim || h > maxDim) {
      const scale = Math.min(maxDim / w, maxDim / h);
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { uploadFile: file, signal: null };
    ctx.drawImage(img, 0, 0, w, h);
    const signal = measureImageSignals(ctx, img.naturalWidth, img.naturalHeight);

    for (const quality of [0.75, 0.58, 0.42]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality)
      );
      if (blob && blob.size <= MAX_REQUEST_BYTES) {
        const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '');
        return { uploadFile: new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }), signal };
      }
    }
    return { uploadFile: file, signal };
  } catch {
    return { uploadFile: file, signal: null };
  }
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

  if (file.size > MAX_PICK_BYTES) {
    throw new AnalyzeError(
      'This file is larger than 1 GB. Please pick a file under 1 GB.',
      'FILE_TOO_LARGE',
      413
    );
  }

  // Real check: scan original unstripped bytes for C2PA/AI/watermark metadata first,
  // then compress/sample locally so even 500 MB–1 GB files stay under Vercel's 4.5 MB cap.
  const metaHints = await scanOriginalFileForensics(file);
  let res: Response;
  try {
    if (mediaType === 'video') {
      const frames = await extractVideoFrames(file, 4);
      if (frames.length === 0) {
        throw new AnalyzeError(
          'Could not read frames from this video. Please try an MP4 or WebM clip.',
          'VIDEO_DECODE_FAILED',
          415
        );
      }
      res = await fetch(`${API_BASE}/analyze`, {
        method: 'POST',
        body: JSON.stringify({
          media_type: 'video_frames',
          frames,
          meta_hints: metaHints,
          lang,
        }),
        signal,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      });
    } else {
      let uploadFile: File;
      let audioDsp: AudioDspMetrics | null = null;
      let imageSignal: ImageSignalMetrics | null = null;
      if (mediaType === 'photo') {
        const prepared = await compressImageForUpload(file);
        uploadFile = prepared.uploadFile;
        imageSignal = prepared.signal;
      } else {
        const prepared = await prepareAudioForUpload(file);
        uploadFile = prepared.uploadFile;
        audioDsp = prepared.dsp;
      }
      if (uploadFile.size > MAX_REQUEST_BYTES) {
        throw new AnalyzeError(
          'Could not compress this file under 4 MB for fast checking. Please try a shorter clip or a smaller photo.',
          'FILE_TOO_LARGE',
          413
        );
      }

      const form = new FormData();
      const fallbackName = mediaType === 'voice' ? 'voice-note' : 'photo';
      form.append('file', uploadFile, uploadFile.name || fallbackName);
      form.append('media_type', mediaType);
      form.append('lang', lang);
      form.append('meta_hints', JSON.stringify(metaHints));
      if (audioDsp) {
        form.append('audio_dsp', JSON.stringify(audioDsp));
      }
      if (imageSignal) {
        form.append('image_signal', JSON.stringify(imageSignal));
      }

      res = await fetch(`${API_BASE}/analyze`, {
        method: 'POST',
        body: form,
        signal,
        headers: { Accept: 'application/json' },
      });
    }
  } catch (err) {
    if (err instanceof AnalyzeError) throw err;
    if ((err as Error)?.name === 'AbortError' || signal?.aborted) {
      throw new Error('Analysis cancelled');
    }
    throw new AnalyzeError(
      'The checking service is not reachable. Please try again.',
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
          : res.status === 413
            ? 'This file is too large to upload (max 4 MB). Please pick a smaller file or shorter clip.'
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
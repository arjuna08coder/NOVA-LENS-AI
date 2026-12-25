/**
 * Typed client for the Nova AI Lens evaluation dataset API (backend/eval_routes.py).
 *
 * Endpoints
 * ---------
 *   GET /eval/samples?lang=&media_type=&label=&limit=&offset=
 *   GET /eval/summary
 *   GET /eval/files/<filename>
 *
 * The backend only lists and streams files recorded in eval/manifest.csv, so
 * every URL in a sample can be handed straight to <img>, <audio> or <a>.
 *
 * Base URL resolution
 * -------------------
 *   VITE_API_BASE_URL set  -> use it (for example "https://api.example.com")
 *   dev server (vite)      -> "" so /eval/* goes through the Vite proxy
 *   built site             -> http://127.0.0.1:8000
 */
import { API_BASE } from './apiBase';

export const EVAL_API_BASE: string = API_BASE;

export type EvalLabel = 'real' | 'fake' | 'scam';
export type EvalMediaType = 'photo' | 'video' | 'audio';
export type EvalLanguage = 'en' | 'ta' | 'hi';

export interface EvalSample {
  /** Manifest filename, for example "fake/fake_audio_hi_001.wav". */
  id: string;
  filename: string;
  name: string;
  label: EvalLabel;
  mediaType: EvalMediaType;
  language: string;
  expected: string;
  source: string;
  licence: string;
  sizeBytes: number;
  /** Relative path served by the backend, for example "/eval/files/fake/...". */
  fileUrl: string;
}

export interface EvalCounts {
  byFolder: Record<string, number>;
  byMediaType: Record<string, number>;
  byLanguage: Record<string, number>;
}

export interface EvalListResponse {
  total: number;
  limit: number;
  offset: number;
  counts: EvalCounts;
  items: EvalSample[];
}

export interface EvalSummary {
  total: number;
  totalBytes: number;
  counts: EvalCounts;
}

export interface EvalQuery {
  lang?: string;
  mediaType?: string;
  label?: string;
  limit?: number;
  offset?: number;
}

export class EvalApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'EVAL_API_ERROR') {
    super(message);
    this.name = 'EvalApiError';
    this.status = status;
    this.code = code;
  }
}

/** Turn a backend file path (for example "/eval/files/...") into an absolute, usable URL. */
export function resolveEvalUrl(fileUrl: string): string {
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  const path = fileUrl.startsWith('/') ? fileUrl : `/${fileUrl}`;
  return `${EVAL_API_BASE}${path}`;
}

async function readError(res: Response): Promise<EvalApiError> {
  let code = 'EVAL_API_ERROR';
  let message = `Dataset API returned HTTP ${res.status}.`;
  try {
    const body = (await res.json()) as { error?: string; message?: string };
    if (body?.error) code = body.error;
    if (body?.message) message = body.message;
  } catch {
    // Non-JSON error body (proxy down, HTML error page): keep the generic message.
  }
  return new EvalApiError(message, res.status, code);
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${EVAL_API_BASE}${path}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new EvalApiError(
      'The dataset API is not reachable. Start the backend with "python backend/app.py".',
      0,
      'EVAL_API_UNREACHABLE'
    );
  }
  if (!res.ok) throw await readError(res);
  return (await res.json()) as T;
}

/** GET /eval/samples with optional filters. */
export function fetchEvalSamples(query: EvalQuery = {}, signal?: AbortSignal): Promise<EvalListResponse> {
  const params = new URLSearchParams();
  if (query.lang) params.set('lang', query.lang);
  if (query.mediaType) params.set('media_type', query.mediaType);
  if (query.label) params.set('label', query.label);
  if (typeof query.limit === 'number') params.set('limit', String(query.limit));
  if (typeof query.offset === 'number') params.set('offset', String(query.offset));
  const qs = params.toString();
  return getJson<EvalListResponse>(`/eval/samples${qs ? `?${qs}` : ''}`, signal);
}

/** GET /eval/summary — totals and counts for the whole visible dataset. */
export function fetchEvalSummary(signal?: AbortSignal): Promise<EvalSummary> {
  return getJson<EvalSummary>('/eval/summary', signal);
}

/** Human-readable file size: "187 KB", "1.4 MB". */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

import type { Lang } from '../i18n'
import { apiUrl } from './apiBase'

export type Verdict = 'REAL' | 'CAUTION' | 'LIKELY_AI'
export type ScamRisk = 'low' | 'medium' | 'high'
export type MediaKind = 'photo' | 'video' | 'voice' | 'text' | 'url'

export interface AnalyzeResult {
  verdict: Verdict
  scam_risk: ScamRisk
  clues: [string, string]
  spokenText: string
  shareSummary: string
  uncertaintyNote: string
  nextStep: string
  engine: string
  isDemo?: boolean
  mediaType?: MediaKind
  _debug?: { ai_probability: number | null }
}

export class ApiError extends Error {
  status: number
  code: string
  constructor(message: string, status: number, code: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function analyzeMediaFile(
  file: File,
  mediaType: 'photo' | 'video' | 'voice',
  lang: Lang,
  signal?: AbortSignal,
): Promise<AnalyzeResult> {
  const form = new FormData()
  form.append('file', file)
  form.append('media_type', mediaType)
  form.append('lang', lang)

  const res = await fetch(apiUrl('/analyze'), { method: 'POST', body: form, signal })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data.code || 'ERROR')
  }
  return { ...data, mediaType } as AnalyzeResult
}

export async function analyzeTextOrUrl(
  input: string,
  mediaType: 'text' | 'url',
  lang: Lang,
  signal?: AbortSignal,
): Promise<AnalyzeResult> {
  const body = mediaType === 'url' ? { media_type: 'url', url: input, lang } : { media_type: 'text', text: input, lang }
  const res = await fetch(apiUrl('/analyze'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data.code || 'ERROR')
  }
  return { ...data, mediaType } as AnalyzeResult
}

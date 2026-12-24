import { apiUrl } from './apiBase'

export interface EvalCounts {
  byFolder: Record<string, number>
  byMediaType: Record<string, number>
  byLanguage: Record<string, number>
}

export interface EvalSummary {
  total: number
  totalBytes: number
  counts: EvalCounts
}

export interface EvalSample {
  id: string
  filename: string
  name: string
  label: string
  mediaType: string
  language: string
  source: string
  licence: string
  expected: string
  sizeBytes: number
  fileUrl: string
}

export interface EvalSamplesResponse {
  total: number
  limit: number
  offset: number
  counts: EvalCounts
  items: EvalSample[]
}

export async function fetchEvalSummary(): Promise<EvalSummary> {
  const res = await fetch(apiUrl('/eval/summary'))
  if (!res.ok) throw new Error(`Failed to load dataset summary (${res.status})`)
  return res.json()
}

export async function fetchEvalSamples(params: {
  lang?: string
  mediaType?: string
  label?: string
  limit?: number
  offset?: number
}): Promise<EvalSamplesResponse> {
  const qs = new URLSearchParams()
  if (params.lang) qs.set('lang', params.lang)
  if (params.mediaType) qs.set('media_type', params.mediaType)
  if (params.label) qs.set('label', params.label)
  qs.set('limit', String(params.limit ?? 12))
  qs.set('offset', String(params.offset ?? 0))
  const res = await fetch(apiUrl(`/eval/samples?${qs.toString()}`))
  if (!res.ok) throw new Error(`Failed to load dataset samples (${res.status})`)
  return res.json()
}

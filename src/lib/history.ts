import type { AnalyzeResult, MediaKind, ScamRisk, Verdict } from './api'

const KEY = 'nova_ai_lens_history_v1'

export interface HistoryEntry {
  id: string
  timestamp: string
  mediaType: MediaKind
  verdict: Verdict
  scam_risk: ScamRisk
  clues: [string, string]
  nextStep: string
  engine: string
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveHistoryEntry(result: AnalyzeResult): void {
  if (result.isDemo) return
  const entry: HistoryEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    mediaType: result.mediaType || 'photo',
    verdict: result.verdict,
    scam_risk: result.scam_risk,
    clues: result.clues,
    nextStep: result.nextStep,
    engine: result.engine,
  }
  const next = [entry, ...loadHistory()].slice(0, 50)
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // ignore storage quota errors
  }
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}

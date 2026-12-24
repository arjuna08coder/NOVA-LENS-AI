import type { Verdict, AnalysisResult } from './api';

export interface CheckRecord {
  id: string;
  mediaType: 'photo' | 'video' | 'voice';
  verdict: Verdict;
  clues: [string, string];
  spokenText: string;
  audioUrl?: string;
  shareSummary: string;
  uncertaintyNote: string;
  createdAt: number;
}

export interface TrustedContact {
  name: string;
  phone: string;
}

const HISTORY_KEY = 'nova_lens_history_v1';
const CONTACT_KEY = 'nova_lens_contact_v1';
const LANG_KEY = 'nova_lens_lang_v1';

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function getHistory(): CheckRecord[] {
  if (!isBrowser()) return [];
  const raw = localStorage.getItem(HISTORY_KEY);
  const parsed = safeParse<CheckRecord[]>(raw, []);
  return Array.isArray(parsed) ? parsed : [];
}

export function saveCheck(
  mediaType: 'photo' | 'video' | 'voice',
  result: AnalysisResult
): CheckRecord {
  const record: CheckRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    mediaType,
    verdict: result.verdict,
    clues: result.clues,
    spokenText: result.spokenText,
    audioUrl: result.audioUrl,
    shareSummary: result.shareSummary,
    uncertaintyNote: result.uncertaintyNote,
    createdAt: Date.now(),
  };

  if (isBrowser()) {
    const existing = getHistory();
    const next = [record, ...existing].slice(0, 100);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  }

  return record;
}

export function deleteCheck(id: string): void {
  if (!isBrowser()) return;
  const existing = getHistory();
  const next = existing.filter((r) => r.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}

export function clearHistory(): void {
  if (!isBrowser()) return;
  localStorage.removeItem(HISTORY_KEY);
}

export function getTrustedContact(): TrustedContact | null {
  if (!isBrowser()) return null;
  const raw = localStorage.getItem(CONTACT_KEY);
  const parsed = safeParse<TrustedContact | null>(raw, null);
  if (parsed && typeof parsed.name === 'string' && typeof parsed.phone === 'string') {
    return parsed;
  }
  return null;
}

export function setTrustedContact(contact: TrustedContact): void {
  if (!isBrowser()) return;
  localStorage.setItem(CONTACT_KEY, JSON.stringify(contact));
}

export function removeTrustedContact(): void {
  if (!isBrowser()) return;
  localStorage.removeItem(CONTACT_KEY);
}

export function getStoredLanguage(): string | null {
  if (!isBrowser()) return null;
  return localStorage.getItem(LANG_KEY);
}

export function setStoredLanguage(lang: string): void {
  if (!isBrowser()) return;
  localStorage.setItem(LANG_KEY, lang);
}
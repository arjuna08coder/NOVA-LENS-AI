import en from './en.json'
import ta from './ta.json'
import hi from './hi.json'

export type Lang = 'en' | 'ta' | 'hi'
export type Translations = typeof en

export const dictionaries: Record<Lang, Translations> = { en, ta, hi }

export const LANG_LABELS: Record<Lang, string> = {
  en: 'English',
  hi: 'हिन्दी',
  ta: 'தமிழ்',
}

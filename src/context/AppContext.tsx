import React, { createContext, useContext, useEffect, useState } from 'react'
import { dictionaries, type Lang, type Translations } from '../i18n'
import type { AnalyzeResult } from '../lib/api'

export type PendingCheck =
  | { kind: 'file'; file: File; mediaType: 'photo' | 'video' | 'voice' }
  | { kind: 'text'; text: string }
  | { kind: 'url'; url: string }

interface AppState {
  lang: Lang
  setLang: (lang: Lang) => void
  t: Translations
  textLarge: boolean
  toggleTextSize: () => void
  pendingCheck: PendingCheck | null
  setPendingCheck: (p: PendingCheck | null) => void
  lastResult: AnalyzeResult | null
  setLastResult: (r: AnalyzeResult | null) => void
  privacyAccepted: boolean
  acceptPrivacy: () => void
  demoUser: string | null
  setDemoUser: (name: string | null) => void
  openDemoPreset: (verdict: 'REAL' | 'CAUTION' | 'LIKELY_AI') => AnalyzeResult
}

const AppContext = createContext<AppState | null>(null)

const LANG_KEY = 'nova_lang_v1'
const SIZE_KEY = 'nova_text_large_v1'
const PRIVACY_KEY = 'nova_privacy_ok_v1'
const DEMO_USER_KEY = 'nova_demo_user_v1'

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem(LANG_KEY)
    return saved === 'hi' || saved === 'ta' ? saved : 'en'
  })
  const [textLarge, setTextLarge] = useState<boolean>(() => localStorage.getItem(SIZE_KEY) === '1')
  const [pendingCheck, setPendingCheck] = useState<PendingCheck | null>(null)
  const [lastResult, setLastResult] = useState<AnalyzeResult | null>(null)
  const [privacyAccepted, setPrivacyAccepted] = useState<boolean>(() => localStorage.getItem(PRIVACY_KEY) === '1')
  const [demoUser, setDemoUserState] = useState<string | null>(() => localStorage.getItem(DEMO_USER_KEY))

  useEffect(() => {
    document.documentElement.classList.toggle('text-large', textLarge)
    localStorage.setItem(SIZE_KEY, textLarge ? '1' : '0')
  }, [textLarge])

  const setLang = (next: Lang) => {
    setLangState(next)
    localStorage.setItem(LANG_KEY, next)
  }

  const acceptPrivacy = () => {
    setPrivacyAccepted(true)
    localStorage.setItem(PRIVACY_KEY, '1')
  }

  const setDemoUser = (name: string | null) => {
    setDemoUserState(name)
    if (name) localStorage.setItem(DEMO_USER_KEY, name)
    else localStorage.removeItem(DEMO_USER_KEY)
  }

  const t = dictionaries[lang]

  const openDemoPreset = (verdict: 'REAL' | 'CAUTION' | 'LIKELY_AI'): AnalyzeResult => {
    const preset: AnalyzeResult = {
      verdict,
      scam_risk: verdict === 'LIKELY_AI' ? 'high' : verdict === 'CAUTION' ? 'medium' : 'low',
      clues:
        verdict === 'LIKELY_AI'
          ? ['DEMO: Asks for an OTP and threatens a "digital arrest".', 'DEMO: Voice rhythm sounds unnatural.']
          : verdict === 'CAUTION'
            ? ['DEMO: Some urgent wording was noticed.', 'DEMO: Confirm the caller on a saved number.']
            : ['DEMO: No strong signs of AI fakery or scam wording.', 'DEMO: Always confirm money requests by phone.'],
      spokenText: t.demoBanner,
      shareSummary: `${t.demoBanner} (${t.verdict[verdict]})`,
      uncertaintyNote: t.demoBanner,
      nextStep: t.verdict.alwaysRule,
      engine: 'demo-preset',
      isDemo: true,
      mediaType: 'voice',
      _debug: { ai_probability: null },
    }
    setLastResult(preset)
    return preset
  }

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t,
        textLarge,
        toggleTextSize: () => setTextLarge((v) => !v),
        pendingCheck,
        setPendingCheck,
        lastResult,
        setLastResult,
        privacyAccepted,
        acceptPrivacy,
        demoUser,
        setDemoUser,
        openDemoPreset,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp(): AppState {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}

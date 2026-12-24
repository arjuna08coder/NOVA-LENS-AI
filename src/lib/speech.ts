import type { Lang } from '../i18n'

const LANG_TAGS: Record<Lang, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
}

export function hasVoiceForLang(lang: Lang): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false
  const voices = window.speechSynthesis.getVoices()
  if (voices.length === 0) return true // voices may load asynchronously
  const prefix = lang.toLowerCase()
  return voices.some((v) => v.lang.toLowerCase().startsWith(prefix))
}

export function speakText(
  text: string,
  lang: Lang,
  onEnd?: () => void,
): { started: boolean; voiceAvailable: boolean } {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { started: false, voiceAvailable: false }
  }
  window.speechSynthesis.cancel()
  const voices = window.speechSynthesis.getVoices()
  const targetPrefix = lang.toLowerCase()
  const match = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix))
  if (voices.length > 0 && !match) {
    return { started: false, voiceAvailable: false }
  }
  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = LANG_TAGS[lang]
  if (match) utter.voice = match
  utter.rate = 0.92
  utter.onend = () => onEnd?.()
  utter.onerror = () => onEnd?.()
  window.speechSynthesis.speak(utter)
  return { started: true, voiceAvailable: true }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

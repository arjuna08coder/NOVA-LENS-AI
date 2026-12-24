import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, AlertTriangle, ShieldAlert, Volume2, Square, Share2, Download, Users, PhoneCall, Search } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { speakText, stopSpeaking } from '../lib/speech'
import { generateWarningCardPng } from '../lib/warningCard'

export default function VerdictPage() {
  const { lastResult, lang, t } = useApp()
  const [speaking, setSpeaking] = useState(false)
  const [noVoiceMsg, setNoVoiceMsg] = useState(false)
  const [cardUrl, setCardUrl] = useState<string | null>(null)

  useEffect(() => () => stopSpeaking(), [])

  if (!lastResult) {
    return (
      <div className="bg-white border rounded-2xl p-6 flex flex-col gap-4 text-center">
        <p className="font-semibold">{t.history.empty}</p>
        <Link to="/" className="tap-target rounded-xl bg-brand text-white font-bold flex items-center justify-center">
          {t.backHome}
        </Link>
      </div>
    )
  }

  const style = {
    REAL: { bg: 'bg-green-50 border-safe text-safe', badge: 'bg-safe text-white', Icon: ShieldCheck },
    CAUTION: { bg: 'bg-orange-50 border-caution text-caution', badge: 'bg-caution text-white', Icon: AlertTriangle },
    LIKELY_AI: { bg: 'bg-red-50 border-danger text-danger', badge: 'bg-danger text-white', Icon: ShieldAlert },
  }[lastResult.verdict]

  const riskLabel = { low: t.verdict.riskLow, medium: t.verdict.riskMedium, high: t.verdict.riskHigh }[lastResult.scam_risk]
  const riskColor =
    lastResult.scam_risk === 'high'
      ? 'bg-danger text-white'
      : lastResult.scam_risk === 'medium'
        ? 'bg-caution text-white'
        : 'bg-slate-200 text-slate-900'

  const handleReadAloud = () => {
    if (speaking) {
      stopSpeaking()
      setSpeaking(false)
      return
    }
    const text = `${t.verdict[lastResult.verdict]}. ${lastResult.spokenText} ${lastResult.clues.join('. ')} ${lastResult.nextStep}`
    const res = speakText(text, lang, () => setSpeaking(false))
    if (!res.voiceAvailable) {
      setNoVoiceMsg(true)
      setSpeaking(false)
    } else {
      setNoVoiceMsg(false)
      setSpeaking(res.started)
    }
  }

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: t.appName, text: lastResult.shareSummary })
        return
      } catch {
        // user cancelled or unavailable
      }
    }
    await navigator.clipboard?.writeText(lastResult.shareSummary).catch(() => {})
  }

  const handleDownloadCard = () => {
    const dataUrl = generateWarningCardPng(lastResult, t)
    setCardUrl(dataUrl)
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = `nova-ai-lens-warning-${lastResult.verdict.toLowerCase()}.png`
    a.click()
  }

  const Icon = style.Icon

  return (
    <div className="flex flex-col gap-4">
      <section className={`border-2 rounded-2xl p-5 flex flex-col gap-3 ${style.bg}`}>
        <div className="flex items-center gap-3">
          <Icon className="w-12 h-12 shrink-0" aria-hidden="true" />
          <div>
            <h1 className="text-2xl font-bold">{t.verdict[lastResult.verdict]}</h1>
            <span className={`inline-block mt-1 px-3 py-0.5 rounded-full text-sm font-bold ${riskColor}`}>
              {t.verdict.scamRisk}: {riskLabel}
            </span>
          </div>
        </div>
        <p className="text-ink font-medium">{lastResult.spokenText}</p>
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-2">
        <h2 className="font-bold text-xl">{t.verdict.cluesTitle}</h2>
        <ul className="list-disc pl-6 space-y-2 text-ink">
          {lastResult.clues.map((clue, idx) => (
            <li key={idx}>{clue}</li>
          ))}
        </ul>
      </section>

      <section className="bg-brand-light border border-brand rounded-2xl p-5 flex flex-col gap-2">
        <h2 className="font-bold text-xl text-brand-dark">{t.verdict.nextStepTitle}</h2>
        <p className="font-semibold text-ink">{lastResult.nextStep}</p>
        <p className="text-sm text-slate-700 mt-1">{lastResult.uncertaintyNote}</p>
        <p className="text-sm font-bold text-brand-dark mt-1">{t.verdict.alwaysRule}</p>
      </section>

      {noVoiceMsg && (
        <div className="bg-amber-50 border border-amber-400 rounded-xl p-3 text-amber-950 font-medium">
          {t.verdict.noVoice}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleReadAloud}
          className="tap-target rounded-xl bg-brand text-white font-bold px-4 flex items-center justify-center gap-2"
        >
          {speaking ? <Square className="w-5 h-5" aria-hidden="true" /> : <Volume2 className="w-6 h-6" aria-hidden="true" />}
          <span>{speaking ? t.verdict.stopReading : t.verdict.readAloud}</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="tap-target rounded-xl bg-slate-900 text-white font-bold px-4 flex items-center justify-center gap-2"
        >
          <Share2 className="w-5 h-5" aria-hidden="true" />
          <span>{t.verdict.share}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadCard}
          className="tap-target rounded-xl border-2 border-brand text-brand font-bold px-4 flex items-center justify-center gap-2 bg-white"
        >
          <Download className="w-5 h-5" aria-hidden="true" />
          <span>{t.verdict.downloadCard}</span>
        </button>

        <Link
          to="/family-alert"
          className="tap-target rounded-xl border-2 border-caution text-caution font-bold px-4 flex items-center justify-center gap-2 bg-white"
        >
          <Users className="w-5 h-5" aria-hidden="true" />
          <span>{t.verdict.alertFamily}</span>
        </Link>
      </div>

      {cardUrl && (
        <img src={cardUrl} alt="Warning card preview" className="w-full rounded-xl border border-slate-300 shadow-sm" />
      )}

      {(lastResult.mediaType === 'photo' || lastResult.mediaType === 'video') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href="https://lens.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="tap-target rounded-xl border border-slate-300 bg-white text-ink font-semibold px-4 flex items-center justify-center gap-2 hover:bg-slate-50"
          >
            <Search className="w-5 h-5 text-brand" aria-hidden="true" />
            <span>Check on Google Lens</span>
          </a>
          <a
            href="https://tineye.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="tap-target rounded-xl border border-slate-300 bg-white text-ink font-semibold px-4 flex items-center justify-center gap-2 hover:bg-slate-50"
          >
            <Search className="w-5 h-5 text-brand" aria-hidden="true" />
            <span>Check on TinEye</span>
          </a>
        </div>
      )}

      <Link
        to="/help"
        className="tap-target rounded-xl bg-danger text-white font-bold px-4 flex items-center justify-center gap-2"
      >
        <PhoneCall className="w-5 h-5" aria-hidden="true" />
        <span>{t.home.alreadySentMoney}</span>
      </Link>

      <div className="flex items-center justify-between text-sm text-slate-600 px-1">
        <span>
          {t.verdict.checkedBy}: {lastResult.engine}
        </span>
        <Link to="/" className="font-bold text-brand underline">
          {t.verdict.checkAnother}
        </Link>
      </div>
    </div>
  )
}

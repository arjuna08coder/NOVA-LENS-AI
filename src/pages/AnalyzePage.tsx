import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Loader2, AlertCircle } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { analyzeMediaFile, analyzeTextOrUrl } from '../lib/api'
import { saveHistoryEntry } from '../lib/history'

export default function AnalyzePage() {
  const { pendingCheck, lang, t, setLastResult } = useApp()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const runCheck = useCallback(async () => {
    if (!pendingCheck) {
      navigate('/', { replace: true })
      return
    }
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setError(null)

    try {
      const result =
        pendingCheck.kind === 'file'
          ? await analyzeMediaFile(pendingCheck.file, pendingCheck.mediaType, lang, ctrl.signal)
          : pendingCheck.kind === 'text'
            ? await analyzeTextOrUrl(pendingCheck.text, 'text', lang, ctrl.signal)
            : await analyzeTextOrUrl(pendingCheck.url, 'url', lang, ctrl.signal)

      saveHistoryEntry(result)
      setLastResult(result)
      navigate('/verdict', { replace: true })
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : t.analyze.errorTitle)
    }
  }, [pendingCheck, lang, navigate, setLastResult, t.analyze.errorTitle])

  useEffect(() => {
    runCheck()
    return () => abortRef.current?.abort()
  }, [runCheck])

  const handleCancel = () => {
    abortRef.current?.abort()
    navigate('/')
  }

  if (error) {
    return (
      <div className="bg-red-50 border-2 border-danger rounded-2xl p-6 flex flex-col gap-4">
        <div className="flex items-center gap-3 text-danger">
          <AlertCircle className="w-9 h-9 shrink-0" aria-hidden="true" />
          <h1 className="text-2xl font-bold">{t.analyze.errorTitle}</h1>
        </div>
        <p className="text-ink font-medium">{error}</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <button type="button" onClick={runCheck} className="tap-target flex-1 rounded-xl bg-brand text-white font-bold px-5">
            {t.tryAgain}
          </button>
          <Link to="/" className="tap-target flex-1 rounded-xl border-2 border-slate-400 text-ink font-bold px-5 flex items-center justify-center">
            {t.backHome}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-8 flex flex-col items-center text-center gap-4 shadow-sm">
      <Loader2 className="w-14 h-14 text-brand animate-spin" aria-hidden="true" />
      <h1 className="text-2xl font-bold">{t.analyze.title}</h1>
      <p className="text-slate-700">{t.analyze.subtitle}</p>
      <button type="button" onClick={handleCancel} className="tap-target rounded-xl border-2 border-slate-400 px-6 font-bold mt-2">
        {t.cancel}
      </button>
    </div>
  )
}

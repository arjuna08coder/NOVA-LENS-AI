import { useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { QUIZ_QUESTIONS } from '../lib/quizData'

export default function PracticePage() {
  const { lang, t } = useApp()
  const questions = QUIZ_QUESTIONS[lang]
  const [index, setIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [answered, setAnswered] = useState<boolean | null>(null)

  const current = questions[index]
  const done = index >= questions.length

  const choose = (pickScam: boolean) => {
    if (answered !== null) return
    const ok = pickScam === current.isScam
    setAnswered(ok)
    if (ok) setScore((s) => s + 1)
  }

  const next = () => {
    setAnswered(null)
    setIndex((i) => i + 1)
  }

  const restart = () => {
    setAnswered(null)
    setIndex(0)
    setScore(0)
  }

  if (done) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center flex flex-col gap-4">
        <h1 className="text-2xl font-bold">{t.practice.title}</h1>
        <p className="text-xl font-bold text-brand">
          {t.practice.score}: {score} / {questions.length}
        </p>
        <button type="button" onClick={restart} className="tap-target rounded-xl bg-brand text-white font-bold">
          {t.practice.restart}
        </button>
      </div>
    )
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">{t.practice.title}</h1>
        <p className="text-slate-600">{t.practice.desc}</p>
      </div>

      <div className="text-sm font-bold text-brand">
        {index + 1} / {questions.length}
      </div>

      <p className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-lg font-medium">{current.prompt}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          disabled={answered !== null}
          onClick={() => choose(true)}
          className="tap-target rounded-xl bg-danger text-white font-bold disabled:opacity-50"
        >
          {t.practice.scamBtn}
        </button>
        <button
          type="button"
          disabled={answered !== null}
          onClick={() => choose(false)}
          className="tap-target rounded-xl bg-safe text-white font-bold disabled:opacity-50"
        >
          {t.practice.safeBtn}
        </button>
      </div>

      {answered !== null && (
        <div className={`rounded-xl p-4 border-2 flex flex-col gap-2 ${answered ? 'bg-green-50 border-safe' : 'bg-red-50 border-danger'}`}>
          <div className={`font-bold flex items-center gap-2 ${answered ? 'text-safe' : 'text-danger'}`}>
            {answered ? <CheckCircle2 className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
            <span>{answered ? t.practice.correct : t.practice.wrong}</span>
          </div>
          <p className="text-ink">{current.explain}</p>
          <button type="button" onClick={next} className="tap-target rounded-xl bg-brand text-white font-bold mt-2">
            {t.practice.nextQ}
          </button>
        </div>
      )}
    </div>
  )
}

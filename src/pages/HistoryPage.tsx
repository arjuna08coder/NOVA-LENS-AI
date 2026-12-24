import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { clearHistory, loadHistory } from '../lib/history'

export default function HistoryPage() {
  const { t } = useApp()
  const [items, setItems] = useState(() => loadHistory())

  const handleClear = () => {
    clearHistory()
    setItems([])
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t.history.title}</h1>
          <p className="text-slate-700">{t.history.desc}</p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="px-4 rounded-xl border-2 border-danger text-danger font-bold flex items-center gap-2 shrink-0"
          >
            <Trash2 className="w-5 h-5" aria-hidden="true" />
            <span>{t.history.deleteAll}</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-slate-600 font-medium">
          {t.history.empty}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <article key={item.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-lg">{t.verdict[item.verdict]}</span>
                <span className="text-sm text-slate-500">{new Date(item.timestamp).toLocaleString()}</span>
              </div>
              <div className="text-sm font-semibold text-slate-700">
                {item.mediaType.toUpperCase()} • {t.verdict.scamRisk}: {item.scam_risk}
              </div>
              <ul className="list-disc pl-5 text-sm text-slate-800 mt-1">
                {item.clues.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

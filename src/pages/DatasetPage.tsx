import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { apiUrl } from '../lib/apiBase'
import { fetchEvalSamples, fetchEvalSummary, type EvalSample, type EvalSummary } from '../lib/evalApi'

const PAGE_SIZE = 12

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function DatasetPage() {
  const { t } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const [summary, setSummary] = useState<EvalSummary | null>(null)
  const [items, setItems] = useState<EvalSample[]>([])
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<EvalSample | null>(null)

  const lang = searchParams.get('lang') || ''
  const media = searchParams.get('media') || ''
  const label = searchParams.get('label') || ''
  const offset = Math.max(0, Number(searchParams.get('offset') || '0') || 0)

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'offset') next.delete('offset')
    setSearchParams(next)
  }

  useEffect(() => {
    fetchEvalSummary()
      .then(setSummary)
      .catch((err) => setError(err.message))
  }, [])

  useEffect(() => {
    setError(null)
    fetchEvalSamples({ lang, mediaType: media, label, limit: PAGE_SIZE, offset })
      .then((res) => {
        setItems(res.items)
        setTotal(res.total)
      })
      .catch((err) => setError(err.message))
  }, [lang, media, label, offset])

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t.dataset.title}</h1>

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white border rounded-xl p-3">
            <div className="text-sm text-slate-600">{t.dataset.totalFiles}</div>
            <div className="text-2xl font-bold">{summary.total}</div>
          </div>
          <div className="bg-white border rounded-xl p-3">
            <div className="text-sm text-slate-600">{t.dataset.totalSize}</div>
            <div className="text-2xl font-bold">{formatBytes(summary.totalBytes)}</div>
          </div>
          <div className="bg-white border rounded-xl p-3 col-span-2 text-sm">
            <div className="font-semibold">
              {Object.entries(summary.counts.byMediaType)
                .map(([k, v]) => `${k}: ${v}`)
                .join(' • ')}
            </div>
            <div className="text-slate-600 mt-1">
              {Object.entries(summary.counts.byLanguage)
                .map(([k, v]) => `${k}: ${v}`)
                .join(' • ')}
            </div>
          </div>
        </div>
      )}

      {/* Filter chips synced to URL */}
      <div className="bg-white border rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex flex-wrap gap-2 items-center">
          <span className="font-bold mr-1">{t.dataset.language}:</span>
          {['', 'en', 'hi', 'ta'].map((v) => (
            <button
              key={v || 'all'}
              type="button"
              onClick={() => updateFilter('lang', v)}
              className={`px-3 rounded-full border font-semibold ${
                lang === v ? 'bg-brand text-white border-brand' : 'bg-white border-slate-300'
              }`}
            >
              {v || t.dataset.all}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <span className="font-bold mr-1">{t.dataset.media}:</span>
          {['', 'photo', 'audio', 'video'].map((v) => (
            <button
              key={v || 'all'}
              type="button"
              onClick={() => updateFilter('media', v)}
              className={`px-3 rounded-full border font-semibold ${
                media === v ? 'bg-brand text-white border-brand' : 'bg-white border-slate-300'
              }`}
            >
              {v || t.dataset.all}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <span className="font-bold mr-1">{t.dataset.label}:</span>
          {['', 'real', 'fake', 'scam'].map((v) => (
            <button
              key={v || 'all'}
              type="button"
              onClick={() => updateFilter('label', v)}
              className={`px-3 rounded-full border font-semibold ${
                label === v ? 'bg-brand text-white border-brand' : 'bg-white border-slate-300'
              }`}
            >
              {v || t.dataset.all}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="bg-red-50 border border-danger text-danger rounded-xl p-3 font-semibold">{error}</div>}

      {items.length === 0 ? (
        <div className="bg-white border rounded-2xl p-6 text-center text-slate-600">{t.dataset.empty}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {items.map((item) => (
            <article key={item.id} className="bg-white border rounded-2xl p-4 flex flex-col gap-2">
              <div className="font-bold break-all">{item.name}</div>
              <div className="text-sm text-slate-700">
                {item.label} • {item.mediaType} • {item.language} • {formatBytes(item.sizeBytes)}
              </div>
              <div className="text-xs text-slate-500">
                {item.source} ({item.licence})
              </div>
              {item.mediaType === 'audio' && (
                <audio controls preload="none" src={apiUrl(item.fileUrl)} className="w-full mt-1" />
              )}
              {item.mediaType === 'photo' && (
                <button
                  type="button"
                  onClick={() => setPreview(item)}
                  className="mt-1 rounded-lg overflow-hidden border border-slate-200"
                >
                  <img src={apiUrl(item.fileUrl)} alt={item.name} className="w-full h-40 object-cover" loading="lazy" />
                </button>
              )}
              {item.mediaType === 'video' && (
                <video controls preload="none" src={apiUrl(item.fileUrl)} className="w-full rounded-lg mt-1" />
              )}
            </article>
          ))}
        </div>
      )}

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={offset <= 0}
            onClick={() => updateFilter('offset', String(Math.max(0, offset - PAGE_SIZE)))}
            className="tap-target px-5 rounded-xl border border-slate-300 bg-white font-bold disabled:opacity-40"
          >
            {t.dataset.prev}
          </button>
          <span className="font-semibold">
            {offset + 1}–{Math.min(total, offset + PAGE_SIZE)} / {total}
          </span>
          <button
            type="button"
            disabled={offset + PAGE_SIZE >= total}
            onClick={() => updateFilter('offset', String(offset + PAGE_SIZE))}
            className="tap-target px-5 rounded-xl border border-slate-300 bg-white font-bold disabled:opacity-40"
          >
            {t.dataset.next}
          </button>
        </div>
      )}

      {preview && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreview(null)}
        >
          <div className="bg-white rounded-2xl p-4 max-w-2xl w-full flex flex-col gap-3" onClick={(e) => e.stopPropagation()}>
            <img src={apiUrl(preview.fileUrl)} alt={preview.name} className="w-full max-h-[70vh] object-contain rounded-lg" />
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold break-all">{preview.name}</span>
              <button type="button" onClick={() => setPreview(null)} className="px-4 rounded-xl bg-brand text-white font-bold">
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

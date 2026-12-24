import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Camera, Mic, MessageSquareWarning, PhoneCall, Database, GraduationCap, Link2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import heroVideo from '../assets/nova-hero.mp4'
import heroPoster from '../assets/nova-hero-poster.jpg'

export default function HomePage() {
  const { t, setPendingCheck, privacyAccepted, acceptPrivacy } = useApp()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const photoRef = useRef<HTMLInputElement>(null)
  const voiceRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [pasteText, setPasteText] = useState('')
  const [sharedNotice, setSharedNotice] = useState(false)
  const [showPosterOnly, setShowPosterOnly] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  // PWA Web Share Target handler (GET /?title=...&text=...&url=...)
  useEffect(() => {
    const shared = [searchParams.get('text'), searchParams.get('url'), searchParams.get('title')]
      .filter(Boolean)
      .join(' ')
      .trim()
    if (shared) {
      setPasteText(shared)
      setSharedNotice(true)
    }
  }, [searchParams])

  // Autoplay hero video; fall back to poster immediately if blocked.
  useEffect(() => {
    if (showPosterOnly || !videoRef.current) return
    const p = videoRef.current.play()
    if (p && typeof p.catch === 'function') {
      p.catch(() => setShowPosterOnly(true))
    }
  }, [showPosterOnly])

  const handlePhotoVideo = (file: File | undefined) => {
    if (!file) return
    const isVideo = file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name)
    setPendingCheck({ kind: 'file', file, mediaType: isVideo ? 'video' : 'photo' })
    navigate('/analyze')
  }

  const handleVoice = (file: File | undefined) => {
    if (!file) return
    setPendingCheck({ kind: 'file', file, mediaType: 'voice' })
    navigate('/analyze')
  }

  const handleCheckText = () => {
    const val = pasteText.trim()
    if (!val) return
    setPendingCheck({ kind: 'text', text: val })
    navigate('/analyze')
  }

  const handleCheckLink = () => {
    const val = pasteText.trim()
    if (!val) return
    setPendingCheck({ kind: 'url', url: val })
    navigate('/analyze')
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Hero banner: never blocks buttons while playing */}
      <section className="relative rounded-2xl overflow-hidden bg-brand-dark text-white min-h-[210px] flex items-end shadow">
        {showPosterOnly ? (
          <img src={heroPoster} alt="" className="absolute inset-0 w-full h-full object-cover opacity-80" />
        ) : (
          <video
            ref={videoRef}
            src={heroVideo}
            poster={heroPoster}
            muted
            playsInline
            preload="metadata"
            onError={() => setShowPosterOnly(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
        <div className="relative p-5">
          <h1 className="text-2xl font-bold leading-snug">{t.appName}</h1>
          <p className="text-base text-slate-100 mt-1">{t.tagline}</p>
        </div>
      </section>

      {/* First-upload plain-language privacy disclosure */}
      {!privacyAccepted && (
        <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-4 flex flex-col gap-3">
          <p className="text-amber-950 font-medium">{t.home.privacyNote}</p>
          <button
            type="button"
            onClick={acceptPrivacy}
            className="tap-target rounded-xl bg-brand text-white font-bold px-4 hover:bg-brand-dark"
          >
            {t.home.acceptPrivacy}
          </button>
        </div>
      )}

      {sharedNotice && (
        <div className="bg-brand-light border border-brand rounded-xl p-3 font-semibold text-brand-dark">
          {t.home.shareReceived}
        </div>
      )}

      {/* Hidden pickers */}
      <input
        ref={photoRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          handlePhotoVideo(e.target.files?.[0])
          e.currentTarget.value = ''
        }}
      />
      <input
        ref={voiceRef}
        type="file"
        accept="audio/*,.opus,.ogg,.m4a,.wav,.mp3"
        className="hidden"
        onChange={(e) => {
          handleVoice(e.target.files?.[0])
          e.currentTarget.value = ''
        }}
      />

      {/* Primary actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => photoRef.current?.click()}
          className="tap-target rounded-xl bg-brand hover:bg-brand-dark text-white font-bold px-5 py-4 flex items-center justify-center gap-3 shadow-sm"
        >
          <Camera className="w-7 h-7 shrink-0" aria-hidden="true" />
          <span>{t.home.photoVideo}</span>
        </button>

        <button
          type="button"
          onClick={() => voiceRef.current?.click()}
          className="tap-target rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold px-5 py-4 flex items-center justify-center gap-3 shadow-sm"
        >
          <Mic className="w-7 h-7 shrink-0" aria-hidden="true" />
          <span>{t.home.voiceNote}</span>
        </button>
      </div>

      {/* Paste a message or link */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col gap-3">
        <label htmlFor="paste-box" className="font-bold flex items-center gap-2">
          <MessageSquareWarning className="w-6 h-6 text-brand shrink-0" aria-hidden="true" />
          <span>{t.home.pasteLabel}</span>
        </label>
        <textarea
          id="paste-box"
          rows={3}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder={t.home.pastePlaceholder}
          className="w-full rounded-xl border border-slate-300 p-3 text-base focus:outline-none focus:ring-2 focus:ring-brand"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!pasteText.trim()}
            onClick={handleCheckText}
            className="tap-target rounded-xl bg-brand text-white font-bold px-4 disabled:opacity-40"
          >
            {t.home.checkText}
          </button>
          <button
            type="button"
            disabled={!pasteText.trim()}
            onClick={handleCheckLink}
            className="tap-target rounded-xl border-2 border-brand text-brand font-bold px-4 flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <Link2 className="w-5 h-5" aria-hidden="true" />
            <span>{t.home.checkLink}</span>
          </button>
        </div>
      </section>

      {/* Emergency help button */}
      <Link
        to="/help"
        className="tap-target rounded-xl bg-danger text-white font-bold px-5 py-4 flex items-center justify-center gap-3 shadow-sm hover:bg-red-900"
      >
        <PhoneCall className="w-6 h-6 shrink-0" aria-hidden="true" />
        <span>{t.home.alreadySentMoney}</span>
      </Link>

      {/* Secondary links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link
          to="/dataset"
          className="tap-target rounded-xl bg-white border border-slate-300 px-4 py-3 flex items-center gap-3 font-semibold hover:bg-slate-50"
        >
          <Database className="w-6 h-6 text-brand shrink-0" aria-hidden="true" />
          <span>{t.home.datasetLink}</span>
        </Link>
        <Link
          to="/practice"
          className="tap-target rounded-xl bg-white border border-slate-300 px-4 py-3 flex items-center gap-3 font-semibold hover:bg-slate-50"
        >
          <GraduationCap className="w-6 h-6 text-brand shrink-0" aria-hidden="true" />
          <span>{t.home.practiceLink}</span>
        </Link>
      </div>
    </div>
  )
}

import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Menu, X, ShieldCheck, AlertTriangle, HelpCircle, History, Database, Users, GraduationCap, LogIn } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { LANG_LABELS, type Lang } from '../i18n'

export default function Layout({ children }: { children: React.ReactNode }) {
  const { lang, setLang, t, textLarge, toggleTextSize, openDemoPreset, lastResult } = useApp()
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()

  const goDemo = (verdict: 'REAL' | 'CAUTION' | 'LIKELY_AI') => {
    openDemoPreset(verdict)
    setMenuOpen(false)
    navigate('/verdict')
  }

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <header className="sticky top-0 z-30 bg-brand text-white shadow-sm">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2 font-bold text-lg tracking-tight">
            <ShieldCheck className="w-7 h-7 shrink-0" aria-hidden="true" />
            <span>{t.appName}</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTextSize}
              aria-label={t.textSize}
              className="px-3 rounded-lg bg-brand-dark hover:bg-white/20 font-bold text-base"
            >
              {textLarge ? t.textLarge : t.textNormal}
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={t.menu}
              className="px-3 rounded-lg bg-brand-dark hover:bg-white/20 flex items-center gap-1 font-semibold"
            >
              <Menu className="w-6 h-6" aria-hidden="true" />
              <span className="hidden sm:inline">{t.menu}</span>
            </button>
          </div>
        </div>
      </header>

      {lastResult?.isDemo && (
        <div className="bg-amber-200 text-amber-950 font-bold text-center px-4 py-2 border-b border-amber-400">
          <AlertTriangle className="inline w-5 h-5 mr-2 -mt-0.5" aria-hidden="true" />
          {t.demoBanner}
        </div>
      )}

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-5">{children}</main>

      {menuOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end" role="dialog" aria-modal="true">
          <div className="w-full max-w-xs bg-white h-full overflow-y-auto p-5 flex flex-col gap-3 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <span className="font-bold text-xl">{t.menu}</span>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label={t.close} className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex gap-2" role="group" aria-label="Language">
              {(['en', 'hi', 'ta'] as Lang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`flex-1 rounded-lg font-semibold border ${
                    lang === code ? 'bg-brand text-white border-brand' : 'bg-white text-ink border-slate-300'
                  }`}
                >
                  {LANG_LABELS[code]}
                </button>
              ))}
            </div>

            <nav className="flex flex-col gap-1 mt-1">
              {[
                { to: '/', label: t.nav.home, Icon: ShieldCheck },
                { to: '/family-alert', label: t.nav.family, Icon: Users },
                { to: '/history', label: t.nav.history, Icon: History },
                { to: '/dataset', label: t.nav.dataset, Icon: Database },
                { to: '/practice', label: t.nav.practice, Icon: GraduationCap },
                { to: '/help', label: t.nav.help, Icon: HelpCircle },
                { to: '/login', label: t.nav.login, Icon: LogIn },
              ].map(({ to, label, Icon }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMenuOpen(false)}
                  className="tap-target px-3 rounded-lg flex items-center gap-3 hover:bg-slate-100 font-medium"
                >
                  <Icon className="w-5 h-5 text-brand shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              ))}
            </nav>

            <div className="border-t pt-3 mt-2 flex flex-col gap-2">
              <div className="text-sm font-bold text-slate-600 uppercase">Demo Presets</div>
              <button type="button" onClick={() => goDemo('REAL')} className="tap-target rounded-lg border border-safe text-safe font-semibold px-3 text-left hover:bg-green-50">
                {t.nav.demoReal}
              </button>
              <button type="button" onClick={() => goDemo('CAUTION')} className="tap-target rounded-lg border border-caution text-caution font-semibold px-3 text-left hover:bg-orange-50">
                {t.nav.demoCaution}
              </button>
              <button type="button" onClick={() => goDemo('LIKELY_AI')} className="tap-target rounded-lg border border-danger text-danger font-semibold px-3 text-left hover:bg-red-50">
                {t.nav.demoLikelyAi}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

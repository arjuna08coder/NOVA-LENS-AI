import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Users, History, LogIn, Settings, X, Database } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LANG_NAMES, t } from '../lib/i18n';
import type { Lang } from '../lib/i18n';
import { getEvalCopy } from '../lib/evalCopy';
import { cn } from '../lib/utils';
import { useState } from 'react';

interface DrawerProps {
  onClose: () => void;
}

export default function Drawer({ onClose }: DrawerProps) {
  const navigate = useNavigate();
  const { lang, setLang, trustedContact, setFamilyModalOpen, showDemoPresets, setShowDemoPresets } = useApp();
  const shouldReduceMotion = useReducedMotion();
  const [familyContactName, setFamilyContactName] = useState('');
  const [familyContactPhone, setFamilyContactPhone] = useState('');

  const langs: Lang[] = ['en', 'ta', 'hi'];

  const handleLanguageSelect = (l: Lang) => {
    setLang(l);
    onClose();
  };

  const handleHistory = () => {
    navigate('/history');
    onClose();
  };

  const handleDataset = () => {
    navigate('/dataset');
    onClose();
  };

  const handleLogin = () => {
    navigate('/login');
    onClose();
  };

  const handleDemoPresets = () => {
    setShowDemoPresets(true);
    onClose();
  };

  const handleFamilyContact = () => {
    setFamilyModalOpen(true);
    onClose();
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Drawer header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-gradient-to-r from-blue-900/5 to-transparent">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="chip-gradient w-9 h-9 rounded-xl flex items-center justify-center shrink-0" aria-hidden="true">
            <span className="text-white font-extrabold text-lg">N</span>
          </div>
          <h2 className="wordmark-gradient text-xl font-extrabold truncate">
            {t('appName', 'en')}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2.5 rounded-xl text-foreground/70 hover:bg-muted active:scale-[0.95] transition-all"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Drawer content */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut', delay: 0.05 }}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-6"
      >
        {/* Language Selector - EN | தமிழ் | हिन्दी */}
        <section aria-labelledby="language-heading">
          <h3 id="language-heading" className="text-sm font-semibold text-foreground/70 uppercase tracking-wide mb-3">
            {t('selectLanguage', lang)}
          </h3>
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Language selection">
            {langs.map((l) => {
              const active = l === lang;
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => handleLanguageSelect(l)}
                  role="radio"
                  aria-checked={active}
                  className={cn(
                    'w-full flex items-center justify-between rounded-2xl border-2 min-h-[72px] px-4 py-3 text-lg font-semibold transition-all active:scale-[0.98]',
                    active
                      ? 'border-primary bg-primary text-white shadow-[0_8px_20px_-8px_rgba(14,116,196,0.5)]'
                      : 'border-border bg-card text-foreground hover:bg-muted'
                  )}
                >
                  <span>{LANG_NAMES[l]}</span>
                  {active && (
                    <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-white" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Trusted Family Contact */}
        <section aria-labelledby="family-heading">
          <h3 id="family-heading" className="text-sm font-semibold text-foreground/70 uppercase tracking-wide mb-3">
            {t('trustedFamily', lang)}
          </h3>
          <button
            type="button"
            onClick={handleFamilyContact}
            className={cn(
              'w-full flex items-center justify-between gap-3 rounded-2xl border-2 min-h-[72px] px-4 py-3 text-lg font-medium transition-all active:scale-[0.98]',
              trustedContact
                ? 'border-green-700 bg-green-50 text-green-900'
                : 'border-border bg-card text-foreground hover:bg-muted'
            )}
          >
            <div className="flex items-center gap-3">
              <span className={cn('chip-gradient w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0', trustedContact && 'chip-success')} aria-hidden="true">
                <Users className="w-5 h-5" />
              </span>
              <span>{trustedContact?.name ?? t('trustedFamily', lang)}</span>
            </div>
            {trustedContact && (
              <span className="text-sm text-green-700 font-bold">
                {t('saved', lang)}
              </span>
            )}
          </button>
          {trustedContact && (
            <p className="text-sm text-foreground/60 px-1">
              {t('trustedFamilyHint', lang)}
            </p>
          )}
        </section>

        {/* Your Checks (History) */}
        <section aria-labelledby="history-heading">
          <button
            type="button"
            onClick={handleHistory}
            className="w-full flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-card min-h-[72px] px-4 py-3 text-lg font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-3">
              <span className="chip-gradient w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0" aria-hidden="true">
                <History className="w-5 h-5" />
              </span>
              <span>{t('historyTitle', lang)}</span>
            </div>
            <span className="text-foreground/40" aria-hidden="true">›</span>
          </button>
        </section>

        {/* Evaluation dataset */}
        <section aria-labelledby="dataset-heading">
          <button
            type="button"
            onClick={handleDataset}
            className="w-full flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-card min-h-[72px] px-4 py-3 text-lg font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-3">
              <Database className="w-6 h-6 shrink-0" aria-hidden="true" />
              <span>{getEvalCopy(lang).dataset}</span>
            </div>
            <span className="text-foreground/40" aria-hidden="true">›</span>
          </button>
        </section>

        {/* Sign In */}
        <section aria-labelledby="signin-heading">
          <button
            type="button"
            onClick={handleLogin}
            className="w-full flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-card min-h-[72px] px-4 py-3 text-lg font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-3">
              <span className="chip-gradient w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0" aria-hidden="true">
                <LogIn className="w-5 h-5" />
              </span>
              <span>{t('loginTitle', lang)}</span>
            </div>
            <span className="text-foreground/40" aria-hidden="true">›</span>
          </button>
          <p className="text-sm text-foreground/60 px-1 text-center">
            {t('loginOptional', lang)}
          </p>
        </section>

        {/* Demo Presets */}
        <section aria-labelledby="demo-heading">
          <button
            type="button"
            onClick={handleDemoPresets}
            className="w-full flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-card min-h-[72px] px-4 py-3 text-lg font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-3">
              <span className="chip-gradient w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0" aria-hidden="true">
                <Settings className="w-5 h-5" />
              </span>
              <span>{t('demoPresets', lang)}</span>
            </div>
            {showDemoPresets && (
              <span className="w-6 h-6 flex items-center justify-center chip-gradient text-white rounded-full text-sm font-bold" aria-hidden="true">
                ●
              </span>
            )}
          </button>
        </section>
      </motion.div>

      {/* Drawer footer - app version/branding */}
      <div className="border-t border-border px-4 py-4 bg-gradient-to-t from-blue-900/5 to-transparent">
        <p className="text-center text-sm font-medium text-foreground/50">
          Nova AI Lens — Senior-Friendly AI Reality Checker
        </p>
      </div>
    </div>
  );
}
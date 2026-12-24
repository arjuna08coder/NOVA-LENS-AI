import { useState } from 'react';
import { Menu } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../lib/i18n';
import logoSrc from '../assets/logo.svg';

interface HeaderProps {
  onMenuClick: () => void;
}

export default function Header({ onMenuClick }: HeaderProps) {
  const { lang } = useApp();
  const [logoError, setLogoError] = useState(false);

  return (
    <header className="w-full bg-white/75 backdrop-blur-md border-b border-white/60 px-4 py-2.5 shadow-[0_4px_18px_-10px_rgba(23,23,32,0.35)]">
      <div className="flex items-center justify-between gap-3 max-w-3xl mx-auto">
        {/* Left: App title with logo */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <button
            type="button"
            onClick={onMenuClick}
            className="flex items-center justify-center w-11 h-11 rounded-xl border border-white/80 bg-white text-foreground shadow-[0_3px_10px_-4px_rgba(123,47,247,0.35)] hover:bg-muted active:scale-[0.95] transition-all shrink-0"
            aria-label="Open menu"
            aria-expanded="false"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2">
            {!logoError ? (
              <img
                src={logoSrc}
                alt=""
                className="w-9 h-9 drop-shadow-sm"
                onError={() => setLogoError(true)}
                aria-hidden="true"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl logo-tile flex items-center justify-center" aria-hidden="true">
                <span className="text-white font-bold text-xl">N</span>
              </div>
            )}
            <h1 className="text-xl font-extrabold wordmark-gradient truncate leading-tight">
              {t('appName', lang)}
            </h1>
          </div>
        </div>

        {/* Right: Language indicator only (compact) */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1.5 shadow-[0_3px_10px_-4px_rgba(255,45,120,0.4)]" aria-label={t('selectLanguage', lang)}>
            <span className="w-2 h-2 rounded-full inline-block" style={{ background: 'var(--grad-trust)' }} aria-hidden="true" />
            <span className="text-sm font-semibold text-foreground uppercase tracking-wide">
              {lang.toUpperCase()}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
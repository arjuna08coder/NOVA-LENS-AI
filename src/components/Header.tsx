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
    <header className="w-full bg-background border-b border-border px-4 py-2.5">
      <div className="flex items-center justify-between gap-3 max-w-md mx-auto">
        {/* Left: App title with logo */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <button
            type="button"
            onClick={onMenuClick}
            className="flex items-center justify-center w-12 h-12 rounded-xl border-2 border-border bg-card text-foreground hover:bg-muted active:scale-[0.95] transition-all shrink-0"
            aria-label="Open menu"
            aria-expanded="false"
          >
            <Menu className="w-6 h-6" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2">
            {!logoError ? (
              <img
                src={logoSrc}
                alt=""
                className="w-8 h-8"
                onError={() => setLogoError(true)}
                aria-hidden="true"
              />
            ) : (
              <div className="w-8 h-8 rounded-xl logo-fallback flex items-center justify-center" aria-hidden="true">
                <span className="text-white font-bold text-xl">N</span>
              </div>
            )}
            <h1 className="text-xl font-bold text-foreground truncate leading-tight">
              {t('appName', lang)}
            </h1>
          </div>
        </div>

        {/* Right: Language indicator only (compact) */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5" aria-label={t('selectLanguage', lang)}>
            <span className="text-sm font-medium text-foreground uppercase tracking-wide">
              {lang.toUpperCase()}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
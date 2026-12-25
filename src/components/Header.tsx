import { useState } from 'react';
import { Menu } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LANG_NAMES, t } from '../lib/i18n';
import logoSrc from '../assets/logo.svg';

interface HeaderProps {
  menuOpen: boolean;
  onMenuClick: () => void;
}

export default function Header({ menuOpen, onMenuClick }: HeaderProps) {
  const { lang } = useApp();
  const [logoError, setLogoError] = useState(false);

  return (
    <header className="border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-3 sm:px-8 lg:px-12">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground/70 transition-colors duration-150 hover:bg-secondary hover:text-foreground"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="app-menu"
          >
            <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <div className="flex min-w-0 items-center gap-2.5">
            {!logoError ? (
              <img
                src={logoSrc}
                alt=""
                className="h-8 w-8 shrink-0"
                onError={() => setLogoError(true)}
                aria-hidden="true"
              />
            ) : (
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-base font-medium text-primary-foreground"
                aria-hidden="true"
              >
                N
              </div>
            )}
            <span className="truncate text-lg font-medium leading-none text-foreground">
              {t('appName', lang)}
            </span>
          </div>
        </div>

        <div
          className="shrink-0 text-sm font-medium text-foreground/70"
          aria-label={t('selectLanguage', lang)}
        >
          {LANG_NAMES[lang]}
        </div>
      </div>
    </header>
  );
}

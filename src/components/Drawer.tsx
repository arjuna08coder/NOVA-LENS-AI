import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Users, History, LogIn, Settings, Database, X, ChevronRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LANG_NAMES, t } from '../lib/i18n';
import type { Lang } from '../lib/i18n';
import { getEvalCopy } from '../lib/evalCopy';
import { cn } from '../lib/utils';
import { CALM_EASE } from '../lib/animations';

interface DrawerProps {
  onClose: () => void;
}

export default function Drawer({ onClose }: DrawerProps) {
  const navigate = useNavigate();
  const { lang, setLang, trustedContact, setFamilyModalOpen, setShowDemoPresets } = useApp();
  const shouldReduceMotion = useReducedMotion() ?? false;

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

  const menuItems = [
    {
      id: 'contact',
      title: trustedContact?.name ? `${trustedContact.name} (Family)` : t('trustedFamily', lang),
      subtitle: trustedContact ? t('drawerContactSaved', lang) : t('drawerContactAdd', lang),
      icon: Users,
      action: () => {
        setFamilyModalOpen(true);
        onClose();
      },
    },
    {
      id: 'history',
      title: t('historyTitle', lang),
      subtitle: t('drawerHistorySub', lang),
      icon: History,
      action: handleHistory,
    },
    {
      id: 'dataset',
      title: getEvalCopy(lang).dataset,
      subtitle: t('drawerDatasetSub', lang),
      icon: Database,
      action: handleDataset,
    },
    {
      id: 'login',
      title: t('loginTitle', lang),
      subtitle: t('drawerLoginSub', lang),
      icon: LogIn,
      action: handleLogin,
    },
    {
      id: 'demo',
      title: t('demoPresets', lang),
      subtitle: t('drawerDemoSub', lang),
      icon: Settings,
      action: handleDemoPresets,
    },
  ];

  return (
    <div className="flex max-h-[85vh] flex-col overflow-hidden pb-6">
      {/* Pull handle */}
      <div className="mx-auto my-3 h-1 w-10 rounded-full bg-border" aria-hidden="true" />

      {/* Sheet header */}
      <div className="flex items-center justify-between gap-4 border-b border-border px-5 pb-4">
        <div className="min-w-0">
          <h2 className="text-lg font-medium leading-tight text-foreground">
            {t('appName', lang)}
          </h2>
          <p className="mt-1 text-sm leading-snug text-muted-foreground">
            {t('heroSubline', lang)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground/70 transition-colors duration-150 hover:bg-secondary hover:text-foreground"
          aria-label="Close menu"
        >
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>

      {/* Sheet content */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: CALM_EASE }}
        className="flex-1 space-y-6 overflow-y-auto px-5 py-5"
      >
        <section aria-label="Menu options">
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {menuItems.map((item, index) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={cn(
                    'flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-secondary',
                    index > 0 && 'border-t border-border'
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0 text-foreground/60" aria-hidden="true" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="break-words text-base font-medium leading-snug text-foreground">
                      {item.title}
                    </span>
                    <span className="break-words text-sm leading-snug text-muted-foreground">
                      {item.subtitle}
                    </span>
                  </span>
                  <ChevronRight className="h-[18px] w-[18px] shrink-0 text-foreground/40" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </section>

        {/* Language selector */}
        <section aria-labelledby="language-heading">
          <h3 id="language-heading" className="mb-2 px-1 text-sm font-medium text-foreground/70">
            {t('selectLanguage', lang)}
          </h3>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('selectLanguage', lang)}>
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
                    'min-h-[48px] rounded-xl border px-3 py-2 text-sm font-medium transition-colors duration-150',
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-foreground hover:bg-secondary'
                  )}
                >
                  {LANG_NAMES[l]}
                </button>
              );
            })}
          </div>
        </section>
      </motion.div>

      {/* Footer */}
      <div className="border-t border-border px-5 pt-4">
        <p className="text-center text-xs leading-5 text-muted-foreground">
          {t('drawerFooter', lang)}
        </p>
      </div>
    </div>
  );
}

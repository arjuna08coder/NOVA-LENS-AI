import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Users, History, LogIn, Settings, Database, Home } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LANG_NAMES, t } from '../lib/i18n';
import type { Lang } from '../lib/i18n';
import { getEvalCopy } from '../lib/evalCopy';
import { cn } from '../lib/utils';

interface DrawerProps {
  onClose: () => void;
}

export default function Drawer({ onClose }: DrawerProps) {
  const navigate = useNavigate();
  const { lang, setLang, trustedContact, setFamilyModalOpen, showDemoPresets, setShowDemoPresets } = useApp();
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
      id: 'home',
      title: t('home', lang),
      subtitle: 'Return to home',
      icon: Home,
      action: () => { navigate('/'); onClose(); },
      color: 'from-emerald-500 to-lime-600',
    },
    {
      id: 'contact',
      title: trustedContact?.name ? `${trustedContact.name} (Family)` : t('trustedFamily', lang),
      subtitle: trustedContact ? 'Saved contact' : 'Add trusted contact',
      icon: Users,
      action: () => { setFamilyModalOpen(true); onClose(); },
      color: 'from-emerald-400 to-teal-600',
    },
    {
      id: 'history',
      title: t('historyTitle', lang),
      subtitle: 'Review past checks',
      icon: History,
      action: handleHistory,
      color: 'from-blue-500 to-indigo-600',
    },
    {
      id: 'dataset',
      title: getEvalCopy(lang).dataset,
      subtitle: 'Evaluation dataset',
      icon: Database,
      action: handleDataset,
      color: 'from-cyan-500 to-sky-600',
    },
    {
      id: 'login',
      title: t('loginTitle', lang),
      subtitle: 'Sync across devices',
      icon: LogIn,
      action: handleLogin,
      color: 'from-purple-500 to-violet-600',
    },
    {
      id: 'demo',
      title: t('demoPresets', lang),
      subtitle: 'Judge presets & offline',
      icon: Settings,
      action: handleDemoPresets,
      color: 'from-amber-500 to-orange-600',
    },
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden pb-6">
      {/* Pull handle */}
      <div className="w-12 h-1.5 rounded-full bg-border mx-auto my-3" aria-hidden="true" />

      {/* Sheet header */}
      <div className="px-6 pb-4 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="chip-gradient w-10 h-10 rounded-2xl flex items-center justify-center text-white font-extrabold text-lg shadow-md" aria-hidden="true">
            N
          </div>
          <div>
            <h2 className="wordmark-gradient text-xl font-extrabold leading-tight">
              {t('appName', lang)}
            </h2>
            <p className="text-xs text-foreground/60 font-medium">
              {t('heroSubline', lang)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-foreground/70 hover:bg-muted/80 active:scale-95 transition-all"
          aria-label="Close menu"
        >
          ✕
        </button>
      </div>

      {/* Sheet content */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="flex-1 overflow-y-auto px-6 py-6 space-y-6"
      >
        {/* Task Cards Grid */}
        <section aria-label="Menu options" className="grid grid-cols-2 gap-3.5">
          {menuItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.action}
              className="flex flex-col items-start p-4 rounded-3xl border-2 border-border/80 bg-white shadow-sm hover:border-primary/40 hover:shadow-md active:scale-[0.97] transition-all text-left group"
            >
              <div className={cn('w-11 h-11 rounded-2xl flex items-center justify-center text-white bg-gradient-to-br shadow-md mb-3 group-hover:scale-105 transition-transform', item.color)} aria-hidden="true">
                <item.icon className="w-5 h-5" />
              </div>
              <span className="font-bold text-base text-foreground leading-snug">
                {item.title}
              </span>
              <span className="text-xs font-medium text-foreground/60 mt-0.5">
                {item.subtitle}
              </span>
            </button>
          ))}
        </section>

        {/* Language Selector */}
        <section aria-labelledby="language-heading">
          <h3 id="language-heading" className="text-xs font-bold text-foreground/50 uppercase tracking-widest mb-3 px-1">
            {t('selectLanguage', lang)}
          </h3>
          <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Language selection">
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
                    'rounded-2xl border-2 py-3.5 text-sm font-bold transition-all active:scale-95',
                    active
                      ? 'border-transparent bg-gradient-to-tr from-emerald-500 to-sky-600 text-white shadow-lg shadow-sky-600/30'
                      : 'border-border bg-white text-foreground hover:bg-muted'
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
      <div className="px-6 pt-2 border-t border-border/40">
        <p className="text-center text-xs text-foreground/40 font-medium tracking-wide">
          Nova AI Lens — Senior-Friendly AI Reality Checker
        </p>
      </div>
    </div>
  );
}

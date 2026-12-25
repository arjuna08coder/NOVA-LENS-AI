import { useNavigate } from 'react-router-dom';
import { NovaAuth } from '../lib/nova-auth';
import { useApp } from '../context/AppContext';
import { t } from '../lib/i18n';
import { LogIn } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';

export default function LoginPage() {
  const navigate = useNavigate();
  const { lang } = useApp();
  const shouldReduceMotion = useReducedMotion() ?? false;

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="relative flex flex-1 flex-col items-center justify-start gap-6 px-4 py-10"
    >
      <div className="flex flex-col items-center gap-3 w-full">
        <div className="chip-gradient flex items-center justify-center w-20 h-20 rounded-3xl" aria-hidden="true">
          <LogIn className="w-10 h-10 text-white" />
        </div>
        <h1 className="wordmark-gradient text-3xl font-extrabold text-center">
          {t('loginTitle', lang)}
        </h1>
        <p className="text-lg font-medium text-foreground/80 text-center max-w-xs">
          {t('loginSubtitle', lang)}
        </p>
      </div>

      <div className="w-full rounded-3xl border-2 border-border bg-white p-5 shadow-[0_18px_40px_-20px_rgba(14,116,196,0.35)]">
        <NovaAuth
          accent="#0ea5e9"
          title={t('loginTitle', lang)}
          subtitle={t('emailLabel', lang)}
          defaultMode="signin"
          onSignedIn={() => navigate('/history')}
        />
      </div>

      <p className="text-base text-foreground/70 text-center px-2 max-w-xs">
        {t('loginOptional', lang)}
      </p>
    </motion.section>
  );
}
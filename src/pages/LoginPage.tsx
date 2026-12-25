import { useNavigate } from 'react-router-dom';
import { NovaAuth } from '../lib/nova-auth';
import { useApp } from '../context/AppContext';
import { t } from '../lib/i18n';
import { motion, useReducedMotion } from 'framer-motion';
import { CALM_EASE } from '../lib/animations';

export default function LoginPage() {
  const navigate = useNavigate();
  const { lang } = useApp();
  const shouldReduceMotion = useReducedMotion() ?? false;

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: CALM_EASE }}
      className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 py-6"
    >
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] font-medium leading-tight text-foreground">
          {t('loginTitle', lang)}
        </h1>
        <p className="text-base leading-relaxed text-foreground/70">
          {t('loginSubtitle', lang)}
        </p>
      </div>

      <NovaAuth
        accent="#003399"
        title=""
        subtitle=""
        defaultMode="signin"
        onSignedIn={() => navigate('/history')}
      />

      <p className="text-sm leading-6 text-muted-foreground">
        {t('loginOptional', lang)}
      </p>
    </motion.section>
  );
}

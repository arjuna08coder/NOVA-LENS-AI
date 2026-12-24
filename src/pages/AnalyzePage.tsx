import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../lib/i18n';
import { Button } from '../components/ui/button';

export default function AnalyzePage() {
  const navigate = useNavigate();
  const { isAnalyzing, currentResult, analysisError, cancelAnalysis, lang, elapsedTime, stepLabel } = useApp();
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isAnalyzing && currentResult) {
      navigate('/verdict');
    }
  }, [isAnalyzing, currentResult, navigate]);

  useEffect(() => {
    if (!isAnalyzing && analysisError) {
      navigate('/');
    }
  }, [isAnalyzing, analysisError, navigate]);

  useEffect(() => {
    if (!isAnalyzing && !currentResult && !analysisError) {
      navigate('/');
    }
  }, [isAnalyzing, currentResult, analysisError, navigate]);

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="relative flex flex-1 flex-col items-center justify-center gap-8 py-12 px-4"
    >
      <div className="flex flex-col items-center gap-8 w-full max-w-sm">
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full border-2 border-primary bg-white/90 shadow-sm">
            <Loader2 className="w-12 h-12 text-primary animate-spin" aria-hidden="true" />
          </div>

          <div className="flex flex-col gap-3">
            <h2 className="text-2xl font-bold text-foreground leading-tight">
              {stepLabel}
            </h2>
            <p className="text-xl font-medium text-foreground/80">
              {t('elapsedTime', lang)} {elapsedTime} {t('seconds', lang)}
            </p>
          </div>
        </div>

        <Button
          onClick={cancelAnalysis}
          className="w-full min-h-[72px] rounded-2xl border-2 border-primary bg-white text-lg font-medium text-primary hover:bg-muted active:scale-[0.98] transition-all"
        >
          {t('cancel', lang)}
        </Button>
      </div>
    </motion.section>
  );
}
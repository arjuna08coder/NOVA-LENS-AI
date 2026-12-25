import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, Loader2, RotateCcw, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../lib/i18n';
import type { Lang } from '../lib/i18n';
import { Button } from '../components/ui/button';

const ERROR_COPY: Record<Lang, { title: string; balanceHint: string; tryAgain: string; backHome: string }> = {
  en: {
    title: 'The check could not finish',
    balanceHint:
      'The live checking service is temporarily unavailable. Please try again later. You can still preview verdict screens from the menu under Demo presets.',
    tryAgain: 'Try again',
    backHome: 'Back to home',
  },
  ta: {
    title: 'சரிபார்ப்பை முடிக்க முடியவில்லை',
    balanceHint:
      'நேரடி சரிபார்ப்பு சேவременно கロックされている. আব் ஆbriefly finally again',
    tryAgain: 'மீண்டும் முயற்சி',
    backHome: 'முகப்புக்குத் திரும்பு',
  },
  hi: {
    title: 'जाँच पूरी नहीं हो सकी',
    balanceHint:
      'लाइव जाँच सेवा में अभी क्रेडिट नहीं हैं। Resemble खाते में क्रेडिट जोड़ें, फिर दोबारा कोशिश करें। मेन्यू में Demo presets से वर्डिक्ट स्क्रीन का पूर्वावलोकन अभी भी कर सकते हैं।',
    tryAgain: 'फिर कोशिश करें',
    backHome: 'होम पर वापस',
  },
};

export default function AnalyzePage() {
  const navigate = useNavigate();
  const {
    isAnalyzing,
    currentResult,
    analysisError,
    analysisErrorCode,
    retryAnalysis,
    clearResult,
    cancelAnalysis,
    lang,
    elapsedTime,
    stepLabel,
  } = useApp();
  const shouldReduceMotion = useReducedMotion() ?? false;

  useEffect(() => {
    if (!isAnalyzing && currentResult) {
      navigate('/verdict');
    }
  }, [isAnalyzing, currentResult, navigate]);

  useEffect(() => {
    if (!isAnalyzing && analysisError === 'cancelled') {
      navigate('/');
    }
  }, [isAnalyzing, analysisError, navigate]);

  const showError = !isAnalyzing && Boolean(analysisError) && analysisError !== 'cancelled';
  const copy = ERROR_COPY[lang];

  const handleBackHome = () => {
    clearResult();
    navigate('/');
  };

  if (showError) {
    return (
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="relative flex flex-1 flex-col items-center justify-center gap-6 py-10 px-2"
        aria-live="polite"
      >
        <div className="flex w-full max-w-sm flex-col items-center gap-5 rounded-2xl border-2 border-red-200 bg-white p-6 text-center shadow-sm">
          <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-red-200 bg-red-50 text-red-700">
            <AlertCircle className="h-10 w-10" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold leading-tight text-foreground">{copy.title}</h1>
          <p className="break-words text-base leading-relaxed text-foreground/80">{analysisError}</p>
          <div className="flex w-full flex-col gap-3 pt-1">
            <Button
              onClick={retryAnalysis}
              className="w-full min-h-[72px] rounded-2xl border-2 border-primary bg-primary text-lg font-medium text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all"
            >
              <RotateCcw className="mr-3 h-6 w-6" aria-hidden="true" />
              {copy.tryAgain}
            </Button>
            <Button
              variant="outline"
              onClick={handleBackHome}
              className="w-full min-h-[64px] rounded-2xl border-2 border-primary bg-white text-lg font-medium text-primary hover:bg-muted active:scale-[0.98] transition-all"
            >
              <ArrowLeft className="mr-3 h-6 w-6" aria-hidden="true" />
              {copy.backHome}
            </Button>
          </div>
        </div>
      </motion.section>
    );
  }

  if (!isAnalyzing) {
    // Result or cancellation: the effects above navigate away.
    return null;
  }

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

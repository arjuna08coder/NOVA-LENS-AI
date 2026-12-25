import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, Loader2, RotateCcw, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../lib/i18n';
import type { Lang } from '../lib/i18n';
import { Button } from '../components/ui/button';
import { CALM_EASE } from '../lib/animations';
import ViewfinderCorners from '../components/ViewfinderCorners';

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
      'நேரடி சரிபார்ப்புச் சேவை தற்காலிகமாக கிடைக்கவில்லை. பிறகு மீண்டும் முயற்சிக்கவும். மெனுவில் உள்ள டெமோ முன்னமைவுகளில் தீர்ப்புத் திரைகளை இன்னும் பார்க்கலாம்.',
    tryAgain: 'மீண்டும் முயற்சி',
    backHome: 'முகப்புக்குத் திரும்பு',
  },
  hi: {
    title: 'जाँच पूरी नहीं हो सकी',
    balanceHint:
      'लाइव जाँच सेवा अभी उपलब्ध नहीं है। कृपया बाद में फिर कोशिश करें। आप मेन्यू में डेमो प्रीसेट से वर्डिक्ट स्क्रीन का पूर्वावलोकन कर सकते हैं।',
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

  const entrance = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.4, ease: CALM_EASE },
      };

  if (showError) {
    return (
      <motion.section
        {...entrance}
        className="flex flex-1 flex-col items-center justify-center py-8"
        aria-live="polite"
      >
        <div className="flex w-full max-w-md flex-col items-center gap-5 rounded-2xl border border-border bg-card p-6 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-danger/10 text-danger">
            <AlertCircle className="h-[18px] w-[18px]" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-medium leading-snug text-foreground">{copy.title}</h1>
          <p className="break-words text-base leading-relaxed text-foreground/70">
            {analysisError}
          </p>
          <div className="flex w-full flex-col gap-3 pt-1">
            <Button
              onClick={retryAnalysis}
              className="min-h-[72px] w-full rounded-xl bg-primary px-5 text-lg font-medium text-primary-foreground hover:bg-primary/90"
            >
              <RotateCcw className="h-[18px] w-[18px]" aria-hidden="true" />
              {copy.tryAgain}
            </Button>
            <Button
              variant="outline"
              onClick={handleBackHome}
              className="min-h-[64px] w-full rounded-xl border border-border bg-card px-5 text-lg font-medium text-foreground hover:bg-secondary"
            >
              <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" />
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
      {...entrance}
      className="flex flex-1 flex-col items-center justify-center py-8"
    >
      <div className="relative w-full max-w-md">
        <ViewfinderCorners />
        <div className="flex flex-col items-center gap-6 rounded-2xl border border-border bg-card p-6 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary">
            <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-medium leading-snug text-foreground">
              {stepLabel}
            </h2>
            <p className="text-sm tabular-nums text-muted-foreground">
              {t('elapsedTime', lang)} {elapsedTime} {t('seconds', lang)}
            </p>
          </div>

          <Button
            variant="outline"
            onClick={cancelAnalysis}
            className="min-h-[64px] w-full rounded-xl border border-border bg-card px-5 text-lg font-medium text-foreground hover:bg-secondary"
          >
            {t('cancel', lang)}
          </Button>
        </div>
      </div>
    </motion.section>
  );
}

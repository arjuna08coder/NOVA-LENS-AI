import * as React from 'react';
import { useRef, useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Camera, Database, Mic } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../lib/i18n';
import { getEvalCopy } from '../lib/evalCopy';
import { createSettleVariants } from '../lib/animations';
import { useHeroSettled } from '../context/HeroStatusContext';
import logoSrc from '../assets/logo.svg';

export default function HomeCheckPage() {
  const navigate = useNavigate();
  const { lang, startAnalysis, trustedContact } = useApp();
  const photoVideoRef = useRef<HTMLInputElement>(null);
  const voiceRef = useRef<HTMLInputElement>(null);
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [logoError, setLogoError] = useState(false);
  const heroSettled = useHeroSettled();

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>, fallbackType: 'photo' | 'voice') => {
      const file = e.target.files?.[0];
      if (!file) return;

      let mediaType: 'photo' | 'video' | 'voice' = fallbackType;
      if (fallbackType === 'photo') {
        if (file.type.startsWith('video/')) mediaType = 'video';
        else if (file.type.startsWith('image/')) mediaType = 'photo';
      }

      startAnalysis({ mediaType, file });
      navigate('/analyze');

      e.target.value = '';
    },
    [startAnalysis, navigate]
  );

  const settleVariants = createSettleVariants(shouldReduceMotion);

  if (!heroSettled) return null;

  return (
    <section className="relative z-10 flex flex-col flex-1 overflow-hidden rounded-2xl">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="flex flex-col gap-6 px-1 flex-1 justify-center"
      >
        {/* Logo / App Name with fallback */}
        <div className="flex flex-col gap-2 text-center">
          <div className="flex items-center justify-center gap-3">
            {!logoError ? (
              <img
                src={logoSrc}
                alt=""
                className="w-12 h-12"
                onError={() => setLogoError(true)}
                aria-hidden="true"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl logo-tile flex items-center justify-center" aria-hidden="true">
                <span className="text-white font-bold text-2xl">N</span>
              </div>
            )}
            <h1 className="text-3xl font-extrabold wordmark-gradient leading-tight">
              {t('appName', lang)}
            </h1>
          </div>
          <p className="text-base font-medium text-foreground/80 leading-relaxed max-w-xs mx-auto">
            {t('heroSubline', lang)}
          </p>
        </div>

        {/* Two full-width stacked primary action buttons (>=72px height, >=16px gap) */}
        <div className="flex flex-col gap-4 mt-2">
          <input
            ref={photoVideoRef}
            id="pick-photo-video"
            type="file"
            accept="image/*,video/*"
            className="sr-only"
            onChange={(e) => handleFileChange(e, 'photo')}
            aria-label={t('accessibilityMediaPicker', lang)}
          />
          <label
            htmlFor="pick-photo-video"
            className="inline-flex w-full min-h-[72px] cursor-pointer items-center justify-center rounded-2xl border-2 border-primary bg-primary px-6 text-xl font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90 active:scale-[0.98]"
          >
            <Camera className="mr-3 h-7 w-7 shrink-0" aria-hidden="true" />
            {t('checkPhotoVideo', lang)}
          </label>

          <input
            ref={voiceRef}
            id="pick-voice-note"
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac,.flac"
            className="sr-only"
            onChange={(e) => handleFileChange(e, 'voice')}
            aria-label={t('accessibilityMediaPicker', lang)}
          />
          <label
            htmlFor="pick-voice-note"
            className="inline-flex w-full min-h-[72px] cursor-pointer items-center justify-center rounded-2xl border-2 border-primary bg-primary px-6 text-xl font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90 active:scale-[0.98]"
          >
            <Mic className="mr-3 h-7 w-7 shrink-0" aria-hidden="true" />
            {t('checkVoiceNote', lang)}
          </label>
        </div>

        {/* Optional sign-in note */}
        <p className="text-center text-sm font-medium text-foreground/60 mt-2 px-2">
          {t('loginOptional', lang)}
        </p>

        {/* Secondary route to the evaluation dataset (real samples via /eval API) */}
        <Link
          to="/dataset"
          className="mx-auto -mt-2 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-border bg-card/95 px-5 py-2 text-base font-medium text-foreground transition-all hover:bg-muted active:scale-[0.98]"
        >
          <Database className="h-5 w-5 shrink-0" aria-hidden="true" />
          {getEvalCopy(lang).browseDataset}
        </Link>
      </motion.div>
    </section>
  );
}

import * as React from 'react';
import { useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Camera, Database, Mic } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t, getVerdictLabel } from '../lib/i18n';
import { getEvalCopy } from '../lib/evalCopy';
import { Button } from '../components/ui/button';
import { CALM_EASE } from '../lib/animations';
import { cn } from '../lib/utils';
import ViewfinderCorners from '../components/ViewfinderCorners';

export default function HomeCheckPage() {
  const navigate = useNavigate();
  const { lang, startAnalysis } = useApp();
  const photoVideoRef = useRef<HTMLInputElement>(null);
  const voiceRef = useRef<HTMLInputElement>(null);
  const shouldReduceMotion = useReducedMotion() ?? false;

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

  const entrance = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.4, ease: CALM_EASE },
      };

  return (
    <section className="flex flex-1 flex-col justify-center py-2 lg:py-6">
      {/* Robot video banner: plays once, stops at last frame */}
      <div className="relative w-full overflow-hidden rounded-2xl border border-border bg-card mb-8 lg:mb-12" style={{ height: '420px' }}>
        <video
          autoPlay
          muted
          playsInline
          loop={false}
          poster="/assets/nova-hero-poster.jpg"
          onEnded={(e) => { const vid = e.currentTarget as HTMLVideoElement; vid.pause(); vid.currentTime = 0; }}
        >
          <source src="/assets/nova-hero.mp4" type="video/mp4" />
          Your browser does not support the video tag.
        </video>
      </div>

      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-16">
        {/* Action column */}
        <motion.div {...entrance} className="flex min-w-0 flex-col gap-6">
          <h1
            className={cn(
              'max-w-[560px] break-words text-[30px] font-medium leading-[1.2] text-foreground sm:text-[40px] lg:text-[46px]',
              lang === 'en' && 'tracking-[-0.02em]'
            )}
          >
            {t('heroSubline', lang)}
          </h1>

          <div className="flex max-w-md flex-col gap-3">
            <input
              ref={photoVideoRef}
              type="file"
              accept="image/*,video/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFileChange(e, 'photo')}
              aria-label={t('accessibilityMediaPicker', lang)}
            />
            <Button
              onClick={() => photoVideoRef.current?.click()}
              className="min-h-[72px] w-full whitespace-normal rounded-xl bg-primary px-5 py-3 text-center text-lg font-medium leading-snug text-primary-foreground hover:bg-primary/90"
            >
              <Camera className="h-[18px] w-[18px]" aria-hidden="true" />
              {t('checkPhotoVideo', lang)}
            </Button>

            <input
              ref={voiceRef}
              type="file"
              accept="audio/*"
              capture
              className="hidden"
              onChange={(e) => handleFileChange(e, 'voice')}
              aria-label={t('accessibilityMediaPicker', lang)}
            />
            <Button
              variant="outline"
              onClick={() => voiceRef.current?.click()}
              className="min-h-[72px] w-full whitespace-normal rounded-xl border border-border bg-card px-5 py-3 text-center text-lg font-medium leading-snug text-foreground hover:bg-secondary"
            >
              <Mic className="h-[18px] w-[18px]" aria-hidden="true" />
              {t('checkVoiceNote', lang)}
            </Button>
          </div>

          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            {t('loginOptional', lang)}
          </p>

          <Link
            to="/dataset"
            className="inline-flex min-h-[44px] items-center gap-2 self-start text-base font-medium text-primary transition-colors duration-150 hover:text-primary/80"
          >
            <Database className="h-[18px] w-[18px]" aria-hidden="true" />
            {getEvalCopy(lang).browseDataset}
          </Link>
        </motion.div>

        {/* One rich moment: a sample verdict slip framed like a viewfinder */}
        <motion.div
          {...(shouldReduceMotion
            ? {}
            : {
                initial: { opacity: 0, y: 8 },
                animate: { opacity: 1, y: 0 },
                transition: { duration: 0.4, ease: CALM_EASE, delay: 0.08 },
              })}
          className="mx-auto w-full min-w-0 max-w-sm lg:mx-0 lg:max-w-none lg:justify-self-end"
        >
          <div className="relative">
            <ViewfinderCorners />
            <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
              <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
                <span className="text-sm font-medium text-muted-foreground">
                  {t('sampleLabel', lang)}
                </span>
                <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />
                  {t('photo', lang)}
                </span>
              </div>

              <div className="flex flex-col gap-3 pt-4">
                <div className="flex items-center gap-3 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3.5 text-warning">
                  <AlertTriangle className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span className="text-xl font-medium leading-snug">
                    {getVerdictLabel('CAUTION', lang)}
                  </span>
                </div>

                <p className="break-words rounded-xl border border-border bg-background/70 px-4 py-3 text-[15px] leading-relaxed text-foreground/80">
                  {t('sampleClueOne', lang)}
                </p>
                <p className="break-words rounded-xl border border-border bg-background/70 px-4 py-3 text-[15px] leading-relaxed text-foreground/80">
                  {t('sampleClueTwo', lang)}
                </p>

                <p className="break-words pt-1 text-xs leading-5 text-muted-foreground">
                  {t('uncertaintyNote', lang)}
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
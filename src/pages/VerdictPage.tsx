import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Play,
  Square,
  MessageCircle,
  RotateCcw,
  CheckCircle,
  AlertTriangle,
  AlertOctagon,
  Loader2,
  Repeat,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t, getVerdictLabel } from '../lib/i18n';
import { Button } from '../components/ui/button';
import { CALM_EASE } from '../lib/animations';
import ViewfinderCorners from '../components/ViewfinderCorners';

export default function VerdictPage() {
  const navigate = useNavigate();
  const { lang, currentResult, clearResult, trustedContact, setFamilyModalOpen } = useApp();
  const shouldReduceMotion = useReducedMotion() ?? false;

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [repeatClues, setRepeatClues] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopPlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsLoadingAudio(false);
  }, []);

  const fallbackTTS = useCallback(() => {
    if (!currentResult) return;
    if (!window.speechSynthesis) {
      setIsLoadingAudio(false);
      return;
    }
    let textToSpeak = currentResult.spokenText;
    if (repeatClues) {
      textToSpeak += '. ' + currentResult.clues.join('. ') + '.';
    }
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    const langMap: Record<string, string> = {
      en: 'en-IN',
      ta: 'ta-IN',
      hi: 'hi-IN',
    };
    utterance.lang = langMap[lang] || 'en-IN';
    utterance.rate = playbackRate;
    utterance.onend = () => {
      setIsPlaying(false);
      if (repeatClues) {
        // Only repeat once
        setRepeatClues(false);
      }
    };
    utterance.onerror = () => setIsPlaying(false);
    setIsPlaying(true);
    window.speechSynthesis.speak(utterance);
  }, [currentResult, lang, playbackRate, repeatClues]);

  const handleListen = useCallback(() => {
    if (!currentResult) return;

    if (isPlaying) {
      stopPlayback();
      return;
    }

    if (currentResult.audioUrl) {
      setIsLoadingAudio(true);
      const audio = new Audio(currentResult.audioUrl);
      audioRef.current = audio;

      const onCanPlay = () => {
        setIsLoadingAudio(false);
        setIsPlaying(true);
        audio.playbackRate = playbackRate;
        audio.play().catch(() => {
          stopPlayback();
          fallbackTTS();
        });
      };

      const onEnded = () => {
        if (repeatClues && audioRef.current) {
          audioRef.current.currentTime = 0;
          audioRef.current.play().catch(() => {
            setIsPlaying(false);
            audioRef.current = null;
          });
        } else {
          setIsPlaying(false);
          audioRef.current = null;
        }
      };

      const onError = () => {
        setIsLoadingAudio(false);
        audioRef.current = null;
        fallbackTTS();
      };

      audio.addEventListener('canplaythrough', onCanPlay);
      audio.addEventListener('ended', onEnded);
      audio.addEventListener('error', onError);
      audio.load();
    } else {
      fallbackTTS();
    }
  }, [currentResult, isPlaying, stopPlayback, fallbackTTS, playbackRate, repeatClues]);

  const handleAskFamily = () => {
    if (!trustedContact) {
      setFamilyModalOpen(true);
      return;
    }
    navigate('/family-alert');
  };

  const handleCheckAnother = () => {
    stopPlayback();
    clearResult();
    navigate('/');
  };

  const handlePlaybackRateChange = () => {
    setPlaybackRate((prev) => (prev === 1.0 ? 0.8 : 1.0));
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate === 1.0 ? 0.8 : 1.0;
    }
  };

  const handleRepeatClues = () => {
    setRepeatClues(true);
    if (isPlaying) {
      stopPlayback();
    }
    handleListen();
  };

  const entrance = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.4, ease: CALM_EASE },
      };

  if (!currentResult) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-5 py-8 text-center">
        <h1 className="text-2xl font-medium text-foreground">
          {t('appName', lang)}
        </h1>
        <p className="max-w-sm text-base leading-relaxed text-foreground/70">
          {t('historyEmptyHint', lang)}
        </p>
        <Button
          onClick={() => navigate('/')}
          className="min-h-[64px] rounded-xl bg-primary px-6 text-base font-medium text-primary-foreground hover:bg-primary/90"
        >
          {t('startChecking', lang)}
        </Button>
      </section>
    );
  }

  const verdictConfig = {
    REAL: {
      Icon: CheckCircle,
      bannerClass: 'border-success/30 bg-success/10 text-success',
    },
    CAUTION: {
      Icon: AlertTriangle,
      bannerClass: 'border-warning/30 bg-warning/10 text-warning',
    },
    LIKELY_AI: {
      Icon: AlertOctagon,
      bannerClass: 'border-danger/30 bg-danger/10 text-danger',
    },
  };

  const config = verdictConfig[currentResult.verdict];
  const VerdictIcon = config.Icon;

  return (
    <motion.section
      {...entrance}
      className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 py-2"
    >
      <div className="relative">
        <ViewfinderCorners />
        <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-6">
          {/* Verdict banner */}
          <div
            className={`flex items-center gap-3 rounded-xl border px-5 py-4 ${config.bannerClass}`}
            role="status"
            aria-label={t('accessibilityVerdictBanner', lang)}
          >
            <VerdictIcon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <h2 className="text-2xl font-medium leading-snug">
              {getVerdictLabel(currentResult.verdict, lang)}
            </h2>
          </div>

          {/* Two plain-language clue cards */}
          <div className="flex flex-col gap-3">
            {currentResult.clues.map((clue, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-border bg-background/70 p-4"
                aria-label={t('accessibilityClueCard', lang)}
              >
                <p className="text-base leading-relaxed text-foreground sm:text-[17px]">
                  {clue}
                </p>
              </div>
            ))}
          </div>

          {/* Uncertainty disclaimer */}
          <p className="mx-auto max-w-md text-center text-sm leading-6 text-muted-foreground">
            {currentResult.uncertaintyNote}
          </p>

          {/* Audio and next actions */}
          <div className="flex flex-col gap-3 pt-1">
            <Button
              onClick={handleListen}
              disabled={isLoadingAudio}
              className="min-h-[72px] w-full rounded-xl bg-primary px-5 text-lg font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-70"
            >
              {isLoadingAudio ? (
                <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
              ) : isPlaying ? (
                <Square className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Play className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
              {isPlaying ? t('stop', lang) : t('listen', lang)}
            </Button>

            {/* Playback controls row */}
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                onClick={handlePlaybackRateChange}
                className="min-h-[48px] rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-secondary"
                aria-label={`${t('playbackSpeed', lang)} ${playbackRate}x`}
              >
                <span className="tabular-nums">{t('speed', lang)} {playbackRate}x</span>
              </Button>

              <Button
                variant="outline"
                onClick={handleRepeatClues}
                className="min-h-[48px] rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-secondary"
              >
                <Repeat className="h-[18px] w-[18px]" aria-hidden="true" />
                {t('repeatClues', lang)}
              </Button>
            </div>

            <Button
              variant="outline"
              onClick={handleAskFamily}
              className="min-h-[72px] w-full rounded-xl border border-border bg-card px-5 text-lg font-medium text-foreground hover:bg-secondary"
            >
              <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
              {t('askFamily', lang)}
            </Button>

            <Button
              variant="ghost"
              onClick={handleCheckAnother}
              className="min-h-[64px] w-full rounded-xl px-5 text-base font-medium text-foreground/70 hover:bg-secondary hover:text-foreground"
            >
              <RotateCcw className="h-[18px] w-[18px]" aria-hidden="true" />
              {t('checkAnother', lang)}
            </Button>
          </div>
        </div>
      </div>
    </motion.section>
  );
}

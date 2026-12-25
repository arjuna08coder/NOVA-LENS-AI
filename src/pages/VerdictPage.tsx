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
  Volume2,
  VolumeX,
  Repeat,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t, getVerdictLabel } from '../lib/i18n';
import { Button } from '../components/ui/button';
import { OrganicCard } from '../registry/kit/cultui-organic-card/registry/default/ui/organic-card';
import { createCardVariants } from '../lib/animations';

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
    setPlaybackRate(prev => prev === 1.0 ? 0.8 : 1.0);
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

  if (!currentResult) {
    return (
      <section className="relative flex flex-1 flex-col items-center justify-center gap-6 py-12 px-4">
        <h1 className="text-2xl font-bold text-foreground text-center">
          {t('appName', lang)}
        </h1>
        <p className="text-lg text-foreground/80 text-center">
          {t('historyEmptyHint', lang)}
        </p>
        <Button
          onClick={() => navigate('/')}
          className="min-h-[72px] rounded-2xl border-2 border-primary bg-primary px-8 text-lg font-medium text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all"
        >
          {t('startChecking', lang)}
        </Button>
      </section>
    );
  }

  const verdictConfig = {
    REAL: {
      icon: <CheckCircle className="w-12 h-12" />,
      bannerClass: 'border-green-700 bg-green-50 text-green-900',
      iconColor: 'text-green-700',
    },
    CAUTION: {
      icon: <AlertTriangle className="w-12 h-12" />,
      bannerClass: 'border-amber-700 bg-amber-50 text-amber-900',
      iconColor: 'text-amber-700',
    },
    LIKELY_AI: {
      icon: <AlertOctagon className="w-12 h-12" />,
      bannerClass: 'border-red-700 bg-red-50 text-red-900',
      iconColor: 'text-red-700',
    },
  };

  const config = verdictConfig[currentResult.verdict];
  const hasProb = typeof currentResult.aiProbability === 'number';
  const aiPercent = hasProb
    ? Math.max(0, Math.min(100, Math.round((currentResult.aiProbability ?? 0) * 100)))
    : null;
  const authPercent = aiPercent !== null ? 100 - aiPercent : null;
  const accentHex =
    currentResult.verdict === 'LIKELY_AI'
      ? '#dc2626'
      : currentResult.verdict === 'CAUTION'
        ? '#d97706'
        : '#16a34a';
  const barColor =
    currentResult.verdict === 'LIKELY_AI'
      ? 'bg-gradient-to-r from-red-500 to-rose-600'
      : currentResult.verdict === 'CAUTION'
        ? 'bg-gradient-to-r from-amber-400 to-orange-500'
        : 'bg-gradient-to-r from-emerald-500 to-green-600';
  const authBarColor =
    currentResult.verdict === 'REAL'
      ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
      : 'bg-slate-400';
  const riskBadgeClass =
    currentResult.scamRisk === 'high'
      ? 'bg-red-100 text-red-800 border-red-300'
      : currentResult.scamRisk === 'medium'
        ? 'bg-amber-100 text-amber-800 border-amber-300'
        : 'bg-emerald-100 text-emerald-800 border-emerald-300';
  const ringRadius = 38;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = aiPercent !== null ? ringCirc - (aiPercent / 100) * ringCirc : ringCirc;

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="relative flex flex-1 flex-col gap-6 py-6 px-2"
    >
      <OrganicCard className="w-full">
        <div className="flex flex-col gap-6 p-1">
          {/* Traffic-light verdict banner */}
          <div
            className={`flex flex-col items-center gap-4 rounded-2xl border-2 p-6 text-center ${config.bannerClass}`}
            role="status"
            aria-label={t('accessibilityVerdictBanner', lang)}
          >
            <div className={config.iconColor}>{config.icon}</div>
            <h2 className="text-3xl font-bold tracking-tight">
              {getVerdictLabel(currentResult.verdict, lang)}
            </h2>

            {/* Radial probability gauge + dual breakdown bars */}
            {aiPercent !== null && authPercent !== null && (
              <div className="mt-1 flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border border-black/5 bg-white/90 p-5 shadow-md sm:flex-row sm:items-center sm:gap-5">
                <div className="relative h-24 w-24 shrink-0">
                  <svg viewBox="0 0 96 96" className="h-24 w-24 -rotate-90">
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(15,23,42,0.09)"
                      strokeWidth="9"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke={accentHex}
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                      style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-2xl font-extrabold leading-none text-foreground">
                      {aiPercent}%
                    </span>
                    <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-foreground/60">
                      AI Risk
                    </span>
                  </div>
                </div>

                <div className="flex w-full flex-1 flex-col gap-3 text-left">
                  <div>
                    <div className="mb-1 flex items-baseline justify-between text-xs font-semibold text-foreground/75">
                      <span>AI Likelihood</span>
                      <span className="font-mono text-sm font-bold text-foreground">{aiPercent}%</span>
                    </div>
                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full bg-black/10"
                      role="progressbar"
                      aria-valuenow={aiPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`AI likelihood ${aiPercent} percent`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                        style={{ width: `${Math.max(aiPercent, 4)}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-baseline justify-between text-xs font-semibold text-foreground/75">
                      <span>Authenticity Score</span>
                      <span className="font-mono text-sm font-bold text-foreground">{authPercent}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/10">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${authBarColor}`}
                        style={{ width: `${Math.max(authPercent, 4)}%` }}
                      />
                    </div>
                  </div>

                  {currentResult.scamRisk && (
                    <div className="flex items-center pt-0.5">
                      <span className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold capitalize ${riskBadgeClass}`}>
                        Scam Risk: {currentResult.scamRisk}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Two plain-language clue cards */}
          <div className="flex flex-col gap-4">
            {currentResult.clues.map((clue, idx) => (
              <motion.div
                key={idx}
                variants={createCardVariants(shouldReduceMotion, idx)}
                initial="initial"
                animate="animate"
                className="rounded-2xl border-2 border-border bg-white/90 p-5 shadow-sm"
                aria-label={t('accessibilityClueCard', lang)}
              >
                <p className="text-lg font-medium text-foreground leading-relaxed">
                  {clue}
                </p>
              </motion.div>
            ))}
          </div>

          {/* Recommended next step */}
          {currentResult.nextStep && (
            <div className="rounded-2xl border-2 border-border bg-muted/40 px-5 py-4 text-base font-medium text-foreground">
              {currentResult.nextStep}
            </div>
          )}

          {/* Google Lens matches (when public URL lookup ran) */}
          {currentResult.lensMatches && currentResult.lensMatches.length > 0 && (
            <div className="flex flex-col gap-2 rounded-2xl border-2 border-border bg-white/90 p-4">
              <p className="text-sm font-semibold text-foreground/80">
                Google Lens web matches
              </p>
              <ul className="flex flex-col gap-2">
                {currentResult.lensMatches.map((m, i) => (
                  <li key={i} className="text-sm">
                    <a
                      href={m.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary underline underline-offset-2"
                    >
                      {m.title || m.source || m.link}
                    </a>
                    {m.source ? <span className="text-foreground/60"> — {m.source}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Uncertainty disclaimer */}
          <p className="text-center text-base text-foreground/70 leading-relaxed px-2">
            {currentResult.uncertaintyNote}
          </p>

          {/* Audio controls */}
          <div className="flex flex-col gap-4 mt-2">
            <Button
              onClick={handleListen}
              disabled={isLoadingAudio}
              className="w-full min-h-[72px] rounded-2xl border-2 border-primary bg-primary text-lg font-medium text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all disabled:opacity-70"
            >
              {isLoadingAudio ? (
                <Loader2 className="mr-3 h-6 w-6 animate-spin" />
              ) : isPlaying ? (
                <Square className="mr-3 h-6 w-6" />
              ) : (
                <Play className="mr-3 h-6 w-6" />
              )}
              {isPlaying ? t('stop', lang) : t('listen', lang)}
            </Button>

            {/* Playback controls row */}
            <div className="flex items-center justify-center gap-3">
              <Button
                variant="outline"
                onClick={handlePlaybackRateChange}
                className="min-h-[48px] rounded-xl border-2 border-border bg-white px-4 text-base font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all"
                aria-label={`Playback speed ${playbackRate}x`}
              >
                <span className="font-mono">{playbackRate}x</span>
              </Button>

              <Button
                variant="outline"
                onClick={handleRepeatClues}
                className="min-h-[48px] rounded-xl border-2 border-border bg-white px-4 text-base font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all"
                aria-label="Repeat clues"
              >
                <Repeat className="mr-2 h-5 w-5" aria-hidden="true" />
                Repeat Clues
              </Button>
            </div>

            <Button
              onClick={handleAskFamily}
              className="w-full min-h-[72px] rounded-2xl border-2 border-primary bg-primary text-lg font-medium text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all"
            >
              <MessageCircle className="mr-3 h-6 w-6" aria-hidden="true" />
              {t('askFamily', lang)}
            </Button>

            <Button
              onClick={handleCheckAnother}
              variant="outline"
              className="w-full min-h-[72px] rounded-2xl border-2 border-primary bg-transparent text-lg font-medium text-primary hover:bg-muted active:scale-[0.98] transition-all"
            >
              <RotateCcw className="mr-3 h-6 w-6" aria-hidden="true" />
              {t('checkAnother', lang)}
            </Button>
          </div>
        </div>
      </OrganicCard>
    </motion.section>
  );
}
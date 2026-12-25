import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { ReactNode } from 'react';
import type { Lang } from '../lib/i18n';
import { DEFAULT_LANG } from '../lib/i18n';
import type { AnalysisResult, Verdict } from '../lib/api';
import { AnalyzeError, analyzeMedia, getAnalysingStepLabel } from '../lib/api';
import {
  getStoredLanguage,
  setStoredLanguage,
  getTrustedContact,
  setTrustedContact,
  removeTrustedContact,
  saveCheck,
  type TrustedContact,
} from '../lib/localData';

export interface StartAnalysisPayload {
  mediaType: 'photo' | 'video' | 'voice';
  /** The picked photo / video / voice note, uploaded to POST /analyze. */
  file?: File;
  /** Only set by the demo-preset drawer (previews a verdict screen). */
  demoPreset?: Verdict;
}

interface AppContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;

  trustedContact: TrustedContact | null;
  saveTrustedContact: (contact: TrustedContact) => void;
  removeTrustedContact: () => void;

  familyModalOpen: boolean;
  setFamilyModalOpen: (open: boolean) => void;

  isAnalyzing: boolean;
  elapsedTime: number;
  stepLabel: string;
  currentMediaType: 'photo' | 'video' | 'voice' | null;
  currentFile: File | null;
  currentResult: AnalysisResult | null;
  analysisError: string | null;
  /** Machine-readable code from the backend (for example NIM_CONTENT_SAFETY). */
  analysisErrorCode: string | null;
  startAnalysis: (payload: StartAnalysisPayload) => void;
  /** Run the last check again (same file, current language). */
  retryAnalysis: () => void;
  cancelAnalysis: () => void;
  clearResult: () => void;

  showDemoPresets: boolean;
  setShowDemoPresets: (show: boolean) => void;
  isOfflineDemo: boolean;
  setIsOfflineDemo: (v: boolean) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const stored = getStoredLanguage();
    if (stored === 'en' || stored === 'ta' || stored === 'hi') return stored;
    return DEFAULT_LANG;
  });

  const [trustedContact, setTrustedContactState] = useState<TrustedContact | null>(getTrustedContact);

  const [familyModalOpen, setFamilyModalOpen] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [currentMediaType, setCurrentMediaType] = useState<'photo' | 'video' | 'voice' | null>(null);
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [currentResult, setCurrentResult] = useState<AnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisErrorCode, setAnalysisErrorCode] = useState<string | null>(null);

  const [showDemoPresets, setShowDemoPresets] = useState(false);
  const [isOfflineDemo, setIsOfflineDemo] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const lastRequestRef = useRef<StartAnalysisPayload | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (stepTimerRef.current) {
      clearInterval(stepTimerRef.current);
      stepTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
      cleanup();
    };
  }, [cleanup]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    setStoredLanguage(next);
  }, []);

  const saveTrustedContact = useCallback((contact: TrustedContact) => {
    setTrustedContact(contact);
    setTrustedContactState(contact);
  }, []);

  const removeTrustedContactCb = useCallback(() => {
    removeTrustedContact();
    setTrustedContactState(null);
  }, []);

  const runAnalysis = useCallback(
    (payload: StartAnalysisPayload, remember: boolean) => {
      const { mediaType, file, demoPreset } = payload;
      if (remember) lastRequestRef.current = payload;

      // A new run replaces any check still in flight.
      if (abortRef.current) abortRef.current.abort();
      cleanup();

      setCurrentMediaType(mediaType);
      setCurrentFile(file ?? null);
      setIsAnalyzing(true);
      setCurrentResult(null);
      setAnalysisError(null);
      setAnalysisErrorCode(null);
      setElapsedTime(0);
      setStepIndex(0);

      const controller = new AbortController();
      abortRef.current = controller;

      timerRef.current = setInterval(() => {
        setElapsedTime((t) => t + 1);
      }, 1000);

      stepTimerRef.current = setInterval(() => {
        setStepIndex((i) => i + 1);
      }, 2500);

      const settle = () => {
        if (abortRef.current === controller) {
          abortRef.current = null;
          cleanup();
        }
      };

      analyzeMedia({ mediaType, lang, file, demoPreset, signal: controller.signal })
        .then((result) => {
          // Ignore a run that was cancelled or replaced by a newer one.
          if (controller.signal.aborted || abortRef.current !== controller) return;
          setCurrentResult(result);
          saveCheck(mediaType, result);
          setAnalysisError(null);
          setAnalysisErrorCode(null);
          setIsAnalyzing(false);
          settle();
        })
        .catch((err) => {
          if (abortRef.current !== controller) return;
          if (controller.signal.aborted) {
            setAnalysisError('cancelled');
            setAnalysisErrorCode(null);
          } else {
            setAnalysisError((err as Error).message || 'failed');
            setAnalysisErrorCode(err instanceof AnalyzeError ? err.code : null);
          }
          setIsAnalyzing(false);
          settle();
        });
    },
    [lang, cleanup]
  );

  const startAnalysis = useCallback(
    (payload: StartAnalysisPayload) => runAnalysis(payload, true),
    [runAnalysis]
  );

  const retryAnalysis = useCallback(() => {
    const last = lastRequestRef.current;
    if (last) runAnalysis(last, true);
  }, [runAnalysis]);

  const cancelAnalysis = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
  }, []);

  const clearResult = useCallback(() => {
    setCurrentResult(null);
    setAnalysisError(null);
    setAnalysisErrorCode(null);
    setCurrentMediaType(null);
    setCurrentFile(null);
    setElapsedTime(0);
    setStepIndex(0);
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    cleanup();
  }, [cleanup]);

  const stepLabel = getAnalysingStepLabel(stepIndex, lang);

  const value: AppContextValue = {
    lang,
    setLang,
    trustedContact,
    saveTrustedContact,
    removeTrustedContact: removeTrustedContactCb,
    familyModalOpen,
    setFamilyModalOpen,
    isAnalyzing,
    elapsedTime,
    stepLabel,
    currentMediaType,
    currentFile,
    currentResult,
    analysisError,
    analysisErrorCode,
    startAnalysis,
    retryAnalysis,
    cancelAnalysis,
    clearResult,
    showDemoPresets,
    setShowDemoPresets,
    isOfflineDemo,
    setIsOfflineDemo,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

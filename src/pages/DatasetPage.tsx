import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Database,
  ExternalLink,
  HardDrive,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cn } from '../lib/utils';
import { getEvalCopy, type EvalCopy } from '../lib/evalCopy';
import {
  fetchEvalSamples,
  fetchEvalSummary,
  formatBytes,
  resolveEvalUrl,
  type EvalLabel,
  type EvalListResponse,
  type EvalMediaType,
  type EvalSample,
  type EvalSummary,
} from '../lib/evalApi';
import { Button } from '../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';

const PAGE_SIZE = 12;
const LANG_VALUES = new Set(['en', 'ta', 'hi']);
const MEDIA_VALUES = new Set(['photo', 'audio', 'video']);
const LABEL_VALUES = new Set(['real', 'fake', 'scam']);

const LABEL_STYLES: Record<EvalLabel, string> = {
  real: 'border-green-700 bg-green-50 text-green-900',
  fake: 'border-amber-700 bg-amber-50 text-amber-900',
  scam: 'border-red-700 bg-red-50 text-red-900',
};

function labelText(label: string, copy: EvalCopy): string {
  if (label === 'real') return copy.real;
  if (label === 'fake') return copy.fake;
  if (label === 'scam') return copy.scam;
  return label;
}

function mediaLabel(mediaType: string, copy: EvalCopy): string {
  if (mediaType === 'photo') return copy.photo;
  if (mediaType === 'audio') return copy.audio;
  if (mediaType === 'video') return copy.video;
  return mediaType;
}

function langLabel(language: string, copy: EvalCopy): string {
  if (language === 'en') return copy.english;
  if (language === 'ta') return copy.tamil;
  if (language === 'hi') return copy.hindi;
  return language || '—';
}

/** Colour the expected-verdict pill by what the manifest says the verdict should be. */
function expectedStyle(expected: string): string {
  const value = expected.toLowerCase();
  if (value.includes('not real')) return 'border-red-700 bg-red-50 text-red-900';
  if (value.includes('likely_ai') || value.includes('caution')) return 'border-amber-700 bg-amber-50 text-amber-900';
  if (value.includes('real')) return 'border-green-700 bg-green-50 text-green-900';
  return 'border-border bg-muted text-foreground';
}

function sortEntries(entries: Record<string, number>): Array<[string, number]> {
  return Object.entries(entries)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'min-h-[44px] rounded-xl border-2 px-4 py-2 text-base font-medium transition-all active:scale-[0.97]',
        active
          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
          : 'border-border bg-white text-foreground hover:bg-muted'
      )}
    >
      {children}
    </button>
  );
}

function FilterGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-foreground/60">{label}</span>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((option) => (
          <Chip key={option.value || 'all'} active={value === option.value} onClick={() => onChange(option.value)}>
            {option.label}
          </Chip>
        ))}
      </div>
    </div>
  );
}

function StatTile({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border-2 border-border bg-white p-4 shadow-sm">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        {icon}
      </div>
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-medium text-foreground/60">{label}</span>
        <span className="truncate text-2xl font-bold leading-tight text-foreground">{value}</span>
      </div>
    </div>
  );
}

function SummaryRow({
  label,
  entries,
  nameFor,
}: {
  label: string;
  entries: Record<string, number>;
  nameFor: (key: string) => string;
}) {
  const sorted = sortEntries(entries);
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 pt-0.5 text-sm font-medium text-foreground/60">{label}</span>
      <div className="flex flex-wrap justify-end gap-1.5">
        {sorted.length === 0 ? (
          <span className="text-sm text-foreground/50">—</span>
        ) : (
          sorted.map(([key, count]) => (
            <span
              key={key}
              className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-sm font-semibold text-foreground"
            >
              {nameFor(key)}
              <span className="text-foreground/60">{count}</span>
            </span>
          ))
        )}
      </div>
    </div>
  );
}

function AudioSample({ sample, copy }: { sample: EvalSample; copy: EvalCopy }) {
  const url = resolveEvalUrl(sample.fileUrl);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      setFailed(false);
      audio.play().catch(() => setFailed(true));
    } else {
      audio.pause();
    }
  };

  const seek = (value: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(value)) return;
    audio.currentTime = value;
    setCurrent(value);
  };

  return (
    <div className="flex flex-col gap-2 bg-muted/50 px-4 py-4">
      <audio
        ref={audioRef}
        src={url}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
        onLoadedMetadata={(event) => {
          const value = event.currentTarget.duration;
          setDuration(Number.isFinite(value) && value > 0 ? value : 0);
        }}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onError={() => {
          setFailed(true);
          setPlaying(false);
        }}
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? copy.pause : copy.play}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-primary text-primary-foreground shadow-sm transition-all hover:bg-primary/90 active:scale-95"
        >
          {playing ? (
            <Pause className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 h-5 w-5" aria-hidden="true" />
          )}
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold text-foreground/75">{copy.audio}</span>
            <span className="ml-auto text-sm font-medium tabular-nums text-foreground/55">
              {formatTime(current)} / {formatTime(duration)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.05}
            value={Math.min(current, duration || 0)}
            disabled={duration <= 0}
            onChange={(event) => seek(Number(event.target.value))}
            aria-label={playing ? copy.pause : copy.play}
            className="h-1.5 w-full cursor-pointer accent-[#003399] disabled:cursor-default disabled:opacity-60"
          />
        </div>
      </div>
      {failed && (
        <p role="alert" className="flex items-center gap-1.5 text-sm font-medium text-red-700">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {copy.audioError}
        </p>
      )}
    </div>
  );
}

function SampleCard({
  sample,
  copy,
  onPreview,
  reduceMotion,
}: {
  sample: EvalSample;
  copy: EvalCopy;
  onPreview: (sample: EvalSample) => void;
  reduceMotion: boolean;
}) {
  const url = resolveEvalUrl(sample.fileUrl);

  return (
    <motion.article
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="overflow-hidden rounded-2xl border-2 border-border bg-white shadow-sm"
    >
      {sample.mediaType === 'photo' && (
        <button
          type="button"
          onClick={() => onPreview(sample)}
          className="block w-full cursor-zoom-in bg-muted/60 text-left"
          aria-label={`${copy.preview}: ${sample.name}`}
        >
          <img
            src={url}
            alt={`${labelText(sample.label, copy)} sample ${sample.name}`}
            loading="lazy"
            decoding="async"
            className="h-44 w-full object-cover"
          />
        </button>
      )}

      {sample.mediaType === 'video' && (
        <video controls preload="metadata" src={url} className="w-full bg-black" aria-label={sample.name} />
      )}

      {sample.mediaType === 'audio' && <AudioSample sample={sample} copy={copy} />}

      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center rounded-lg border-2 px-2.5 py-1 text-sm font-bold',
              LABEL_STYLES[sample.label]
            )}
          >
            {labelText(sample.label, copy)}
          </span>
          <span className="inline-flex items-center rounded-lg border border-border bg-muted px-2.5 py-1 text-sm font-semibold text-foreground/80">
            {langLabel(sample.language, copy)}
          </span>
          <span className="inline-flex items-center rounded-lg border border-border bg-muted px-2.5 py-1 text-sm font-semibold text-foreground/80">
            {mediaLabel(sample.mediaType, copy)}
          </span>
          <span className="ml-auto text-sm font-medium text-foreground/50">{formatBytes(sample.sizeBytes)}</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <p className="break-all font-mono text-sm text-foreground/55">{sample.name}</p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-foreground/60">{copy.expected}:</span>
            <span
              className={cn(
                'inline-flex items-center rounded-lg border-2 px-2.5 py-0.5 text-sm font-bold',
                expectedStyle(sample.expected)
              )}
            >
              {sample.expected}
            </span>
          </div>
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
          <dt className="font-medium text-foreground/55">{copy.source}</dt>
          <dd className="break-words text-foreground/80">{sample.source || '—'}</dd>
          <dt className="font-medium text-foreground/55">{copy.licence}</dt>
          <dd className="break-words text-foreground/80">{sample.licence || '—'}</dd>
        </dl>

        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-2 border-border bg-white px-3 text-base font-medium text-primary transition-all hover:bg-muted active:scale-[0.98]"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          {copy.openFile}
        </a>
      </div>
    </motion.article>
  );
}

function PreviewDialog({
  sample,
  copy,
  onClose,
}: {
  sample: EvalSample | null;
  copy: EvalCopy;
  onClose: () => void;
}) {
  if (!sample) return null;
  const url = resolveEvalUrl(sample.fileUrl);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="w-[92vw] max-w-lg rounded-2xl border-2 border-border bg-white p-5 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="pr-8 text-lg font-bold text-foreground">{copy.preview}</DialogTitle>
          <DialogDescription className="break-all font-mono text-sm text-foreground/60">{sample.name}</DialogDescription>
        </DialogHeader>
        <img
          src={url}
          alt={`${labelText(sample.label, copy)} sample ${sample.name}`}
          className="mt-3 max-h-[55vh] w-full rounded-xl border border-border bg-muted/50 object-contain"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center rounded-lg border-2 px-2.5 py-1 text-sm font-bold',
              LABEL_STYLES[sample.label]
            )}
          >
            {labelText(sample.label, copy)}
          </span>
          <span
            className={cn(
              'inline-flex items-center rounded-lg border-2 px-2.5 py-1 text-sm font-bold',
              expectedStyle(sample.expected)
            )}
          >
            {sample.expected}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
          <dt className="font-medium text-foreground/55">{copy.source}</dt>
          <dd className="break-words text-foreground/80">{sample.source || '—'}</dd>
          <dt className="font-medium text-foreground/55">{copy.licence}</dt>
          <dd className="break-words text-foreground/80">{sample.licence || '—'}</dd>
        </dl>
      </DialogContent>
    </Dialog>
  );
}

function ErrorPanel({
  copy,
  detail,
  onRetry,
}: {
  copy: EvalCopy;
  detail?: string | null;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border-2 border-red-200 bg-red-50/70 p-6 text-center">
      <AlertCircle className="h-10 w-10 text-red-700" aria-hidden="true" />
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-bold text-red-900">{copy.errorTitle}</h2>
        <p className="text-base text-red-900/75">{copy.errorHint}</p>
      </div>
      <div className="flex w-full flex-col gap-1 rounded-xl border border-red-200 bg-white/85 px-4 py-3 text-left" dir="ltr">
        <span className="text-sm font-medium text-foreground/60">{copy.apiHint}</span>
        <code className="font-mono text-sm font-semibold text-foreground">python backend/app.py</code>
      </div>
      {detail && <p className="break-words text-sm text-red-900/70">{detail}</p>}
      <Button
        onClick={onRetry}
        className="min-h-[56px] w-full rounded-2xl border-2 border-primary bg-primary text-base font-semibold text-primary-foreground transition-all hover:bg-primary/90 active:scale-[0.98]"
      >
        <RefreshCw className="h-5 w-5" aria-hidden="true" />
        {copy.retry}
      </Button>
    </div>
  );
}

export default function DatasetPage() {
  const { lang } = useApp();
  const copy = useMemo(() => getEvalCopy(lang), [lang]);
  const shouldReduceMotion = useReducedMotion() ?? false;

  const [summary, setSummary] = useState<EvalSummary | null>(null);
  const [data, setData] = useState<EvalListResponse | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingList, setLoadingList] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  // Filters and paging live in the URL (?lang=hi&media=audio&label=fake&offset=12)
  // so a filtered view can be shared or reloaded. Unknown values are ignored.
  const [searchParams, setSearchParams] = useSearchParams();
  const rawLang = searchParams.get('lang') ?? '';
  const rawMedia = searchParams.get('media') ?? searchParams.get('media_type') ?? '';
  const rawLabel = searchParams.get('label') ?? '';
  const langFilter = LANG_VALUES.has(rawLang) ? rawLang : '';
  const mediaFilter = MEDIA_VALUES.has(rawMedia) ? rawMedia : '';
  const labelFilter = LABEL_VALUES.has(rawLabel) ? rawLabel : '';
  const parsedOffset = Number.parseInt(searchParams.get('offset') ?? '0', 10);
  const offset = Number.isFinite(parsedOffset) && parsedOffset > 0 ? Math.floor(parsedOffset / PAGE_SIZE) * PAGE_SIZE : 0;
  const [preview, setPreview] = useState<EvalSample | null>(null);

  const retry = useCallback(() => setReloadKey((key) => key + 1), []);

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      // Any filter change starts again from the first page.
      if (!('offset' in changes)) next.delete('offset');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoadingSummary(true);
    setSummaryError(null);
    fetchEvalSummary(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setSummary(res);
        setLoadingSummary(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setSummaryError(err instanceof Error ? err.message : String(err));
        setLoadingSummary(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingList(true);
    setListError(null);
    fetchEvalSamples(
      {
        lang: langFilter || undefined,
        mediaType: mediaFilter || undefined,
        label: labelFilter || undefined,
        limit: PAGE_SIZE,
        offset,
      },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setData(res);
        setLoadingList(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setListError(err instanceof Error ? err.message : String(err));
        setLoadingList(false);
      });
    return () => controller.abort();
  }, [langFilter, mediaFilter, labelFilter, offset, reloadKey]);

  const updateLang = (value: string) => updateParams({ lang: value || null });
  const updateMedia = (value: string) => updateParams({ media: value || null });
  const updateLabel = (value: string) => updateParams({ label: value || null });
  const clearFilters = () => updateParams({ lang: null, media: null, label: null });
  const goToOffset = (nextOffset: number) =>
    updateParams({ offset: nextOffset > 0 ? String(nextOffset) : null });

  const initialLoading = loadingSummary && !summary;
  const hasActiveFilters = Boolean(langFilter || mediaFilter || labelFilter);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  const detailFor = (message: string | null): string | null => {
    if (!message) return null;
    if (message.toLowerCase().includes('not reachable')) return null;
    return message;
  };

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="relative flex flex-1 flex-col gap-5 px-1 py-5"
    >
      {/* Header */}
      <header className="flex flex-col gap-3 px-1">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-primary bg-primary/10 text-primary">
            <Database className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="flex min-w-0 flex-col">
            <h1 className="text-2xl font-bold leading-tight text-foreground">{copy.title}</h1>
            <p className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground/60">
              <span
                className={cn('h-2 w-2 shrink-0 rounded-full', summary ? 'bg-green-600' : 'bg-foreground/30')}
                aria-hidden="true"
              />
              {copy.liveNote}
            </p>
          </div>
        </div>
        <p className="text-base leading-relaxed text-foreground/75">{copy.subtitle}</p>
      </header>

      {initialLoading && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-white p-8 text-center shadow-sm">
          <Loader2 className="h-9 w-9 animate-spin text-primary" aria-hidden="true" />
          <p className="text-lg font-semibold text-foreground">{copy.loading}</p>
          <p className="text-sm text-foreground/60">{copy.loadingHint}</p>
        </div>
      )}

      {!initialLoading && !summary && summaryError && (
        <ErrorPanel copy={copy} detail={detailFor(summaryError)} onRetry={retry} />
      )}

      {summary && (
        <>
          {/* Snapshot */}
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              icon={<Database className="h-5 w-5" aria-hidden="true" />}
              label={copy.files}
              value={String(summary.total)}
            />
            <StatTile
              icon={<HardDrive className="h-5 w-5" aria-hidden="true" />}
              label={copy.size}
              value={formatBytes(summary.totalBytes)}
            />
          </div>

          <div className="flex flex-col gap-2.5 rounded-2xl border-2 border-border bg-white p-4 shadow-sm">
            <SummaryRow
              label={copy.byFolder}
              entries={summary.counts.byFolder}
              nameFor={(key) => labelText(key, copy)}
            />
            <SummaryRow
              label={copy.byMedia}
              entries={summary.counts.byMediaType}
              nameFor={(key) => mediaLabel(key, copy)}
            />
            <SummaryRow
              label={copy.filterLanguage}
              entries={summary.counts.byLanguage}
              nameFor={(key) => langLabel(key, copy)}
            />
          </div>

          {/* Filters */}
          <div className="flex flex-col gap-4 rounded-2xl border-2 border-border bg-white p-4 shadow-sm">
            <FilterGroup
              label={copy.filterLanguage}
              value={langFilter}
              onChange={updateLang}
              options={[
                { value: '', label: copy.all },
                { value: 'en', label: copy.english },
                { value: 'ta', label: copy.tamil },
                { value: 'hi', label: copy.hindi },
              ]}
            />
            <FilterGroup
              label={copy.filterMedia}
              value={mediaFilter}
              onChange={updateMedia}
              options={[
                { value: '', label: copy.all },
                { value: 'photo', label: copy.photo },
                { value: 'audio', label: copy.audio },
                { value: 'video', label: copy.video },
              ]}
            />
            <FilterGroup
              label={copy.filterLabel}
              value={labelFilter}
              onChange={updateLabel}
              options={[
                { value: '', label: copy.all },
                { value: 'real', label: copy.real },
                { value: 'fake', label: copy.fake },
                { value: 'scam', label: copy.scam },
              ]}
            />
          </div>

          {/* Sample list */}
          {listError && !data ? (
            <ErrorPanel copy={copy} detail={detailFor(listError)} onRetry={retry} />
          ) : data ? (
            <>
              <div className="flex min-h-[28px] items-center justify-between gap-2 px-1">
                <p className="text-base font-semibold text-foreground/80">
                  {data.items.length > 0
                    ? copy.showing(data.offset + 1, data.offset + data.items.length, data.total)
                    : ''}
                </p>
                {loadingList && (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" aria-hidden="true" />
                )}
              </div>

              {listError && (
                <p role="alert" className="flex items-center gap-2 rounded-xl border-2 border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {detailFor(listError) ?? copy.errorTitle}
                </p>
              )}

              {data.items.length === 0 ? (
                <div className="flex flex-col items-center gap-4 rounded-2xl border-2 border-border bg-white p-8 text-center shadow-sm">
                  <Database className="h-10 w-10 text-primary/60" aria-hidden="true" />
                  <div className="flex flex-col gap-1">
                    <h2 className="text-lg font-bold text-foreground">{copy.emptyTitle}</h2>
                    <p className="text-base text-foreground/70">{copy.emptyHint}</p>
                  </div>
                  {hasActiveFilters && (
                    <Button
                      onClick={clearFilters}
                      variant="outline"
                      className="min-h-[52px] rounded-2xl border-2 border-primary bg-white px-6 text-base font-semibold text-primary transition-all hover:bg-muted active:scale-[0.98]"
                    >
                      {copy.clearFilters}
                    </Button>
                  )}
                </div>
              ) : (
                <div
                  className={cn(
                    'flex flex-col gap-4 transition-opacity duration-200',
                    loadingList && 'opacity-60'
                  )}
                  aria-busy={loadingList}
                >
                  {data.items.map((sample) => (
                    <SampleCard
                      key={sample.id}
                      sample={sample}
                      copy={copy}
                      onPreview={setPreview}
                      reduceMotion={shouldReduceMotion}
                    />
                  ))}
                </div>
              )}

              {data.total > PAGE_SIZE && (
                <div className="flex items-center justify-between gap-3">
                  <Button
                    variant="outline"
                    onClick={() => goToOffset(Math.max(0, offset - PAGE_SIZE))}
                    disabled={offset === 0 || loadingList}
                    className="min-h-[56px] flex-1 rounded-2xl border-2 border-border bg-white text-base font-semibold text-foreground transition-all hover:bg-muted active:scale-[0.98] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                    {copy.prev}
                  </Button>
                  <span className="shrink-0 text-sm font-semibold text-foreground/70">
                    {copy.page(currentPage, totalPages)}
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => goToOffset(offset + PAGE_SIZE)}
                    disabled={offset + PAGE_SIZE >= data.total || loadingList}
                    className="min-h-[56px] flex-1 rounded-2xl border-2 border-border bg-white text-base font-semibold text-foreground transition-all hover:bg-muted active:scale-[0.98] disabled:opacity-40"
                  >
                    {copy.next}
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </Button>
                </div>
              )}
            </>
          ) : null}
        </>
      )}

      <PreviewDialog sample={preview} copy={copy} onClose={() => setPreview(null)} />
    </motion.section>
  );
}

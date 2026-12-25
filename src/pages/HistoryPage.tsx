import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { t, getVerdictLabel, getMediaTypeLabel } from '../lib/i18n';
import { getHistory, deleteCheck, clearHistory, type CheckRecord } from '../lib/localData';
import { Button } from '../components/ui/button';
import { Trash2, RefreshCw, ClipboardList, AlertCircle, Trash, X, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { createCardVariants } from '../lib/animations';
import * as DialogPrimitive from '@radix-ui/react-dialog';

const OVERLAY_CLASS =
  'fixed inset-0 z-50 bg-foreground/30 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0';
const DIALOG_CLASS =
  'fixed left-1/2 top-1/2 z-50 grid w-[92vw] max-w-sm -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-border bg-card p-6 text-foreground shadow-[0_8px_24px_rgba(0,0,0,0.08)] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0';
const DIALOG_CLOSE_BUTTON =
  'absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl text-foreground/60 transition-colors duration-150 hover:bg-secondary hover:text-foreground';
const DANGER_BUTTON =
  'min-h-[52px] flex-1 rounded-xl border border-danger/30 bg-danger/10 text-sm font-medium text-danger hover:bg-danger/15';
const SECONDARY_BUTTON =
  'min-h-[52px] flex-1 rounded-xl border border-border bg-card text-sm font-medium text-foreground hover:bg-secondary';

export default function HistoryPage() {
  const { lang } = useApp();
  const [records, setRecords] = useState<CheckRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showClearAllDialog, setShowClearAllDialog] = useState(false);
  const shouldReduceMotion = useReducedMotion() ?? false;

  const load = () => {
    setLoading(true);
    setError(false);
    try {
      const data = getHistory();
      setRecords(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = (id: string) => {
    setDeletingId(id);
    setTimeout(() => {
      deleteCheck(id);
      setRecords(getHistory());
      setDeletingId(null);
      setConfirmDeleteId(null);
    }, 180);
  };

  const handleClearAll = () => {
    clearHistory();
    setRecords([]);
    setShowClearAllDialog(false);
  };

  if (loading) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-3 py-12">
        <Loader2 className="h-[18px] w-[18px] animate-spin text-primary" aria-hidden="true" />
        <p className="text-base text-muted-foreground">{t('loadingHistory', lang)}</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-5 py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-danger/10 text-danger">
          <AlertCircle className="h-[18px] w-[18px]" aria-hidden="true" />
        </div>
        <p className="max-w-xs text-lg font-medium leading-snug text-foreground">
          {t('historyError', lang)}
        </p>
        <Button
          onClick={load}
          className="min-h-[64px] rounded-xl bg-primary px-6 text-base font-medium text-primary-foreground hover:bg-primary/90"
        >
          <RefreshCw className="h-[18px] w-[18px]" aria-hidden="true" />
          {t('refresh', lang)}
        </Button>
      </section>
    );
  }

  if (records.length === 0) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-5 py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-foreground/60">
          <ClipboardList className="h-[18px] w-[18px]" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-medium text-foreground">
            {t('historyEmpty', lang)}
          </h1>
          <p className="max-w-sm text-base leading-relaxed text-foreground/70">
            {t('historyEmptyHint', lang)}
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex min-h-[64px] items-center justify-center rounded-xl bg-primary px-6 text-base font-medium text-primary-foreground transition-colors duration-150 hover:bg-primary/90"
        >
          {t('startChecking', lang)}
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-5 py-2">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[28px] font-medium leading-tight text-foreground">
          {t('historyTitle', lang)}
        </h1>
        <DialogPrimitive.Root open={showClearAllDialog} onOpenChange={setShowClearAllDialog}>
          <DialogPrimitive.Trigger asChild>
            <Button
              variant="ghost"
              className="min-h-[48px] rounded-xl px-3 text-sm font-medium text-foreground/70 hover:bg-secondary hover:text-foreground"
            >
              <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
              Clear all
            </Button>
          </DialogPrimitive.Trigger>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className={OVERLAY_CLASS} />
            <DialogPrimitive.Content className={DIALOG_CLASS}>
              <div className="flex flex-col gap-2 pr-8">
                <DialogPrimitive.Title className="text-lg font-medium text-foreground">
                  Delete all checks?
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-sm leading-relaxed text-foreground/70">
                  This will remove all saved results from your history. This action cannot be undone.
                </DialogPrimitive.Description>
              </div>
              <div className="flex gap-3 pt-2">
                <DialogPrimitive.Close asChild>
                  <Button variant="outline" className={SECONDARY_BUTTON}>
                    Cancel
                  </Button>
                </DialogPrimitive.Close>
                <Button onClick={handleClearAll} className={DANGER_BUTTON}>
                  Delete all
                </Button>
              </div>
              <DialogPrimitive.Close className={DIALOG_CLOSE_BUTTON}>
                <X className="h-[18px] w-[18px]" aria-hidden="true" />
                <span className="sr-only">Close</span>
              </DialogPrimitive.Close>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      </div>

      <div className="flex flex-col gap-3">
        {records.map((record, idx) => (
          <motion.div
            key={record.id}
            variants={createCardVariants(shouldReduceMotion, idx)}
            initial="initial"
            animate="animate"
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-muted-foreground">
                {getMediaTypeLabel(record.mediaType, lang)}
              </span>
              <span
                className={cn(
                  'inline-flex shrink-0 items-center rounded-lg border px-2.5 py-1 text-sm font-medium',
                  record.verdict === 'REAL' && 'border-success/30 bg-success/10 text-success',
                  record.verdict === 'CAUTION' && 'border-warning/30 bg-warning/10 text-warning',
                  record.verdict === 'LIKELY_AI' && 'border-danger/30 bg-danger/10 text-danger'
                )}
              >
                {getVerdictLabel(record.verdict, lang)}
              </span>
            </div>

            <p className="text-base leading-relaxed text-foreground">
              {record.clues[0]}
            </p>

            <p className="text-sm tabular-nums text-muted-foreground">
              {new Date(record.createdAt).toLocaleDateString(
                lang === 'ta' ? 'ta-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN',
                { day: 'numeric', month: 'short', year: 'numeric' }
              )}
            </p>

            <DialogPrimitive.Root
              open={confirmDeleteId === record.id}
              onOpenChange={(open) => open || setConfirmDeleteId(null)}
            >
              <DialogPrimitive.Trigger asChild>
                <Button
                  variant="outline"
                  disabled={deletingId === record.id}
                  onClick={() => setConfirmDeleteId(record.id)}
                  className={cn(
                    'min-h-[44px] self-start rounded-lg border px-3.5 text-sm font-medium disabled:opacity-50',
                    confirmDeleteId === record.id
                      ? 'border-danger/30 bg-danger/10 text-danger hover:bg-danger/15'
                      : 'border-border bg-card text-foreground/70 hover:bg-secondary hover:text-foreground'
                  )}
                >
                  <Trash className="h-[18px] w-[18px]" aria-hidden="true" />
                  {t('deleteCheck', lang)}
                </Button>
              </DialogPrimitive.Trigger>
              <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className={OVERLAY_CLASS} />
                <DialogPrimitive.Content className={DIALOG_CLASS}>
                  <div className="flex flex-col gap-2 pr-8">
                    <DialogPrimitive.Title className="text-lg font-medium text-foreground">
                      {t('deleteConfirmTitle', lang)}
                    </DialogPrimitive.Title>
                    <DialogPrimitive.Description className="text-sm leading-relaxed text-foreground/70">
                      {t('deleteConfirmBody', lang)}
                    </DialogPrimitive.Description>
                  </div>
                  <div className="flex gap-3 pt-2">
                    <DialogPrimitive.Close className={cn(SECONDARY_BUTTON, 'px-4 py-2')}>
                      {t('close', lang)}
                    </DialogPrimitive.Close>
                    <Button onClick={() => handleDelete(record.id)} className={DANGER_BUTTON}>
                      {t('confirm', lang)}
                    </Button>
                  </div>
                  <DialogPrimitive.Close className={DIALOG_CLOSE_BUTTON}>
                    <X className="h-[18px] w-[18px]" aria-hidden="true" />
                    <span className="sr-only">Close</span>
                  </DialogPrimitive.Close>
                </DialogPrimitive.Content>
              </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

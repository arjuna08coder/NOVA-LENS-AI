import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { t, getVerdictLabel, getMediaTypeLabel } from '../lib/i18n';
import { getHistory, deleteCheck, clearHistory, type CheckRecord } from '../lib/localData';
import { Button } from '../components/ui/button';
import { Trash2, RefreshCw, ClipboardList, AlertCircle, Trash, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { createCardVariants } from '../lib/animations';
import * as DialogPrimitive from '@radix-ui/react-dialog';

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
      <section className="relative flex flex-1 flex-col items-center justify-center gap-6 py-12 px-4">
        <p className="text-2xl font-bold text-foreground animate-pulse">
          {t('loadingHistory', lang)}
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="relative flex flex-1 flex-col items-center justify-center gap-6 py-12 px-4">
        <AlertCircle className="w-16 h-16 text-primary" aria-hidden="true" />
        <p className="text-xl font-medium text-foreground text-center max-w-xs">
          {t('historyError', lang)}
        </p>
        <Button
          onClick={load}
          className="min-h-[72px] rounded-2xl border-2 border-primary bg-primary px-8 text-lg font-medium text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all"
        >
          <RefreshCw className="w-6 h-6 mr-2" aria-hidden="true" />
          {t('refresh', lang)}
        </Button>
      </section>
    );
  }

  if (records.length === 0) {
    return (
      <section className="relative flex flex-1 flex-col items-center justify-center gap-6 py-12 px-4">
        <ClipboardList className="w-16 h-16 text-primary/80" aria-hidden="true" />
        <p className="text-2xl font-bold text-foreground text-center">
          {t('historyEmpty', lang)}
        </p>
        <p className="text-lg text-foreground/70 text-center max-w-xs">
          {t('historyEmptyHint', lang)}
        </p>
        <Link
          to="/"
          className="flex items-center justify-center min-h-[72px] rounded-2xl border-2 border-primary bg-primary px-8 text-lg font-medium text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all"
        >
          {t('startChecking', lang)}
        </Link>
      </section>
    );
  }

  return (
    <section className="relative flex flex-1 flex-col gap-5 py-4 px-2">
      <div className="flex items-center justify-between px-2 mb-2">
        <h1 className="text-2xl font-bold text-foreground">
          {t('historyTitle', lang)}
        </h1>
        {records.length > 0 && (
          <DialogPrimitive.Root open={showClearAllDialog} onOpenChange={setShowClearAllDialog}>
            <DialogPrimitive.Trigger asChild>
              <Button
                variant="ghost"
                className="min-h-[48px] rounded-xl text-base font-medium text-foreground/70 hover:bg-muted hover:text-foreground active:scale-[0.98] transition-all"
              >
                <Trash2 className="mr-2 w-5 h-5" aria-hidden="true" />
                Clear All
              </Button>
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
              <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 grid w-full max-w-sm -translate-x-1/2 -translate-y-1/2 gap-4 border-2 border-border bg-white p-6 shadow-xl rounded-2xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0">
                <div className="flex flex-col gap-1.5">
                  <DialogPrimitive.Title className="text-lg font-bold text-foreground">
                    Delete all checks?
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Description className="text-base text-foreground/80">
                    This will remove all saved results from your history. This action cannot be undone.
                  </DialogPrimitive.Description>
                </div>
                <div className="flex gap-3 mt-6">
                  <DialogPrimitive.Close asChild>
                    <Button variant="outline" className="flex-1 min-h-[56px] rounded-2xl border-2 border-border bg-white text-base font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all">
                      Cancel
                    </Button>
                  </DialogPrimitive.Close>
                  <Button onClick={handleClearAll} className="flex-1 min-h-[56px] rounded-2xl border-2 border-red-700 bg-red-50 text-base font-bold text-red-800 hover:bg-red-100 active:scale-[0.98] transition-all">
                    Delete All
                  </Button>
                </div>
                <DialogPrimitive.Close className="absolute right-4 top-4 opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-current disabled:pointer-events-none">
                  <X className="h-4 w-4" />
                  <span className="sr-only">Close</span>
                </DialogPrimitive.Close>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {records.map((record) => (
          <motion.div
            key={record.id}
            variants={createCardVariants(shouldReduceMotion, 0)}
            initial="initial"
            animate="animate"
            className="flex flex-col gap-3 rounded-2xl border-2 border-border bg-white/90 p-4 shadow-sm"
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span className="inline-flex items-center rounded-xl border-2 border-primary bg-primary/10 px-3 py-1 text-base font-medium text-primary">
                {getMediaTypeLabel(record.mediaType, lang)}
              </span>
              <span
                className={cn(
                  'inline-flex items-center rounded-xl border-2 px-3 py-1 text-base font-bold shrink-0',
                  record.verdict === 'REAL' && 'border-green-700 bg-green-50 text-green-900',
                  record.verdict === 'CAUTION' && 'border-amber-700 bg-amber-50 text-amber-900',
                  record.verdict === 'LIKELY_AI' && 'border-red-700 bg-red-50 text-red-900'
                )}
              >
                {getVerdictLabel(record.verdict, lang)}
              </span>
            </div>

            <p className="text-base text-foreground/90 leading-relaxed">
              {record.clues[0]}
            </p>

            <p className="text-sm text-foreground/60">
              {new Date(record.createdAt).toLocaleDateString(
                lang === 'ta' ? 'ta-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN',
                { day: 'numeric', month: 'short', year: 'numeric' }
              )}
            </p>

            <DialogPrimitive.Root open={confirmDeleteId === record.id} onOpenChange={(open) => open || setConfirmDeleteId(null)}>
              <DialogPrimitive.Trigger asChild>
                <Button
                  variant="outline"
                  disabled={deletingId === record.id}
                  onClick={() => setConfirmDeleteId(record.id)}
                  className={cn(
                    'w-full min-h-[56px] rounded-2xl border-2 text-base font-medium active:scale-[0.98] transition-all disabled:opacity-50',
                    confirmDeleteId === record.id
                      ? 'border-red-700 bg-red-50 text-red-800 hover:bg-red-100'
                      : 'border-border bg-white text-foreground hover:bg-muted'
                  )}
                >
                  <Trash className="mr-2 w-5 h-5" aria-hidden="true" />
                  {t('deleteCheck', lang)}
                </Button>
              </DialogPrimitive.Trigger>
              <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
                <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 grid w-full max-w-sm -translate-x-1/2 -translate-y-1/2 gap-4 border-2 border-border bg-white p-6 shadow-xl rounded-2xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0">
                  <div className="flex flex-col gap-1.5">
                    <DialogPrimitive.Title className="text-lg font-bold text-foreground">
                      {t('deleteConfirmTitle', lang)}
                    </DialogPrimitive.Title>
                    <DialogPrimitive.Description className="text-base text-foreground/80">
                      {t('deleteConfirmBody', lang)}
                    </DialogPrimitive.Description>
                  </div>
                  <div className="flex gap-3 mt-6">
                    <DialogPrimitive.Close className="flex-1 min-h-[56px] rounded-2xl border-2 border-border bg-white text-base font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all">
                      {t('close', lang)}
                    </DialogPrimitive.Close>
                    <Button onClick={() => handleDelete(record.id)} className="flex-1 min-h-[56px] rounded-2xl border-2 border-red-700 bg-red-50 text-base font-bold text-red-800 hover:bg-red-100 active:scale-[0.98] transition-all">
                      {t('confirm', lang)}
                    </Button>
                  </div>
                  <DialogPrimitive.Close className="absolute right-4 top-4 opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-current disabled:pointer-events-none">
                    <X className="h-4 w-4" />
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
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { MessageCircle, Share2, ClipboardCheck, ArrowLeft, Phone, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../lib/i18n';
import { Button } from '../components/ui/button';
import { CALM_EASE } from '../lib/animations';

export default function FamilyAlertPage() {
  const navigate = useNavigate();
  const { lang, trustedContact, currentResult, clearResult } = useApp();
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const shouldReduceMotion = useReducedMotion() ?? false;

  const entrance = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.4, ease: CALM_EASE },
      };

  if (!currentResult || !trustedContact) {
    return (
      <section className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 py-8 text-center">
        <h1 className="text-2xl font-medium text-foreground">
          {t('familyAlertTitle', lang)}
        </h1>
        <p className="text-base leading-relaxed text-foreground/70">
          {!trustedContact ? t('trustedFamilyHint', lang) : 'No result to share.'}
        </p>
        <Button
          onClick={() => navigate('/')}
          className="min-h-[64px] w-full rounded-xl bg-primary px-5 text-base font-medium text-primary-foreground hover:bg-primary/90"
        >
          <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" />
          {t('back', lang)}
        </Button>
      </section>
    );
  }

  const cleanPhone = trustedContact.phone.replace(/\D/g, '');
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(currentResult.shareSummary)}`;
  const telUrl = `tel:${cleanPhone}`;

  const openWhatsApp = () => {
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const fallbackShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('appName', lang),
          text: currentResult.shareSummary,
        });
        return;
      } catch {
        // user cancelled or failed
      }
    }
    try {
      await navigator.clipboard.writeText(currentResult.shareSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const goHome = () => {
    clearResult();
    navigate('/');
  };

  const makeCall = () => {
    window.location.href = telUrl;
  };

  return (
    <motion.section
      {...entrance}
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 py-2"
    >
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] font-medium leading-tight text-foreground">
          {t('familyAlertTitle', lang)}
        </h1>
        <p className="text-base leading-relaxed text-foreground/70">
          {t('familyAlertBody', lang)}{' '}
          <span className="font-medium text-primary">{trustedContact.name}</span>
        </p>
      </div>

      {/* WhatsApp message preview */}
      {showPreview && (
        <div className="rounded-2xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="mb-3 flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-foreground/70">
              WhatsApp preview
            </span>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-foreground/60 transition-colors duration-150 hover:bg-secondary hover:text-foreground"
              aria-label={t('close', lang)}
            >
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-6 text-foreground/80">
            {currentResult.shareSummary}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <Button
          onClick={openWhatsApp}
          className="min-h-[72px] w-full rounded-xl bg-primary px-5 text-lg font-medium text-primary-foreground hover:bg-primary/90"
        >
          <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
          {t('openWhatsApp', lang)}
        </Button>

        <Button
          variant="outline"
          onClick={makeCall}
          className="min-h-[72px] w-full rounded-xl border border-border bg-card px-5 text-lg font-medium text-foreground hover:bg-secondary"
        >
          <Phone className="h-[18px] w-[18px]" aria-hidden="true" />
          {`Call ${trustedContact.name}`}
        </Button>

        <Button
          variant="outline"
          onClick={fallbackShare}
          className="min-h-[72px] w-full rounded-xl border border-border bg-card px-5 text-lg font-medium text-foreground hover:bg-secondary"
        >
          {copied ? (
            <>
              <ClipboardCheck className="h-[18px] w-[18px]" aria-hidden="true" />
              {t('copied', lang)}
            </>
          ) : (
            <>
              <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
              {t('shareFallback', lang)}
            </>
          )}
        </Button>

        <Button
          variant="ghost"
          onClick={goHome}
          className="min-h-[64px] w-full rounded-xl px-5 text-base font-medium text-foreground/70 hover:bg-secondary hover:text-foreground"
        >
          <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" />
          {t('checkAnother', lang)}
        </Button>
      </div>
    </motion.section>
  );
}

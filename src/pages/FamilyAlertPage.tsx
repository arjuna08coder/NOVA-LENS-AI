import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { MessageCircle, Share2, ClipboardCheck, ArrowLeft, Phone, Download } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../lib/i18n';
import { Button } from '../components/ui/button';
import { createCardVariants } from '../lib/animations';

export default function FamilyAlertPage() {
  const navigate = useNavigate();
  const { lang, trustedContact, currentMediaType, currentFile, currentResult, clearResult } = useApp();
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const shouldReduceMotion = useReducedMotion() ?? false;

  const isShareableMedia =
    Boolean(currentFile) && (currentMediaType === 'photo' || currentMediaType === 'video');

  useEffect(() => {
    if (!isShareableMedia || !currentFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(currentFile);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [currentFile, isShareableMedia]);

  if (!currentResult || !trustedContact) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-6 py-8 px-4">
        <h1 className="text-center text-2xl font-bold text-foreground">
          {t('familyAlertTitle', lang)}
        </h1>
        <p className="text-center text-lg text-foreground/80 max-w-xs">
          {!trustedContact ? t('trustedFamilyHint', lang) : 'No result to share.'}
        </p>
        <Button
          onClick={() => navigate('/')}
          className="w-full min-h-[72px] rounded-2xl border-2 border-primary bg-primary text-lg font-medium text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all"
        >
          <ArrowLeft className="mr-2 h-6 w-6" aria-hidden="true" />
          {t('back', lang)}
        </Button>
      </section>
    );
  }

  const cleanPhone = trustedContact.phone.replace(/\D/g, '');
  const shareText = `${currentResult.shareSummary}\n\n(Sent via Nova AI Lens to ${trustedContact.name})`;
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(currentResult.shareSummary)}`;
  const telUrl = `tel:${cleanPhone}`;

  const downloadMedia = () => {
    if (!currentFile || !previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = currentFile.name || (currentMediaType === 'video' ? 'nova-video.mp4' : 'nova-photo.jpg');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const canShareFile = () => {
    if (!isShareableMedia || !currentFile) return false;
    try {
      return typeof navigator.canShare === 'function' && navigator.canShare({ files: [currentFile] });
    } catch {
      return false;
    }
  };

  const openWhatsApp = async () => {
    setMediaNotice(null);
    // On phones/supported browsers, native share sheet attaches the actual photo or video file
    // so the user can pick WhatsApp and send both the media and the verdict together.
    if (isShareableMedia && currentFile && canShareFile() && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t('appName', lang),
          text: shareText,
          files: [currentFile],
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        // Fall through to direct wa.me chat link.
      }
    }

    // Desktop / browsers that cannot attach files via wa.me: copy text + download media + open saved contact chat.
    if (isShareableMedia && currentFile) {
      downloadMedia();
      setMediaNotice(
        `Opened WhatsApp chat for ${trustedContact.name}. Your ${currentMediaType} was saved — please attach it in WhatsApp (web browsers cannot auto-attach files to a phone chat link).`
      );
    }
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const fallbackShare = async () => {
    if (navigator.share) {
      try {
        if (isShareableMedia && currentFile && canShareFile()) {
          await navigator.share({
            title: t('appName', lang),
            text: shareText,
            files: [currentFile],
          });
          return;
        }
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
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="flex flex-1 flex-col gap-6 py-6 px-2"
    >
      <div className="flex flex-col gap-3 text-center">
        <h1 className="text-2xl font-bold text-foreground">
          {t('familyAlertTitle', lang)}
        </h1>
        <p className="text-lg font-medium text-foreground/80">
          {t('familyAlertBody', lang)}{' '}
          <span className="font-bold text-primary">{trustedContact.name}</span>
        </p>
      </div>

      {/* Photo / video attachment preview */}
      {isShareableMedia && previewUrl && (
        <div className="overflow-hidden rounded-2xl border-2 border-border bg-white/90 shadow-sm">
          {currentMediaType === 'video' ? (
            <video
              src={previewUrl}
              controls
              playsInline
              className="max-h-60 w-full bg-black object-contain"
            />
          ) : (
            <img
              src={previewUrl}
              alt="Checked media preview"
              className="max-h-60 w-full object-contain bg-muted/30"
            />
          )}
          <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-2 text-sm text-foreground/75">
            <span className="truncate font-medium">{currentFile?.name || currentMediaType}</span>
            <button
              type="button"
              onClick={downloadMedia}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Save
            </button>
          </div>
        </div>
      )}

      {/* WhatsApp message preview */}
      {showPreview && (
        <motion.div
          variants={createCardVariants(shouldReduceMotion, 0)}
          initial="initial"
          animate="animate"
          className="rounded-2xl border-2 border-border bg-white/90 p-4 shadow-sm"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-foreground/70 uppercase tracking-wide">
              WhatsApp Preview
            </span>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className="p-1 rounded-lg text-foreground/50 hover:bg-muted transition-colors"
              aria-label="Hide preview"
            >
              ×
            </button>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed font-mono whitespace-pre-wrap">
            {currentResult.shareSummary}
          </p>
        </motion.div>
      )}

      {mediaNotice && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          {mediaNotice}
        </p>
      )}

      <div className="flex flex-col gap-4 mt-2">
        <Button
          onClick={openWhatsApp}
          className="w-full min-h-[72px] rounded-2xl border-2 border-primary bg-primary text-lg font-medium text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all"
        >
          <MessageCircle className="mr-3 h-6 w-6" aria-hidden="true" />
          {isShareableMedia
            ? `Send ${currentMediaType} on WhatsApp`
            : t('openWhatsApp', lang)}
        </Button>

        <Button
          onClick={makeCall}
          variant="outline"
          className="w-full min-h-[72px] rounded-2xl border-2 border-green-700 bg-transparent text-lg font-medium text-green-800 hover:bg-green-50 active:scale-[0.98] transition-all"
        >
          <Phone className="mr-3 h-6 w-6" aria-hidden="true" />
          Call {trustedContact.name}
        </Button>

        <Button
          onClick={fallbackShare}
          variant="outline"
          className="w-full min-h-[72px] rounded-2xl border-2 border-border bg-white text-lg font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all"
        >
          {copied ? (
            <>
              <ClipboardCheck className="mr-3 h-6 w-6" aria-hidden="true" />
              {t('copied', lang)}
            </>
          ) : (
            <>
              <Share2 className="mr-3 h-6 w-6" aria-hidden="true" />
              {t('shareFallback', lang)}
            </>
          )}
        </Button>

        <Button
          onClick={goHome}
          variant="ghost"
          className="w-full min-h-[72px] rounded-2xl text-lg font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all"
        >
          <ArrowLeft className="mr-2 h-6 w-6" aria-hidden="true" />
          {t('checkAnother', lang)}
        </Button>
      </div>
    </motion.section>
  );
}

import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { t } from '../lib/i18n';
import type { Verdict } from '../lib/api';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';

export default function DemoPresetsDrawer() {
  const navigate = useNavigate();
  const {
    showDemoPresets,
    setShowDemoPresets,
    isOfflineDemo,
    setIsOfflineDemo,
    startAnalysis,
    lang,
  } = useApp();

  const runPreset = (verdict: Verdict) => {
    startAnalysis({ mediaType: 'photo', demoPreset: verdict });
    setShowDemoPresets(false);
    navigate('/analyze');
  };

  if (!showDemoPresets) {
    return null;
  }

  return (
    <Dialog open={showDemoPresets} onOpenChange={setShowDemoPresets}>
      <DialogContent className="w-[92vw] max-w-md rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
        <DialogHeader className="pr-8">
          <DialogTitle>{t('demoPresets', lang)}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <Button
            onClick={() => runPreset('REAL')}
            className="min-h-[64px] w-full rounded-xl bg-primary px-5 text-base font-medium text-primary-foreground hover:bg-primary/90"
          >
            {t('presetReal', lang)}
          </Button>
          <Button
            variant="outline"
            onClick={() => runPreset('CAUTION')}
            className="min-h-[64px] w-full rounded-xl border border-border bg-card px-5 text-base font-medium text-foreground hover:bg-secondary"
          >
            {t('presetCaution', lang)}
          </Button>
          <Button
            variant="outline"
            onClick={() => runPreset('LIKELY_AI')}
            className="min-h-[64px] w-full rounded-xl border border-border bg-card px-5 text-base font-medium text-foreground hover:bg-secondary"
          >
            {t('presetLikelyAI', lang)}
          </Button>
        </div>

        <div className="mt-2 border-t border-border pt-4">
          <Button
            variant="outline"
            onClick={() => setIsOfflineDemo(!isOfflineDemo)}
            aria-pressed={isOfflineDemo}
            className={cn(
              'min-h-[56px] w-full rounded-xl border px-5 text-base font-medium',
              isOfflineDemo
                ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
                : 'border-border bg-card text-foreground hover:bg-secondary'
            )}
          >
            {isOfflineDemo ? 'Offline: on' : 'Offline: off'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

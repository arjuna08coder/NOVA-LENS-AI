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
      <DialogContent className="sm:max-w-md max-w-[92vw] rounded-2xl border-2 border-border bg-white p-6 shadow-xl">
        <DialogHeader className="flex items-center justify-between mb-4">
          <DialogTitle className="text-xl font-bold text-foreground">
            {t('demoPresets', lang)}
          </DialogTitle>
          <button
            type="button"
            onClick={() => setShowDemoPresets(false)}
            className="p-2 rounded-xl text-foreground/70 hover:bg-muted active:scale-[0.95] transition-all"
            aria-label={t('close', lang)}
          >
            ×
          </button>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <Button
            onClick={() => runPreset('REAL')}
            className="w-full min-h-[72px] rounded-2xl border-2 border-primary bg-primary text-lg font-medium text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all"
          >
            {t('presetReal', lang)}
          </Button>
          <Button
            onClick={() => runPreset('CAUTION')}
            className="w-full min-h-[72px] rounded-2xl border-2 border-border bg-white text-lg font-medium text-primary hover:bg-muted active:scale-[0.98] transition-all"
          >
            {t('presetCaution', lang)}
          </Button>
          <Button
            onClick={() => runPreset('LIKELY_AI')}
            className="w-full min-h-[72px] rounded-2xl border-2 border-border bg-white text-lg font-medium text-primary hover:bg-muted active:scale-[0.98] transition-all"
          >
            {t('presetLikelyAI', lang)}
          </Button>
        </div>

        <div className="mt-4 pt-4 border-t border-border">
          <Button
            onClick={() => setIsOfflineDemo(!isOfflineDemo)}
            className={cn(
              'w-full min-h-[72px] rounded-2xl border-2 text-lg font-medium active:scale-[0.98] transition-all',
              isOfflineDemo
                ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
                : 'border-border bg-white text-foreground hover:bg-muted'
            )}
          >
            {isOfflineDemo ? 'Offline: ON' : 'Offline: OFF'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
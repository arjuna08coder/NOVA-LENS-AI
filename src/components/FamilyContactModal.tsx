import { useState, useEffect } from 'react';
import { Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../lib/i18n';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Button } from '../components/ui/button';

export default function FamilyContactModal() {
  const {
    lang,
    familyModalOpen,
    setFamilyModalOpen,
    trustedContact,
    saveTrustedContact,
    removeTrustedContact,
  } = useApp();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    if (familyModalOpen) {
      setName(trustedContact?.name ?? '');
      setPhone(trustedContact?.phone ?? '');
      setShowSaved(false);
    }
  }, [familyModalOpen, trustedContact]);

  const handleSave = () => {
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    if (!trimmedName || !trimmedPhone) return;
    saveTrustedContact({ name: trimmedName, phone: trimmedPhone });
    setShowSaved(true);
    setTimeout(() => setFamilyModalOpen(false), 800);
  };

  const handleRemove = () => {
    removeTrustedContact();
    setName('');
    setPhone('');
    setFamilyModalOpen(false);
  };

  return (
    <Dialog open={familyModalOpen} onOpenChange={setFamilyModalOpen}>
      <DialogContent className="sm:max-w-md max-w-[92vw] rounded-3xl border-2 border-border bg-white p-6 shadow-[0_24px_60px_-24px_rgba(14,116,196,0.45)]">
        <DialogHeader className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="chip-gradient w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0" aria-hidden="true">
              <Users className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="wordmark-gradient text-2xl font-extrabold">
                {t('trustedFamily', lang)}
              </DialogTitle>
              <DialogDescription className="text-base text-foreground/70">
                {t('trustedFamilyHint', lang)}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-5 py-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="family-name" className="text-lg font-medium text-foreground">
              {t('contactName', lang)}
            </Label>
            <Input
              id="family-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Rajesh"
              className="min-h-[72px] rounded-2xl border-2 border-border bg-white px-4 text-lg text-foreground placeholder:text-foreground/40 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-0"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="family-phone" className="text-lg font-medium text-foreground">
              {t('contactPhone', lang)}
            </Label>
            <Input
              id="family-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="min-h-[72px] rounded-2xl border-2 border-border bg-white px-4 text-lg text-foreground placeholder:text-foreground/40 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-0"
            />
          </div>

          {showSaved && (
            <p className="text-center text-lg font-medium text-green-700">
              {t('saved', lang)}
            </p>
          )}
        </div>

        <DialogFooter className="flex-col gap-3 sm:flex-col">
          <Button
            onClick={handleSave}
            disabled={!name.trim() || !phone.trim()}
            className="w-full min-h-[72px] rounded-2xl border-2 border-primary bg-primary text-lg font-medium text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100"
          >
            {t('saveContact', lang)}
          </Button>

          {trustedContact && (
            <Button
              variant="outline"
              onClick={handleRemove}
              className="w-full min-h-[72px] rounded-2xl border-2 border-border bg-white text-lg font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all"
            >
              {t('delete', lang)}
            </Button>
          )}

          <Button
            variant="ghost"
            onClick={() => setFamilyModalOpen(false)}
            className="w-full min-h-[72px] rounded-2xl text-lg font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all"
          >
            {t('close', lang)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
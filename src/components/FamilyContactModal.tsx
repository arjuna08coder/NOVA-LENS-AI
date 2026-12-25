import { useState, useEffect } from 'react';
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
      <DialogContent className="w-[92vw] max-w-md rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
        <DialogHeader className="pr-8">
          <DialogTitle>{t('trustedFamily', lang)}</DialogTitle>
          <DialogDescription>{t('trustedFamilyHint', lang)}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="family-name" className="text-base font-medium text-foreground">
              {t('contactName', lang)}
            </Label>
            <Input
              id="family-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Rajesh"
              className="min-h-[56px] rounded-xl border border-border bg-background px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="family-phone" className="text-base font-medium text-foreground">
              {t('contactPhone', lang)}
            </Label>
            <Input
              id="family-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="min-h-[56px] rounded-xl border border-border bg-background px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
            />
          </div>

          {showSaved && (
            <p role="status" className="text-sm font-medium text-success">
              {t('saved', lang)}
            </p>
          )}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            onClick={handleSave}
            disabled={!name.trim() || !phone.trim()}
            className="min-h-[56px] w-full rounded-xl bg-primary px-5 text-base font-medium text-primary-foreground hover:bg-primary/90"
          >
            {t('saveContact', lang)}
          </Button>

          {trustedContact && (
            <Button
              variant="outline"
              onClick={handleRemove}
              className="min-h-[56px] w-full rounded-xl border border-border bg-card px-5 text-base font-medium text-foreground hover:bg-secondary"
            >
              {t('delete', lang)}
            </Button>
          )}

          <Button
            variant="ghost"
            onClick={() => setFamilyModalOpen(false)}
            className="min-h-[48px] w-full rounded-xl px-5 text-base font-medium text-foreground/70 hover:bg-secondary hover:text-foreground"
          >
            {t('close', lang)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

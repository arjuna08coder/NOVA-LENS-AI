import { useState } from 'react'
import { MessageCircle, PhoneCall, MessageSquare } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { cleanPhone, loadContact, saveContact } from '../lib/contact'

export default function FamilyAlertPage() {
  const { t, lastResult } = useApp()
  const initial = loadContact()
  const [name, setName] = useState(initial?.name || '')
  const [phone, setPhone] = useState(initial?.phone || '')
  const [savedMsg, setSavedMsg] = useState(false)

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    saveContact({ name: name.trim(), phone: phone.trim() })
    setSavedMsg(true)
    setTimeout(() => setSavedMsg(false), 3000)
  }

  const digits = cleanPhone(phone)
  const msg = lastResult?.shareSummary || `${t.appName}: Please help me check a suspicious message.`
  const encoded = encodeURIComponent(msg)

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-3">
        <h1 className="text-2xl font-bold">{t.family.title}</h1>
        <p className="text-slate-700">{t.family.desc}</p>

        <form onSubmit={handleSave} className="flex flex-col gap-3 mt-1">
          <label className="font-semibold">
            {t.family.name}
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full mt-1 rounded-xl border border-slate-300 p-3"
            />
          </label>
          <label className="font-semibold">
            {t.family.phone}
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="919876543210"
              className="w-full mt-1 rounded-xl border border-slate-300 p-3"
            />
          </label>
          <button type="submit" className="tap-target rounded-xl bg-brand text-white font-bold">
            {t.family.save}
          </button>
        </form>
        {savedMsg && <p className="text-safe font-semibold">{t.family.saved}</p>}
      </div>

      {digits ? (
        <div className="flex flex-col gap-3">
          <a
            href={`https://wa.me/${digits}?text=${encoded}`}
            target="_blank"
            rel="noopener noreferrer"
            className="tap-target rounded-xl bg-safe text-white font-bold px-5 flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-6 h-6" aria-hidden="true" />
            <span>{t.family.sendWhatsApp}</span>
          </a>
          <a
            href={`sms:${digits}?body=${encoded}`}
            className="tap-target rounded-xl bg-brand text-white font-bold px-5 flex items-center justify-center gap-2"
          >
            <MessageSquare className="w-6 h-6" aria-hidden="true" />
            <span>{t.family.sendSms}</span>
          </a>
          <a
            href={`tel:${digits}`}
            className="tap-target rounded-xl border-2 border-slate-800 text-ink font-bold px-5 flex items-center justify-center gap-2 bg-white"
          >
            <PhoneCall className="w-6 h-6" aria-hidden="true" />
            <span>{t.family.call}</span>
          </a>
        </div>
      ) : (
        <p className="text-slate-600 font-medium">{t.family.noContact}</p>
      )}
    </div>
  )
}

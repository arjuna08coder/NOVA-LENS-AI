import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useApp } from '../context/AppContext'

export default function LoginPage() {
  const { t, demoUser, setDemoUser } = useApp()
  const [name, setName] = useState(demoUser || '')

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (name.trim()) setDemoUser(name.trim())
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t.login.title}</h1>
      <div className="bg-amber-50 border border-amber-400 rounded-xl p-3 flex items-start gap-2 text-amber-950 font-medium">
        <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
        <span>{t.login.warning}</span>
      </div>

      {demoUser ? (
        <div className="flex flex-col gap-3">
          <p className="font-semibold">
            {t.login.signedInAs} <span className="text-brand">{demoUser}</span>
          </p>
          <button
            type="button"
            onClick={() => setDemoUser(null)}
            className="tap-target rounded-xl border-2 border-slate-400 font-bold"
          >
            {t.login.signOut}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <label className="font-semibold">
            {t.login.nameLabel}
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full mt-1 rounded-xl border border-slate-300 p-3"
            />
          </label>
          <button type="submit" className="tap-target rounded-xl bg-brand text-white font-bold">
            {t.login.signIn}
          </button>
        </form>
      )}
    </div>
  )
}

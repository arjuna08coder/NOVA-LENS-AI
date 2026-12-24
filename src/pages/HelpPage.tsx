import { PhoneCall, ExternalLink } from 'lucide-react'
import { useApp } from '../context/AppContext'

export default function HelpPage() {
  const { t } = useApp()
  return (
    <div className="flex flex-col gap-4">
      <section className="bg-red-50 border-2 border-danger rounded-2xl p-5 flex flex-col gap-3">
        <h1 className="text-2xl font-bold text-danger">{t.help.title}</h1>
        <ol className="list-decimal pl-6 space-y-2 text-ink font-medium">
          <li>{t.help.step1}</li>
          <li>{t.help.step2}</li>
          <li>{t.help.step3}</li>
          <li>{t.help.step4}</li>
        </ol>
      </section>

      <a
        href="tel:1930"
        className="tap-target rounded-xl bg-danger text-white font-bold px-5 py-4 flex items-center justify-center gap-3 text-xl"
      >
        <PhoneCall className="w-7 h-7" aria-hidden="true" />
        <span>{t.help.call1930}</span>
      </a>

      <a
        href="https://cybercrime.gov.in/"
        target="_blank"
        rel="noopener noreferrer"
        className="tap-target rounded-xl bg-brand text-white font-bold px-5 py-4 flex items-center justify-center gap-3"
      >
        <ExternalLink className="w-6 h-6" aria-hidden="true" />
        <span>{t.help.openPortal}</span>
      </a>
    </div>
  )
}

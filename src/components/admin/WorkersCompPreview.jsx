import { Fragment, useState } from 'react'
import { format, parseISO } from 'date-fns'
import Button from '../ui/Button'
import { wcReport, wcSummary, wcFilingLabel, wcValue, WC_FIELDS } from '../../utils/workersComp'

// On-screen review of every workers' comp quote request before downloading
// the Excel file for the insurance agent, in English or Spanish (the toggle
// also sets the Excel file's language). Tax IDs are masked here; the Excel
// file has them in full.

const fmtDate = (v) => { if (!v) return '—'; try { return format(parseISO(v), 'MM/dd/yyyy') } catch { return v } }
const mask = (v) => {
  const s = String(v ?? '').replace(/\D/g, '')
  return s ? `•••••${s.slice(-4)}` : '—'
}

function Th({ children }) {
  return <th className="text-left px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">{children}</th>
}
function Td({ children, className = '' }) {
  return <td className={`px-3 py-2 align-top text-sm text-gray-800 ${className}`}>{children}</td>
}

export function WorkersCompSummary({ data, lang, maskSecret = true }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {wcSummary(data ?? {}, lang, { maskSecret }).map((s) => (
        <div key={s.id}>
          <p className="text-xs font-bold text-teal-700 uppercase tracking-wide mb-1">{s.label}</p>
          <dl className="text-sm space-y-1">
            {s.rows.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-gray-500">{label}</dt>
                <dd className="font-medium text-gray-900 whitespace-pre-wrap break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  )
}

export default function WorkersCompPreview({ data, onDownload, downloading, lang, onLangChange }) {
  const [tab, setTab]   = useState('forms')
  const [open, setOpen] = useState(null)
  const R       = wcReport(lang)
  const forms   = data?.forms ?? []
  const missing = data?.missing ?? []
  const companies = forms.filter((f) => f.form_data?.filing_type === 'company').length

  return (
    <div className="flex flex-col gap-4">
      {/* Summary + language + download */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <span className="px-3 py-1 rounded-full bg-green-100 text-green-700">{forms.length} {R.submitted}</span>
          <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-700">{forms.length - companies} {wcFilingLabel({ filing_type: 'individual' }, lang)}</span>
          <span className="px-3 py-1 rounded-full bg-teal-100 text-teal-700">{companies} {wcFilingLabel({ filing_type: 'company' }, lang)}</span>
          {missing.length > 0 && <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-700">{missing.length} {R.notSubmitted}</span>}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-gray-200 overflow-hidden text-sm font-semibold">
            {[['en', 'English'], ['es', 'Español']].map(([k, label]) => (
              <button key={k} onClick={() => onLangChange(k)}
                className={`px-3 py-2 ${lang === k ? 'bg-brand-500 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                {label}
              </button>
            ))}
          </div>
          <Button onClick={onDownload} loading={downloading} disabled={!forms.length}>
            {R.download}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {[['forms', `${R.tabSubmitted} (${forms.length})`], ['missing', `${R.tabMissing} (${missing.length})`]].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-3 py-2 text-sm font-semibold border-b-2 -mb-px ${tab === k ? 'border-brand-500 text-brand-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'forms' ? (
        forms.length === 0 ? (
          <p className="text-center text-gray-400 py-10">{R.noneSubmitted}</p>
        ) : (
          <div className="overflow-x-auto border border-gray-100 rounded-xl">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <Th>{R.name}</Th><Th>{R.filing}</Th><Th>{R.taxId}</Th><Th>{R.contact}</Th>
                  <Th>{R.work}</Th><Th>{R.start}</Th><Th>{R.signed}</Th><Th />
                </tr>
              </thead>
              <tbody>
                {forms.map((f) => {
                  const d = f.form_data ?? {}
                  const company = d.filing_type === 'company'
                  const isOpen = open === f.user_id
                  return (
                    <Fragment key={f.user_id}>
                      <tr className={`border-b border-gray-100 ${f.is_active ? '' : 'opacity-60'}`}>
                        <Td className="font-semibold whitespace-nowrap">
                          {d.full_name || f.name}
                          {company && d.company_name && <span className="block text-xs font-normal text-gray-500">{d.company_name}</span>}
                        </Td>
                        <Td>
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${company ? 'bg-teal-100 text-teal-700' : 'bg-gray-100 text-gray-600'}`}>
                            {wcFilingLabel(d, lang)}
                          </span>
                        </Td>
                        <Td className="whitespace-nowrap font-mono text-xs">
                          {company && <span className="block">EIN {mask(d.company_ein)}</span>}
                          {d.personal_tax_id && <span className="block text-gray-500">{mask(d.personal_tax_id)}</span>}
                        </Td>
                        <Td className="text-xs whitespace-nowrap">{d.phone || f.phone || '—'}<span className="block text-gray-500">{d.email || f.email}</span></Td>
                        <Td className="min-w-[220px] text-xs">{wcValue(WC_FIELDS.find((x) => x.key === 'work_types'), d, lang)}{d.work_other ? ` — ${d.work_other}` : ''}</Td>
                        <Td className="text-xs whitespace-nowrap">{fmtDate(d.start_date)}</Td>
                        <Td className="text-xs whitespace-nowrap">{fmtDate(f.signed_at)}</Td>
                        <Td>
                          <button onClick={() => setOpen(isOpen ? null : f.user_id)} className="text-xs font-semibold text-brand-600 hover:underline whitespace-nowrap">
                            {isOpen ? R.hide : R.details}
                          </button>
                        </Td>
                      </tr>
                      {isOpen && (
                        <tr className="border-b border-gray-100 bg-gray-50/60">
                          <td colSpan={8} className="px-4 py-4"><WorkersCompSummary data={d} lang={lang} /></td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )
      ) : (
        missing.length === 0 ? (
          <p className="text-center text-gray-400 py-10">{R.allDone}</p>
        ) : (
          <div className="overflow-x-auto border border-gray-100 rounded-xl">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200"><tr><Th>{R.name}</Th><Th>{R.phone}</Th><Th>{R.email}</Th><Th>{R.payType}</Th></tr></thead>
              <tbody>
                {missing.map((m) => (
                  <tr key={m.user_id} className="border-b border-gray-100">
                    <Td className="font-semibold">{m.name}</Td><Td>{m.phone ?? '—'}</Td><Td>{m.email ?? '—'}</Td><Td>{(m.pay_type ?? '').toUpperCase()}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      <p className="text-xs text-gray-400">{R.footer}</p>
    </div>
  )
}

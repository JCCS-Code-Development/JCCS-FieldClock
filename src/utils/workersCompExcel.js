// Builds the insurance-agent spreadsheet from the workers' comp quote requests:
// one row per submission, one column per question on the form (blank where a
// question doesn't apply — e.g. the W-2/1099 questions for individuals).
// exceljs is imported lazily so it's only downloaded when an admin exports.
import { format, parseISO } from 'date-fns'
import { WC_FIELDS, wcReport, wcLabel, wcValue, wcFilingLabel, wcVisibleFields } from './workersComp'

const fmtDate = (v) => {
  if (!v) return ''
  try { return format(parseISO(v), 'MM/dd/yyyy') } catch { return v }
}

export async function downloadWorkersCompExcel({ forms, missing }, lang = 'en') {
  const R = wcReport(lang)
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  wb.creator = 'JCCS FieldClock'
  wb.created = new Date()

  // One column per question. `owner_coverage` is asked in two places (company
  // vs. individual wording) but is a single answer, so keep one column for it.
  const seen = new Set()
  const fields = WC_FIELDS.filter((f) => !seen.has(f.key) && seen.add(f.key))
  const wide = (f) => (f.type === 'textarea' ? 40 : f.type === 'yesno' ? 10 : 18)

  // ── Sheet 1: one row per signed form ─────────────────────────────────────
  const ws = wb.addWorksheet(R.sheet, { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] })
  const cols = [
    [wcLabel(fields[0], {}, lang), 26],
    [R.filing, 18],
    // Tax ID gets its individual wording ("SSN / ITIN"), not "(if different)".
    ...fields.slice(1).map((f) => [wcLabel(f, { filing_type: f.ind ? 'individual' : '' }, lang).replace(/\*$/, ''), wide(f)]),
    [R.signed, 13],
  ]
  ws.columns = cols.map(([header, width]) => ({ header, width }))
  const head = ws.getRow(1)
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF16344D' } }
  head.alignment = { vertical: 'middle', wrapText: true }
  head.height = 45

  for (const [i, f] of forms.entries()) {
    const d = f.form_data ?? {}
    const applies = new Set(wcVisibleFields(d).map((x) => x.key))
    const val = (fld) => (applies.has(fld.key) ? wcValue(fld, d, lang) : '')
    const row = ws.addRow([
      d.full_name || f.name,
      wcFilingLabel(d, lang),
      ...fields.slice(1).map(val),
      fmtDate(f.signed_at),
    ])
    row.alignment = { vertical: 'top', wrapText: true }
    // Keep leading zeros in tax IDs.
    fields.forEach((fld, k) => { if (fld.secret) ws.getCell(row.number, k + 2).numFmt = '@' })
    if (i % 2 === 1) row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } }
  }
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } }

  // ── Sheet 2: who still hasn't filled it out ──────────────────────────────
  if (missing?.length) {
    const ms = wb.addWorksheet(R.missingSheet)
    ms.columns = [{ header: R.name, width: 28 }, { header: R.phone, width: 16 }, { header: R.email, width: 30 }, { header: R.payType, width: 12 }]
    ms.getRow(1).font = { bold: true }
    missing.forEach((m) => ms.addRow([m.name, m.phone ?? '', m.email ?? '', (m.pay_type ?? '').toUpperCase()]))
  }

  const buf  = await wb.xlsx.writeBuffer()
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href = url
  a.download = `${R.fileName} - ${format(new Date(), 'yyyy-MM-dd')}.xlsx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

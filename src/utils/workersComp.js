// Workers' Compensation quote request ("Solicitud de Cotización") — one field
// schema shared by the employee form (My Docs), the admin review table, the
// signed-document viewer and the insurance-agent Excel export.
//
// The applicant first says whether they file as an individual or as a company
// with workers under them; `only` hides fields that don't apply to the other
// choice. Labels are [en, es]; `ind` overrides the label for individuals.

export const WC_FILING = {
  individual: ['Individual', 'Individual'],
  company:    ['Company with workers', 'Compañía con trabajadores'],
}

const YES_NO = [['yes', 'Yes', 'Sí'], ['no', 'No', 'No']]

export const WC_SECTIONS = [
  { id: 'applicant', label: ['Applicant information', 'Datos del solicitante'] },
  { id: 'activity',  label: ['Business activity', 'Actividad comercial'] },
  { id: 'staff',     label: ['Staff and annual exposure', 'Personal y exposición anual'], only: 'company' },
  { id: 'w2',        label: ['W-2 employee detail', 'Detalle de empleados W-2'], only: 'company',
    note: ['Full name, DOB, Tax ID*, annual payroll and duties of each employee.', 'Nombre completo, DOB, Tax ID*, payroll anual y funciones de cada empleado.'] },
  { id: 'c1099',     label: ['1099 contractor detail', 'Detalle de contratistas 1099'], only: 'company',
    note: ['Full name, DOB, Tax ID*, annual payments and type of work of each one.', 'Nombre completo, DOB, Tax ID*, pagos anuales y tipo de trabajo de cada uno.'] },
  { id: 'history',   label: ['Policy history', 'Historial de pólizas'] },
  { id: 'coverage',  label: ['Coverage requested', 'Cobertura solicitada'] },
  { id: 'extra',     label: ['Additional information', 'Información adicional'] },
]

const anyYes = (d, keys) => keys.some((k) => d[k] === 'yes')

// Work allowed under a South Carolina limited General Contractor – Building
// license (limited building contractor exam, Groups 1–3, up to three stories;
// SC Code §40-11-230(B), §40-11-410): the Building subclassifications, plus
// the ancillary work a Building licensee may self-perform (≤ 20% of the job).
// Mechanical work (electrical, plumbing, HVAC) needs a separate license.
export const WC_WORK_TYPES = [
  ['drywall',         'Drywall, metal studs & partitions',          'Drywall, perfiles metálicos y divisiones'],
  ['ceilings',        'Ceilings (acoustical / drywall)',            'Cielos rasos (acústicos / drywall)'],
  ['painting',        'Painting & wall coverings',                  'Pintura y recubrimientos de pared'],
  ['flooring',        'Flooring (tile, wood, vinyl — no carpet)',   'Pisos (cerámica, madera, vinil — sin alfombra)'],
  ['doors_windows',   'Doors, frames, hardware & windows',          'Puertas, marcos, herrajes y ventanas'],
  ['trim_cabinets',   'Trim, millwork, cabinets & countertops',     'Molduras, carpintería fina, gabinetes y mesones'],
  ['fixtures',        'Fixtures & accessories (non-mechanical)',    'Accesorios y fijaciones (no mecánicos)'],
  ['insulation',      'Insulation & waterproofing',                 'Aislamiento e impermeabilización'],
  ['demolition',      'Selective / interior demolition',            'Demolición selectiva / interior'],
  ['wood_framing',    'Wood framing (wood frame structures)',       'Estructuras de madera (framing)'],
  ['masonry',         'Masonry (brick, block, foundations)',        'Mampostería (ladrillo, bloque, cimientos)'],
  ['concrete',        'Concrete (slabs, sidewalks, curbs)',         'Concreto (losas, andenes, bordillos)'],
  ['roofing',         'Roofing & roof decking',                     'Techos y cubiertas'],
  ['structural_steel','Structural steel framing, welding & rigging','Estructura metálica, soldadura y montaje'],
  ['misc_metals',     'Miscellaneous metals (railings, stairs, fences)', 'Metales misceláneos (barandas, escaleras, cercas)'],
  ['metal_buildings', 'Pre-engineered metal buildings',             'Edificios metálicos prefabricados'],
  ['glass_glazing',   'Glass & glazing',                            'Vidrio y cristalería'],
  ['grading',         'Grading & site preparation',                 'Nivelación y preparación del terreno'],
  ['other',           'Other',                                      'Otro'],
]

// type: text | textarea | date | number | money | email | tel | yesno | choice | checks
export const WC_FIELDS = [
  // ── Applicant ──
  { key: 'full_name', section: 'applicant', type: 'text', required: true, label: ['Full name', 'Nombre completo'] },
  { key: 'company_name', section: 'applicant', type: 'text', required: true, only: 'company', label: ['Legal company name / DBA', 'Nombre legal de la compañía / DBA'] },
  { key: 'address', section: 'applicant', type: 'text', required: true, wide: true, label: ['Current address (street, city, state, ZIP)', 'Dirección actual (calle, ciudad, estado, ZIP)'] },
  { key: 'phone', section: 'applicant', type: 'tel', required: true, label: ['Phone', 'Teléfono'] },
  { key: 'email', section: 'applicant', type: 'email', label: ['Email', 'Correo electrónico'] },
  { key: 'company_ein', section: 'applicant', type: 'text', required: true, only: 'company', secret: true, label: ['Company Tax ID (EIN)', 'Tax ID de la compañía (EIN)'] },
  { key: 'personal_tax_id', section: 'applicant', type: 'text', secret: true,
    required: (d) => d.filing_type === 'individual',
    label: ['Personal Tax ID (if different)*', 'Tax ID personal (si es diferente)*'],
    ind:   ['Personal Tax ID (SSN / ITIN)*', 'Tax ID personal (SSN / ITIN)*'] },
  { key: 'partners_count', section: 'applicant', type: 'number', only: 'company', label: ['Number of partners', 'Número de socios'] },
  { key: 'partners', section: 'applicant', type: 'textarea', only: 'company', wide: true, label: ['Partners’ full names and dates of birth', 'Nombres completos de socios y fechas de nacimiento'] },

  // ── Business activity ──
  { key: 'work_types', section: 'activity', type: 'checks', required: true, wide: true, columns: true,
    label: ['Work you do (check all that apply)', 'Trabajo que realiza (marque todo lo que corresponda)'],
    options: WC_WORK_TYPES },
  { key: 'work_other', section: 'activity', type: 'text', wide: true, required: (d) => (d.work_types ?? []).includes('other'),
    show: (d) => (d.work_types ?? []).includes('other'), label: ['Other work — describe', 'Otro trabajo — describa'] },
  { key: 'years_experience', section: 'activity', type: 'wheel', max: 50, label: ['Years of experience', 'Años de experiencia'] },
  { key: 'work_states', section: 'activity', type: 'fixed', fixed: 'South Carolina', label: ['State where you work', 'Estado donde trabaja'] },
  { key: 'property_types', section: 'activity', type: 'checks', wide: true, label: ['Property types (check all that apply)', 'Tipo de propiedades (marque todas las que correspondan)'],
    options: [['residential_new', 'New residential', 'Residencial nueva'], ['residential_used', 'Existing residential', 'Residencial usada'],
              ['commercial_new', 'New commercial', 'Comercial nueva'], ['commercial_used', 'Existing commercial', 'Comercial usada'], ['other', 'Other', 'Otra']] },
  { key: 'property_other', section: 'activity', type: 'text', show: (d) => (d.property_types ?? []).includes('other'), label: ['Which other?', '¿Cuál?'] },
  // Filled in from payroll records (hours, gas, bonuses, flat-rate and
  // contractor-invoice checks) — read-only, and the server overwrites it on sign.
  { key: 'gross_sales', section: 'activity', type: 'fixed', money: true,
    label: ['Gross annual income received in 2026 ($)', 'Ingreso bruto anual recibido en 2026 ($)'] },

  // ── Staff (company) ──
  { key: 'w2_count', section: 'staff', type: 'number', only: 'company', label: ['Number of W-2 employees', 'Número de empleados W-2'] },
  { key: 'w2_payroll', section: 'staff', type: 'money', only: 'company', label: ['Annual W-2 payroll ($)', 'Payroll W-2 anual ($)'] },
  { key: 'c1099_count', section: 'staff', type: 'number', only: 'company', label: ['Number of 1099 contractors', 'Número de contratistas 1099'] },
  { key: 'c1099_payments', section: 'staff', type: 'money', only: 'company', label: ['Annual payments to 1099 contractors ($)', 'Pagos anuales a contratistas 1099 ($)'] },
  { key: 'owner_payroll', section: 'staff', type: 'money', only: 'company', label: ['Annual owners’ payroll ($)', 'Payroll anual de propietarios ($)'] },
  { key: 'owners_active', section: 'staff', type: 'yesno', required: true, only: 'company', label: ['Do the owners actively work in the business?', '¿Los propietarios trabajan activamente en el negocio?'] },
  { key: 'owner_coverage', section: 'staff', type: 'choice', required: true, only: 'company', wide: true, label: ['Owner coverage requested (subject to eligibility)', 'Cobertura de propietarios solicitada (sujeta a elegibilidad)'],
    options: [['include', 'Include', 'Incluir'], ['exclude', 'Exclude', 'Excluir'], ['tbd', 'To be decided', 'Por definir']] },

  // ── W-2 / 1099 lists (company) ──
  { key: 'w2_list', section: 'w2', type: 'textarea', rows: 5, only: 'company', wide: true, label: ['W-2 list', 'Listado W-2'] },
  { key: 'c1099_list', section: 'c1099', type: 'textarea', rows: 5, only: 'company', wide: true, label: ['1099 list', 'Listado 1099'] },
  { key: 'workers_own_gl', section: 'c1099', type: 'yesno', required: true, only: 'company', label: ['Do the employees or contractors have their own GL?', '¿Los empleados o contratistas tienen su propia GL?'] },
  { key: 'workers_own_wc', section: 'c1099', type: 'yesno', required: true, only: 'company', label: ['Do the employees or contractors have their own WC?', '¿Los empleados o contratistas tienen su propia WC?'] },
  { key: 'requires_coi', section: 'c1099', type: 'yesno', required: true, only: 'company', label: ['Do you request certificates of insurance (COI) from contractors?', '¿Solicita certificados de seguro (COI) a los contratistas?'] },

  // ── Policy history ──
  { key: 'had_gl', section: 'history', type: 'yesno', required: true, label: ['Have you had General Liability (GL) before?', '¿Ha tenido General Liability (GL) anteriormente?'] },
  { key: 'had_wc', section: 'history', type: 'yesno', required: true, label: ['Have you had Workers’ Compensation (WC) before?', '¿Ha tenido Workers’ Compensation (WC) anteriormente?'] },
  { key: 'insurer', section: 'history', type: 'text', show: (d) => anyYes(d, ['had_gl', 'had_wc']), label: ['Current or previous insurance company', 'Compañía de seguros actual o anterior'] },
  { key: 'policy_expiration', section: 'history', type: 'date', show: (d) => anyYes(d, ['had_gl', 'had_wc']), label: ['Current policy expiration date', 'Fecha de vencimiento de póliza actual'] },
  { key: 'claims_5y', section: 'history', type: 'yesno', required: true, label: ['Have you made any claim in the last 5 years?', '¿Ha realizado algún reclamo en los últimos 5 años?'] },
  { key: 'bankruptcy_5y', section: 'history', type: 'yesno', required: true, label: ['Have you declared bankruptcy in the last 5 years?', '¿Se ha declarado en bancarrota en los últimos 5 años?'] },
  { key: 'cancelled', section: 'history', type: 'yesno', required: true, label: ['Has GL or WC ever been cancelled, non-renewed or denied?', '¿Le han cancelado, no renovado o denegado GL o WC?'] },
  { key: 'history_explain', section: 'history', type: 'textarea', wide: true,
    show: (d) => anyYes(d, ['claims_5y', 'bankruptcy_5y', 'cancelled']),
    required: (d) => anyYes(d, ['claims_5y', 'bankruptcy_5y', 'cancelled']),
    label: ['You answered yes to one of the last three questions — please explain', 'Si respondió sí a alguna de las últimas tres preguntas, explique'] },

  // ── Coverage requested ──
  { key: 'start_date', section: 'coverage', type: 'date', required: true, label: ['Desired start date', 'Fecha de inicio deseada'] },
  { key: 'el_limit', section: 'coverage', type: 'money', label: ['Employers Liability limit requested ($)', 'Límite de Employers Liability solicitado ($)'] },
  { key: 'owner_coverage', section: 'coverage', type: 'choice', required: true, only: 'individual', wide: true, label: ['Coverage for yourself (subject to eligibility)', 'Cobertura para usted (sujeta a elegibilidad)'],
    options: [['include', 'Include', 'Incluir'], ['exclude', 'Exclude', 'Excluir'], ['tbd', 'To be decided', 'Por definir']] },
  { key: 'gl_limit', section: 'coverage', type: 'choice', wide: true, label: ['Required GL limit (General Aggregate), if applicable', 'Límite requerido de GL (General Aggregate), si aplica'],
    options: [['1m', '$1,000,000', '$1,000,000'], ['2m', '$2,000,000', '$2,000,000'], ['over_2m', 'More than $2,000,000', 'Mayor a $2,000,000'], ['none', 'Not requesting GL', 'No solicita GL']] },

  // ── Additional information ──
  { key: 'heights', section: 'extra', type: 'yesno', required: true, label: ['Do you work at heights, on roofs or in excavations?', '¿Realiza trabajos en altura, techos o excavaciones?'] },
  { key: 'uses_subs', section: 'extra', type: 'yesno', required: true, only: 'company', label: ['Do you use subcontractors for part of the work?', '¿Utiliza subcontratistas para ejecutar parte del trabajo?'] },
  { key: 'risk_details', section: 'extra', type: 'textarea', wide: true, label: ['Risk details, maximum height, client requirements or remarks', 'Detalles de riesgos, altura máxima, requisitos del cliente u observaciones'] },
]
for (const f of WC_FIELDS) if (f.type === 'yesno') f.options = YES_NO

const appliesTo = (item, d) => !item.only || item.only === d.filing_type

// Fields that apply to this submission (filing type + conditional fields).
export function wcVisibleFields(d, section) {
  return WC_FIELDS.filter((f) =>
    (!section || f.section === section) && appliesTo(f, d) && (!f.show || f.show(d)))
}
export function wcVisibleSections(d) {
  return WC_SECTIONS.filter((s) => appliesTo(s, d))
}

export const wcLabel = (f, d, lang) => {
  const pair = (d?.filing_type === 'individual' && f.ind) || f.label
  return pair[lang === 'es' ? 1 : 0]
}

const isBlank = (v) => (Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim())

// Returns an error string, or '' when the form is complete.
export function validateWorkersComp(d, lang) {
  const es = lang === 'es'
  if (!WC_FILING[d.filing_type]) return es ? 'Indique si solicita como individual o como compañía.' : 'Choose whether you are filing as an individual or as a company.'
  const missing = wcVisibleFields(d).filter((f) => (typeof f.required === 'function' ? f.required(d) : f.required) && isBlank(d[f.key]))
  if (missing.length) {
    const names = missing.slice(0, 3).map((f) => wcLabel(f, d, lang).replace(/\*$/, '')).join(', ')
    return (es ? 'Complete los campos obligatorios: ' : 'Please complete the required fields: ') + names + (missing.length > 3 ? '…' : '')
  }
  return ''
}

const fmtMoney = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''))
  return String(v ?? '').trim() && Number.isFinite(n) ? `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : (v ?? '')
}
const fmtDate = (v) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? '')
  return m ? `${m[2]}/${m[3]}/${m[1]}` : (v ?? '')
}

// Readable value of one field. `maskSecret` hides all but the last 4 digits.
export function wcValue(f, d, lang, { maskSecret = false } = {}) {
  const i = lang === 'es' ? 2 : 1
  const v = f.fixed ?? d[f.key]
  if (isBlank(v)) return ''
  if (f.options) {
    const list = Array.isArray(v) ? v : [v]
    return list.map((x) => f.options.find(([k]) => k === x)?.[i] ?? x).join(', ')
  }
  if (f.type === 'money' || f.money) return fmtMoney(v)
  if (f.type === 'date')  return fmtDate(v)
  if (f.secret && maskSecret) {
    const digits = String(v).replace(/\D/g, '')
    return digits ? `•••••${digits.slice(-4)}` : '•••'
  }
  return String(v)
}

// [label, value] pairs for everything filled in, grouped by section.
export function wcSummary(d, lang, opts) {
  return wcVisibleSections(d)
    .map((s) => ({
      id: s.id,
      label: s.label[lang === 'es' ? 1 : 0],
      rows: wcVisibleFields(d, s.id).map((f) => [wcLabel(f, d, lang).replace(/\*$/, ''), wcValue(f, d, lang, opts)]).filter(([, v]) => v),
    }))
    .filter((s) => s.rows.length)
}

export const wcFilingLabel = (d, lang) => WC_FILING[d?.filing_type]?.[lang === 'es' ? 1 : 0] ?? ''

// ── Report wording (review table + Excel export), English / Spanish ─────────
const REPORT_TEXT = {
  en: {
    sheet: "Workers' Comp", missingSheet: 'Not Yet Submitted', fileName: 'JCCS Workers Comp',
    name: 'Name', filing: 'Filing as', company: 'Company', taxId: 'Tax ID', contact: 'Phone / Email',
    work: 'Work', start: 'Start date', signed: 'Signed', phone: 'Phone', email: 'Email', payType: 'Pay Type',
    submitted: 'submitted', notSubmitted: 'not yet submitted',
    tabSubmitted: 'Submitted', tabMissing: 'Not yet submitted', download: 'Download Excel', details: 'Details', hide: 'Hide',
    noneSubmitted: "No workers' comp forms have been submitted yet.", allDone: 'Everyone who needs to has submitted the form.',
    footer: 'Tax IDs are masked on screen; the downloaded Excel file contains them in full — send it to the agent securely.',
  },
  es: {
    sheet: 'Compensación Laboral', missingSheet: 'Pendientes', fileName: 'JCCS Compensacion Laboral',
    name: 'Nombre', filing: 'Solicita como', company: 'Compañía', taxId: 'Tax ID', contact: 'Teléfono / Correo',
    work: 'Trabajo', start: 'Fecha de inicio', signed: 'Firmado', phone: 'Teléfono', email: 'Correo electrónico', payType: 'Tipo de Pago',
    submitted: 'enviados', notSubmitted: 'pendientes',
    tabSubmitted: 'Enviados', tabMissing: 'Pendientes', download: 'Descargar Excel', details: 'Detalles', hide: 'Ocultar',
    noneSubmitted: 'Todavía no se ha enviado ningún formulario de compensación laboral.', allDone: 'Todos los que deben llenarlo ya lo enviaron.',
    footer: 'Los números fiscales están ocultos en pantalla; el archivo de Excel los incluye completos — envíelo al agente de forma segura.',
  },
}
export const wcReport = (lang = 'en') => REPORT_TEXT[lang === 'es' ? 'es' : 'en']

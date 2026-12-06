import { BRIDGING_WORDS } from './bridging'
import { manifestation, sigValid } from './signatures'
// Report builders for the PADER (21 CFR 314.80(c)(2)(ii)) and the India PSUR (NDCT Rules 2019, Fifth
// Schedule), and the number and content rules NUM-01 to NUM-07, CON-01 and CON-02.
//
// A report is a draft: section texts with live fields ({{fatalInterval}}, {{table:index}}), the key
// figures it states (facts), and frozen snapshots of the tables it was built from, each with its
// query. The checker re-runs every query against the database and compares.
import { addDays, long } from './dates'
import { dataEnd, DICTIONARY, exposure, finishExposure, inInterval, isAlert, ostreviaCases, postMarketing, socTotals, tabulate, type Exposure, type SafetyCase, type Tabulation } from './safety'
import { inForce, type Project, type Region } from './project'
import type { Report as CalReport } from './calendar'
import { PBRER_FACTS, PBRER_SECTIONS, type PSection } from './pbrerSections'
import { checkDsur, DSUR_FACTS, DSUR_SECTIONS, dsurFields, dsurPart, dsurSource, dsurTable, devTabulate, type DsurPart } from './dsur'
import { checkPbrer, pbrerFields, pbrerPart, pbrerSourceExtra, pbrerTable, studyExposure, studySaes, signalsIn, OSTREVIA_SIGNALS, type PbrerPart } from './pbrer'

export type DraftType = 'PADER' | 'IN-PSUR' | 'PBRER' | 'DSUR'
export type Section = PSection
export interface Draft {
  id: string; calId: string; type: DraftType; start: string; dlp: string; title: string; dictionary: string
  sections: Record<string, string>; facts: Record<string, number | null>
  tab: Tabulation; alerts: string[]; index: string[]; listing: string[]; exposure: Exposure
  status: 'draft' | 'final'; created: string; userId: string; classId: string | null
  /** PBRER only: region, reference version, signals, risks, trial data, literature screen, benefit-risk, RMP checklist, hand-offs. */
  pb?: PbrerPart
  /** DSUR only: product, RSI used by region, trial inventory, SAE, SAR and death lists, dropouts. */
  ds?: DsurPart
  /** Review, versions and sign-off. */
  review?: import('./review').Review
  audit?: import('./audit').Audit
}

/** The sections a draft carries (the PBRER keeps the regional part of its own region). */
export const sectionsFor = (d: Pick<Draft, 'type' | 'pb'>) => SECTIONS[d.type].filter((s) => d.type === 'DSUR' || !s.region || s.region === d.pb?.region)

export const SECTIONS: Record<DraftType, Section[]> = {
  PADER: [
    { id: 'narrative', title: '1. Narrative summary and analysis', required: true, template: 'This periodic adverse drug experience report covers {{product}} from {{start}} to {{dlp}}. During the interval the applicant received {{casesInterval}} post-marketing reports worldwide, of which {{seriousInterval}} were serious and {{fatalInterval}} had a fatal outcome. {{alerts}} were submitted as 15-day Alert reports; {{indexCount}} US reports that were not expedited are listed in the index. Estimated US exposure in the interval was {{patientYearsUS}} patient-years.\n\n{{table:tabulation}}\n\n[Your analysis: what changed compared with earlier intervals, which events stand out and why, and whether anything needs further evaluation.]' },
    { id: 'alerts', title: '2. Analysis of the 15-day Alert reports submitted during the interval', required: true, template: '{{alerts}} 15-day Alert reports were submitted during the interval (serious and not in the US labeling in force when received).\n\n{{table:alerts}}\n\n[Your analysis of these reports: the events, their outcome and whether they point to a new risk.]' },
    { id: 'actions', title: '3. History of actions taken since the last report because of adverse drug experiences', required: true, template: '' },
    { id: 'index', title: '4. Index line listing of the ICSRs not submitted as 15-day Alert reports', required: true, template: 'The {{indexCount}} US individual case safety reports received in the interval that were not submitted as 15-day Alert reports are listed below; the reports themselves are submitted with this PADER.\n\n{{table:index}}' },
  ],
  'IN-PSUR': [
    { id: 'title', title: '1. Title page', required: true, template: '{{product}} — Periodic Safety Update Report for India, covering {{start}} to {{dlp}}. Marketing authorisation holder: {{holder}}. Approved in India on {{indiaApproval}}.' },
    { id: 'intro', title: '2. Introduction', required: true, template: 'This report is submitted under the Fifth Schedule of the New Drugs and Clinical Trials Rules, 2019, for the period {{start}} to {{dlp}}. Terms are coded with the {{dictionary}}.' },
    { id: 'status', title: '3. Worldwide marketing authorisation status', required: true, template: 'Approved in the United States on {{usApproval}} (the international birth date), in the European Union on {{euApproval}} and in India on {{indiaApproval}}.' },
    { id: 'actions', title: '4. Actions taken for safety reasons', required: true, template: '' },
    { id: 'rsi', title: '5. Changes to reference safety information', required: true, template: '' },
    { id: 'exposure', title: '6. Estimated patient exposure', required: true, template: 'Estimated exposure in the period was {{patientYears}} patient-years worldwide, of which {{patientYearsIndia}} in India.\n\n{{table:exposure}}' },
    { id: 'cases', title: '7. Individual case histories', required: true, template: '{{casesInterval}} post-marketing reports were received worldwide in the period ({{seriousInterval}} serious, {{fatalInterval}} fatal); {{indiaCases}} came from India. Cumulatively, {{cumulativeCases}} reports have been received since the international birth date.\n\n{{table:tabulation}}\n\nLine listing of the serious cases and of every case from India:\n\n{{table:listing}}' },
    { id: 'studies', title: '8. Studies', required: true, template: '' },
    { id: 'other', title: '9. Other information', required: true, template: '' },
    { id: 'evaluation', title: '10. Overall safety evaluation', required: true, template: '[Your evaluation of the period\'s data against the reference safety information.]' },
    { id: 'conclusion', title: '11. Conclusion', required: true, template: '[Your conclusion: does the benefit-risk balance stay favourable, and is any change to the prescribing information proposed?]' },
    { id: 'appendix', title: '12. Appendix', required: true, template: 'Package insert in force at the start of the period: version {{insertVersion}}.' },
  ],
  PBRER: PBRER_SECTIONS,
  DSUR: DSUR_SECTIONS,
}

export const SUMMARY_SECTION: Record<DraftType, string> = { PADER: 'narrative', 'IN-PSUR': 'conclusion', PBRER: 'exec', DSUR: 'exec' }
export const FACTS: Record<DraftType, { key: string; label: string }[]> = {
  PADER: [
    { key: 'casesInterval', label: 'Reports received in the interval (worldwide)' }, { key: 'seriousInterval', label: 'Serious' }, { key: 'fatalInterval', label: 'Fatal' },
    { key: 'alerts', label: '15-day Alert reports' }, { key: 'indexCount', label: 'US reports in the index' }, { key: 'patientYearsUS', label: 'US exposure (patient-years)' },
  ],
  'IN-PSUR': [
    { key: 'casesInterval', label: 'Reports received in the period (worldwide)' }, { key: 'seriousInterval', label: 'Serious' }, { key: 'fatalInterval', label: 'Fatal' },
    { key: 'indiaCases', label: 'Reports from India' }, { key: 'cumulativeCases', label: 'Cumulative reports since the IBD' },
    { key: 'patientYears', label: 'Exposure, worldwide (patient-years)' }, { key: 'patientYearsIndia', label: 'Exposure, India (patient-years)' },
  ],
  PBRER: PBRER_FACTS,
  DSUR: DSUR_FACTS,
}

const pm = (from: string, to: string) => ostreviaCases().filter((c) => postMarketing(c) && !c.dupOf && inInterval(c, from, to))

/** The values the data gives for each key figure. */
export function sourceFacts(type: DraftType, start: string, dlp: string, p: Project): Record<string, number> {
  if (type === 'DSUR') return dsurSource(p, start, dlp)
  const cs = pm(start, dlp)
  const base = { casesInterval: cs.length, seriousInterval: cs.filter((c) => c.serious).length, fatalInterval: cs.filter((c) => c.outcome === 'fatal').length }
  if (type === 'PADER') return { ...base, alerts: cs.filter((c) => isAlert(p.refs, c)).length, indexCount: indexCases(start, dlp, p).length, patientYearsUS: exposure(start, dlp, ['US']).patientYears }
  const e = exposure(start, dlp)
  if (type === 'PBRER') return {
    ...base, cumulativeCases: pm(p.dates.ibd, dlp).length, patientYears: e.patientYears, patientYearsCumulative: exposure(p.dates.ibd, dlp).patientYears,
    trialSubjects: studyExposure(dlp).reduce((s, r) => s + r.lumiravostat, 0), studySaesCumulative: studySaes(dlp).reduce((s, r) => s + r.lumiravostat + r.comparator, 0),
    signalsInterval: signalsIn(p.signals ?? OSTREVIA_SIGNALS, start, dlp).length,
  }
  return { ...base, indiaCases: cs.filter((c) => c.country === 'IN').length, cumulativeCases: pm(p.dates.ibd, dlp).length, patientYears: e.patientYears, patientYearsIndia: indiaYears(e) }
}
const indiaYears = (e: Exposure) => finishExposure({ ...e, lines: e.lines.filter((l) => l.region === 'IN') }).patientYears

/** US reports in the interval that were not submitted as 15-day Alert reports (non-serious, or serious and labeled). */
export const indexCases = (start: string, dlp: string, p: Project) => pm(start, dlp).filter((c) => c.country === 'US' && c.source !== 'literature' && !isAlert(p.refs, c))
export const alertCases = (start: string, dlp: string, p: Project) => pm(start, dlp).filter((c) => isAlert(p.refs, c))
export const listingCases = (start: string, dlp: string) => pm(start, dlp).filter((c) => c.serious || c.country === 'IN')

export function buildDraft(cal: CalReport, p: Project, who: { userId: string; classId: string | null }): Draft {
  const type: DraftType = cal.type === 'IN-PSUR' ? 'IN-PSUR' : cal.type === 'PBRER' || cal.type === 'PSUR' ? 'PBRER' : cal.type === 'DSUR' || cal.type === 'ASR' || cal.type === 'INDAR' ? 'DSUR' : 'PADER'
  const { start, dlp } = cal
  const pb = type === 'PBRER' ? pbrerPart(p, cal.region, start, dlp) : undefined
  const sections = Object.fromEntries(sectionsFor({ type, pb }).map((s) => [s.id, s.template]))
  const ds = type === 'DSUR' ? dsurPart(p, start, dlp) : undefined
  const label = type === 'DSUR' ? 'DSUR' : type === 'PADER' ? 'PADER' : type === 'IN-PSUR' ? 'India PSUR' : cal.type === 'PSUR' ? 'PBRER (EU PSUR)' : 'PBRER (US)'
  return {
    id: `draft-${draftKey(p, cal)}`, calId: draftKey(p, cal), type, start, dlp, dictionary: DICTIONARY,
    title: `${p.product.brand} (${p.product.inn}) ${label}, ${start} to ${dlp}`,
    sections, facts: Object.fromEntries(FACTS[type].map((f) => [f.key, null])),
    ...tables(type, start, dlp, p), status: 'draft', created: new Date().toISOString(), ...who, ...(pb ? { pb } : {}), ...(ds ? { ds } : {}),
  }
}

export function tables(type: DraftType, start: string, dlp: string, p: Project) {
  if (type === 'DSUR') { const ds = dsurPart(p, start, dlp); return { tab: devTabulate(ds.product, start, dlp), alerts: [] as string[], index: [] as string[], listing: ds.saes, exposure: exposure(start, dlp, []) } }
  return {
    tab: tabulate(start, dlp, p.dates.ibd),
    alerts: type === 'PADER' ? alertCases(start, dlp, p).map((c) => c.id) : [],
    index: type === 'PADER' ? indexCases(start, dlp, p).map((c) => c.id) : [],
    listing: type === 'IN-PSUR' ? listingCases(start, dlp).map((c) => c.id) : [],
    exposure: exposure(start, dlp, type === 'PADER' ? ['US'] : ['US', 'EU', 'IN']),
  }
}

// ---- rendering --------------------------------------------------------------------------------

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export const num = (n: number | null | undefined) => (n === null || n === undefined ? '[missing]' : n.toLocaleString('en-GB'))
const byId = () => new Map(ostreviaCases().map((c) => [c.id, c]))

function caseTable(ids: string[], cols: 'index' | 'listing'): string {
  const m = byId()
  const head = cols === 'index' ? ['Case', 'Received', 'Source', 'Reporter', 'PT', 'SOC', 'Serious', 'Outcome'] : ['Case', 'Received', 'Country', 'Source', 'PT', 'Serious', 'Outcome', 'Age/sex']
  const rows = ids.map((id) => m.get(id)).filter(Boolean).map((c) => {
    const x = c as SafetyCase
    return cols === 'index' ? [x.id, x.received, x.source, x.reporter, x.pt, x.soc, x.serious ? 'Yes' : 'No', x.outcome] : [x.id, x.received, x.country, x.source, x.pt, x.serious ? 'Yes' : 'No', x.outcome, `${x.age ?? '?'}/${x.sex[0].toUpperCase()}`]
  })
  return `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v) => `<td>${esc(String(v))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}">None.</td></tr>`}</tbody></table><p class="cap">${ids.length} case${ids.length === 1 ? '' : 's'}.</p>`
}

export function tabHtml(t: Tabulation): string {
  const soc = socTotals(t)
  const c = t.columns ?? { intS: 'Interval serious', intN: 'Interval non-serious', cumS: 'Cumulative serious', cumN: 'Cumulative non-serious' }
  const keys = (['intS', 'intN', 'cumS', 'cumN'] as const).filter((k) => c[k])
  let body = '', last = ''
  for (const r of t.rows) {
    if (r.soc !== last) { const s = soc.get(r.soc)!; body += `<tr class="soc"><td colspan="2">${esc(r.soc)}</td>${keys.map((k) => `<td>${s[k]}</td>`).join('')}</tr>`; last = r.soc }
    body += `<tr><td></td><td>${esc(r.pt)}</td>${keys.map((k) => `<td>${r[k]}</td>`).join('')}</tr>`
  }
  body += `<tr class="total"><td colspan="2">Total</td>${keys.map((k) => `<td>${t.total[k]}</td>`).join('')}</tr>`
  return `<table><caption>${esc(t.title)}</caption><thead><tr><th>SOC</th><th>PT</th>${keys.map((k) => `<th>${esc(c[k]!)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table><p class="cap">Query: ${esc(t.query.kind)}, interval ${t.query.from} to ${t.query.to}, cumulative from ${t.query.cumulativeFrom}; ${esc(t.query.filters)}; ${esc(t.query.dictionary)}.</p>`
}

export function exposureHtml(e: Exposure): string {
  const rows = e.lines.map((l) => `<tr><td>${l.region}</td><td>${esc(l.formulation)}</td><td>${l.units.toLocaleString('en-GB')}</td><td>${l.strengthMg}</td><td>${Math.round((l.units * l.strengthMg) / e.ddd).toLocaleString('en-GB')}</td></tr>`).join('')
  return `<table><caption>Estimated exposure, ${e.from} to ${e.to}</caption><thead><tr><th>Region</th><th>Formulation</th><th>Units sold</th><th>Strength (mg)</th><th>Patient-days</th></tr></thead><tbody>${rows}<tr class="total"><td colspan="4">Total (DDD ${e.ddd} mg)</td><td>${e.patientDays.toLocaleString('en-GB')} patient-days = ${e.patientYears.toLocaleString('en-GB')} patient-years</td></tr></tbody></table><p class="cap">${esc(e.assumptions)}</p>`
}

export function fields(d: Draft, p: Project): Record<string, string> {
  const ref = d.type === 'IN-PSUR' ? inForce(p.refs, 'India insert', 'IN', d.start)?.version ?? '[none]' : ''
  const out: Record<string, string> = {
    ...(d.pb ? pbrerFields(d.pb, p, d.start, d.dlp) : {}),
    ...(d.ds ? dsurFields(d.ds, p, d.start, d.dlp) : {}),
    product: `${p.product.brand} (${p.product.inn})`, holder: p.product.holder, start: long(d.start), dlp: long(d.dlp), dictionary: d.dictionary,
    usApproval: long(p.dates.usApproval), euApproval: long(p.dates.euApproval), indiaApproval: long(p.dates.indiaApproval), insertVersion: ref,
  }
  for (const [k, v] of Object.entries(d.facts)) out[k] = num(v)
  return out
}

/** A section as HTML (live fields filled, tables placed). */
export function sectionHtml(d: Draft, p: Project, text: string): string {
  const f = fields(d, p)
  return text.split(/\n{2,}/).map((para) => {
    const t = para.trim()
    if (/^\{\{table:\w+\}\}$/.test(t)) {
      const k = t.slice(8, -2)
      if (k === 'tabulation') return tabHtml(d.tab)
      if (k === 'exposure') return exposureHtml(d.exposure)
      if (k === 'alerts') return caseTable(d.alerts, 'index')
      if (k === 'index') return caseTable(d.index, 'index')
      if (k === 'listing') return caseTable(d.listing, 'listing')
      const pt = d.pb ? pbrerTable(k, d.pb, d.start, d.dlp) : d.ds ? dsurTable(k, d.ds, p, d.start, d.dlp) : null
      if (pt) return pt
      return `<p>[unknown table ${esc(k)}]</p>`
    }
    return `<p>${esc(t).replace(/\{\{(\w+)\}\}/g, (_, k: string) => (k in f ? esc(f[k]) : `[unknown field ${esc(k)}]`)).replace(/\n/g, '<br>')}</p>`
  }).join('')
}

/** A section as plain text, for the checks. */
export const sectionText = (d: Draft, p: Project, id: string) => sectionHtml(d, p, d.sections[id] ?? '').replace(/<table[\s\S]*?<\/table>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

/** Electronic signatures that still apply to this content, as 21 CFR 11.50 asks them to be shown. */
function signatureBlock(d: Draft) {
  const sigs = (d.review?.signatures ?? []).filter((s) => sigValid(d, s))
  return sigs.length ? `<h2>Electronic signatures</h2>${sigs.map((s) => `<p>${esc(manifestation(s))}</p>`).join('')}` : ''
}

export function documentHtml(d: Draft, p: Project): string {
  const body = sectionsFor(d).map((s) => `<h2>${esc(s.title)}</h2>${sectionHtml(d, p, d.sections[s.id] ?? '')}`).join('\n')
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(d.title)}</title><style>
body{font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#111;max-width:180mm;margin:16mm auto;line-height:1.4}
h1{font-size:16pt}h2{font-size:12.5pt;margin-top:18pt;border-bottom:1px solid #999}
table{border-collapse:collapse;width:100%;font-size:9pt;margin:6pt 0}th,td{border:1px solid #999;padding:2pt 4pt;text-align:left;vertical-align:top}
caption{font-weight:bold;text-align:left;padding:2pt 0}.soc td{font-weight:bold;background:#eee}.total td{font-weight:bold}.cap{font-size:8.5pt;color:#444}
.note{font-size:9pt;color:#444;border:1px solid #bbb;padding:4pt}
</style></head><body><p class="note">Training only. Fictional product and cases (SMD, not MedDRA). Made with the Aggregate Report Planner by Khan Gulrez Shagufa Fazal Ahmed. User ${esc(d.userId)}${d.classId ? `, class ${esc(d.classId)}` : ''}.</p><h1>${esc(d.title)}</h1><p>Status: ${d.status}. Dictionary: ${esc(d.dictionary)}.</p>${body}${signatureBlock(d)}</body></html>`
}

// ---- rules ----------------------------------------------------------------------------------

/**
 * Sections where "nothing happened" is a real answer: a short nil statement ("None.", "Not
 * applicable.") is enough there. Everywhere else the section needs real content.
 */
export const NIL_OK: Record<DraftType, string[]> = {
  PADER: ['actions'],
  'IN-PSUR': ['actions', 'rsi', 'studies', 'other'],
  PBRER: ['s3', 's7', 's8', 's9', 's10', 's12', 's13', 's14'],
  DSUR: ['d3', 'd9', 'd10', 'd12', 'd13', 'd14', 'd15', 'd17'],
}
const NIL = /^(none|nil|not applicable|nothing to report)\.?$/i
const PLACEHOLDER = /\b(TBD|TBC|TODO|to follow|to be added|xxx+|lorem ipsum)\b|^[.\-–— ]+$/i

/** Why a section's text does not count as written, or null if it does (CON-01). */
export function sectionContent(type: DraftType, s: Section, rendered: string): string | null {
  const body = rendered.replace(/\[[^\]]*\]/g, '').trim()
  if (!body) return `"${s.title}" is empty or holds only the template's prompt.`
  if (PLACEHOLDER.test(body)) return `"${s.title}" holds a placeholder ("${body.match(PLACEHOLDER)?.[0]}"), not content.`
  if (NIL.test(body)) return NIL_OK[type].includes(s.id) ? null : `"${s.title}" cannot be answered with "${body}": this section always has content.`
  if (body.length < 12) return `"${s.title}" is too short to say anything ("${body}"). Write a full statement, or "None." where nothing happened.`
  return null
}

export interface NumFinding { rule: string; severity: 'high' | 'medium' | 'low'; section?: string; source?: string; message: string }
export const NUM_RULES = [
  { id: 'BRG-01', severity: 'high', text: 'An EU PSUR presented as a summary bridging or addendum report', source: 'GVP VII.B.3' },
  { id: 'NUM-01', severity: 'high', text: 'Interval + previous cumulative = new cumulative for every tabulation row', source: 'E2C(R2) 6' },
  { id: 'NUM-02', severity: 'high', text: 'Exposure figures match the exposure source wherever they are cited', source: 'E2C(R2) 5' },
  { id: 'NUM-03', severity: 'high', text: 'Case counts by PT and SOC sum to the stated totals', source: 'E2C(R2) 6' },
  { id: 'NUM-04', severity: 'high', text: 'Fatal cases in the text = fatal cases in the listing = the source', source: 'E2F 7.5; E2C(R2) 6' },
  { id: 'NUM-05', severity: 'high', text: 'Every number in the summary appears in the body or the key figures', source: 'E2C(R2) 1; E2F executive summary' },
  { id: 'NUM-06', severity: 'medium', text: 'Patient-years recomputed from units, strength and DDD match the stated value', source: 'E2C(R2) 5.2' },
  { id: 'NUM-07', severity: 'high', text: 'The PADER index lists every non-expedited US ICSR of the interval, once', source: '314.80(c)(2)(ii)' },
  { id: 'CON-01', severity: 'high', text: 'Every required section is present and not empty', source: '314.80; Fifth Schedule' },
  { id: 'CON-02', severity: 'medium', text: 'Terms are coded with the dictionary version the report states', source: 'E2C(R2) 6' },
] as const

const numbersIn = (t: string) => {
  const clean = t.replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ').replace(/\b\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December) \d{4}\b/g, ' ')
    .replace(/\b(19|20)\d{2}\b/g, ' ').replace(/\b\d+(\.\d+)? ?mg\b/g, ' ').replace(/\b(section|sections|E2C|E2F|CFR|Schedule|version|edition|SMD|CCDS|HRP|Rules?)\s*[\d.()]+/gi, ' ')
  return [...clean.matchAll(/\b\d{1,3}(?:,\d{3})+\b|\b\d+\b/g)].map((m) => Number(m[0].replace(/,/g, '')))
}

export function checkDraft(d: Draft, p: Project): NumFinding[] {
  const out: NumFinding[] = []
  if (d.dlp > dataEnd()) out.push({ rule: 'DATA', severity: 'medium', message: `The database holds cases up to ${dataEnd()}; this report's DLP is ${d.dlp}, so its figures are incomplete.` })
  const src = sourceFacts(d.type, d.start, d.dlp, p)
  const text = (id: string) => sectionText(d, p, id)
  // CON-01, CON-02
  for (const s of sectionsFor(d)) { if (!s.required) continue; const f = sectionContent(d.type, s, text(s.id)); if (f) out.push({ rule: 'CON-01', severity: 'high', section: s.id, message: f }) }
  for (const s of sectionsFor(d)) if (s.required && !sectionContent(d.type, s, text(s.id)) && /\[[A-Z][^\]]{10,}\]/.test(d.sections[s.id] ?? '')) out.push({ rule: 'CON-01', severity: 'high', section: s.id, message: `"${s.title}" still holds a prompt in [square brackets]: replace it with your text.` })
  for (const s of sectionsFor(d)) if (/\[unknown (field|table)/.test(sectionHtml(d, p, d.sections[s.id] ?? ''))) out.push({ rule: 'CON-01', severity: 'high', section: s.id, message: `"${s.title}" refers to a field or table that does not exist.` })
  if (d.dictionary !== DICTIONARY || d.tab.query.dictionary !== d.dictionary) out.push({ rule: 'CON-02', severity: 'medium', source: 'tabulation', message: `The report states ${d.dictionary}; the tabulation was coded with ${d.tab.query.dictionary}; the database uses ${DICTIONARY}.` })
  // BRG-01: the EU does not accept summary bridging or addendum reports (GVP VII.B.3).
  if (d.type === 'PBRER' && d.pb?.region === 'EU') for (const s of sectionsFor(d)) { const m = (d.sections[s.id] ?? '').match(BRIDGING_WORDS); if (m) out.push({ rule: 'BRG-01', severity: 'high', section: s.id, message: `"${s.title}" presents the report as a ${m[0].toLowerCase()}. The EU does not accept summary bridging or addendum reports (GVP VII.B.3): the PSUR must stand alone with interval and cumulative data.` }) }
  // Key figures against the source.
  for (const f of FACTS[d.type]) {
    const v = d.facts[f.key]
    const ruleFor = (k: string) => (k === 'fatalInterval' || k === 'deathsInterval' ? 'NUM-04' : k.startsWith('patientYears') || k.startsWith('subjects') ? 'NUM-02' : k === 'indexCount' ? 'NUM-07' : 'NUM-03')
    if (v === null || v === undefined) { out.push({ rule: ruleFor(f.key), severity: 'high', source: 'key figures', message: `${f.label}: not filled in.` }); continue }
    if (v !== src[f.key]) out.push({ rule: ruleFor(f.key), severity: 'high', source: 'key figures', message: `${f.label}: the report says ${num(v)}; the data give ${num(src[f.key])}.` })
  }
  if (d.ds) {
    out.push(...checkDsur(d.ds, d, p, text))
    const elsewhere = new Set<number>([...sectionsFor(d).filter((s) => s.id !== 'exec').flatMap((s) => numbersIn(text(s.id))), ...Object.values(d.facts).filter((x): x is number => typeof x === 'number'), ...Object.values(src), d.tab.total.intS, d.tab.total.cumS])
    for (const n of numbersIn(text('exec'))) if (!elsewhere.has(n)) out.push({ rule: 'NUM-05', severity: 'high', section: 'exec', message: `The summary gives the number ${num(n)}, which appears nowhere else in the report or its data.` })
    return out
  }
  // NUM-01 and NUM-03 on the tabulation snapshot.
  const prev = tabulate(d.start, addDays(d.start, -1), p.dates.ibd)
  const prevCum = new Map(prev.rows.map((r) => [r.pt, r]))
  for (const r of d.tab.rows) {
    const pc = prevCum.get(r.pt)
    const ps = pc ? pc.cumS : 0, pn = pc ? pc.cumN : 0
    if (r.cumS !== ps + r.intS || r.cumN !== pn + r.intN) out.push({ rule: 'NUM-01', severity: 'high', source: 'tabulation', message: `${r.pt}: cumulative ${r.cumS} serious / ${r.cumN} non-serious, but the previous cumulative (${ps} / ${pn}) plus the interval (${r.intS} / ${r.intN}) gives ${ps + r.intS} / ${pn + r.intN}.` })
  }
  const sum = d.tab.rows.reduce((t, r) => ({ intS: t.intS + r.intS, intN: t.intN + r.intN, cumS: t.cumS + r.cumS, cumN: t.cumN + r.cumN }), { intS: 0, intN: 0, cumS: 0, cumN: 0 })
  for (const k of ['intS', 'intN', 'cumS', 'cumN'] as const) if (sum[k] !== d.tab.total[k]) out.push({ rule: 'NUM-03', severity: 'high', source: 'tabulation', message: `Tabulation total ${{ intS: 'interval serious', intN: 'interval non-serious', cumS: 'cumulative serious', cumN: 'cumulative non-serious' }[k]} is ${d.tab.total[k]}; the rows add up to ${sum[k]}.` })
  if (d.facts.casesInterval !== null && d.facts.casesInterval !== undefined && d.tab.total.intS + d.tab.total.intN !== d.facts.casesInterval) out.push({ rule: 'NUM-03', severity: 'high', source: 'tabulation', message: `The text gives ${num(d.facts.casesInterval)} reports in the interval; the tabulation totals ${d.tab.total.intS + d.tab.total.intN}.` })
  // NUM-04: fatal cases, listing and text.
  const m = new Map(ostreviaCases().map((c) => [c.id, c]))
  if (d.type === 'IN-PSUR') {
    const fatalListed = d.listing.filter((id) => m.get(id)?.outcome === 'fatal').length
    if (d.facts.fatalInterval !== null && fatalListed !== d.facts.fatalInterval) out.push({ rule: 'NUM-04', severity: 'high', source: 'line listing', message: `The line listing holds ${fatalListed} fatal cases; the report states ${num(d.facts.fatalInterval)}.` })
  }
  const cumFatal = pm(p.dates.ibd, d.dlp).filter((c) => c.outcome === 'fatal').length
  for (const s of sectionsFor(d)) for (const mm of text(s.id).matchAll(/\b(\d[\d,]*)\s+(?:were\s+|had\s+a\s+)?(?:fatal|deaths?)\b/gi)) {
    const n = Number(mm[1].replace(/,/g, ''))
    if (n !== src.fatalInterval && n !== cumFatal) out.push({ rule: 'NUM-04', severity: 'high', section: s.id, message: `"${mm[0]}" in "${s.title}": the data give ${src.fatalInterval} fatal cases in the interval and ${cumFatal} cumulatively.` })
  }
  // NUM-02: exposure cited in the text.
  const pys = new Set([src.patientYears, src.patientYearsIndia, src.patientYearsUS, src.patientYearsCumulative, d.exposure.patientYears].filter((x) => x !== undefined))
  for (const s of sectionsFor(d)) for (const mm of text(s.id).matchAll(/\b(\d[\d,]*)\s+patient-years\b/gi)) {
    const n = Number(mm[1].replace(/,/g, ''))
    if (!pys.has(n)) out.push({ rule: 'NUM-02', severity: 'high', section: s.id, message: `"${mm[0]}" in "${s.title}" matches no exposure figure (the source gives ${[...pys].map(num).join(' or ')} patient-years).` })
  }
  const fresh = exposure(d.start, d.dlp, regionsOf(d.type))
  if (d.exposure.lines.some((l, i) => l.units !== fresh.lines[i]?.units)) out.push({ rule: 'NUM-02', severity: 'high', source: 'exposure', message: 'Units sold in the exposure table differ from the sales data for the period.' })
  // NUM-06: recompute patient-years.
  const re = finishExposure({ ...d.exposure })
  if (re.patientYears !== d.exposure.patientYears) out.push({ rule: 'NUM-06', severity: 'medium', source: 'exposure', message: `Units × strength ÷ DDD ${d.exposure.ddd} mg gives ${num(re.patientYears)} patient-years; the exposure table states ${num(d.exposure.patientYears)}.` })
  if (d.exposure.ddd !== fresh.ddd) out.push({ rule: 'NUM-06', severity: 'medium', source: 'exposure', message: `The exposure table uses a DDD of ${d.exposure.ddd} mg; the recorded assumption is ${fresh.ddd} mg.` })
  // NUM-07: the PADER index.
  if (d.type === 'PADER') {
    const want = indexCases(d.start, d.dlp, p).map((c) => c.id), have = d.index
    const missing = want.filter((id) => !have.includes(id)), dup = have.filter((id, i) => have.indexOf(id) !== i), extra = have.filter((id) => !want.includes(id))
    if (missing.length) out.push({ rule: 'NUM-07', severity: 'high', source: 'index', message: `The index misses ${missing.length} non-expedited US report${missing.length > 1 ? 's' : ''}: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}.` })
    if (dup.length) out.push({ rule: 'NUM-07', severity: 'high', source: 'index', message: `The index lists ${[...new Set(dup)].join(', ')} more than once.` })
    if (extra.length) out.push({ rule: 'NUM-07', severity: 'high', source: 'index', message: `The index lists ${extra.length} report${extra.length > 1 ? 's' : ''} that do not belong (expedited, not US, or outside the interval): ${extra.slice(0, 5).join(', ')}.` })
  }
  // NUM-05: numbers in the summary must appear in the body, the tables or the key figures.
  const sid = SUMMARY_SECTION[d.type]
  const elsewhere = new Set<number>([
    ...sectionsFor(d).filter((s) => s.id !== sid).flatMap((s) => numbersIn(text(s.id))),
    ...Object.values(d.facts).filter((x): x is number => typeof x === 'number'), ...Object.values(src),
    d.tab.total.intS, d.tab.total.intN, d.tab.total.cumS, d.tab.total.cumN, d.tab.total.intS + d.tab.total.intN, d.tab.total.cumS + d.tab.total.cumN,
    d.exposure.patientYears, d.exposure.patientDays, d.alerts.length, d.index.length, d.listing.length, 15,
  ])
  for (const n of numbersIn(text(sid))) if (!elsewhere.has(n)) out.push({ rule: 'NUM-05', severity: 'high', section: sid, message: `The summary gives the number ${num(n)}, which appears nowhere else in the report or its data.` })
  if (d.pb) out.push(...checkPbrer(d.pb, p, d.start, d.dlp, text))
  return out
}

/** The key a draft is saved under: a DSUR serves the US and the EU, so both calendar rows open the same draft; drafts of products other than Ostrevia carry the product code. */
export const draftKey = (p: Pick<Project, 'product'>, r: Pick<CalReport, 'id' | 'type' | 'dlp'>) => {
  const base = r.type === 'DSUR' || r.type === 'ASR' || r.type === 'INDAR' ? `DSUR-${r.dlp}` : r.id
  return p.product.code === 'HRP-4417' ? base : `${p.product.code}:${base}`
}

/** Sections that still hold a writer's prompt in [square brackets]; a report with any cannot be marked final (CON-01). */
export const promptsLeft = (d: Draft) => sectionsFor(d).filter((s) => /\[[A-Z][^\]]{10,}\]/.test(d.sections[s.id] ?? ''))

/** Whether a draft can be marked final: no high finding (prompts left are high CON-01 findings). */
export const canFinalise = (d: Draft, p: Project) => !checkDraft(d, p).some((f) => f.severity === 'high')

/** The tables again from the data, keeping the text. */
export function rebuild(d: Draft, p: Project): Draft { return { ...d, ...tables(d.type, d.start, d.dlp, p), ...(d.ds ? { ds: { ...dsurPart(p, d.start, d.dlp), rsi: d.ds.rsi } } : {}), ...(d.pb ? { pb: { ...d.pb, studyExposure: studyExposure(d.dlp), studySaes: studySaes(d.dlp) } } : {}) } }
export function fillFacts(d: Draft, p: Project): Draft { return { ...d, facts: { ...sourceFacts(d.type, d.start, d.dlp, p) } } }
export const regionsOf = (t: DraftType): Region[] => (t === 'PADER' ? ['US'] : ['US', 'EU', 'IN'])
void pbrerSourceExtra

// What the PBRER needs beyond the case data: the signal register (with signals imported from the
// Signal Detection Lab), the risk register and the RMP checklist, the trial exposure and serious
// adverse events, the literature screen, the benefit evidence, the effects table, and rules CON-03
// to CON-05, REF-01 (in the report) and REF-03. All data are fictional; efficacy figures follow the
// Ostrevia SmPC in the Labelling Workbench (VERDANT-1 and VERDANT-2), the rest is app-made.
import { long } from './dates'
import { inForce, type Project, type Region } from './project'
import { codeTerm } from './smd'
import { ostreviaCases, postMarketing } from './safety'

// ---- signals ----------------------------------------------------------------------------------

export type SignalOutcome = 'refuted' | 'important identified risk' | 'important potential risk' | 'identified risk, not important' | 'more data needed' | 'not validated'
export interface PSignal {
  id: string; term: string; source: string; detectedOn: string; validatedOn: string | null; decision: 'validated' | 'not validated' | null
  closedOn: string | null; outcome: SignalOutcome | null; evaluation: string; actions: string[]; from: 'register' | 'signal-lab'
  /** Case IDs behind the signal, as the Signal Detection Lab listed them, and how many this database confirms. */
  cases?: string[]; casesFound?: number
}

export const OSTREVIA_SIGNALS: PSignal[] = [
  { id: 'SIG-OST-NEU', term: 'Neutropenia', source: 'disproportionality', detectedOn: '2025-04-10', validatedOn: '2025-04-24', decision: 'not validated', closedOn: '2025-04-24', outcome: 'not validated',
    evaluation: 'Flagged by the quarterly screen. Neutropenia is listed in the CCDS; the 6 interval cases were mild to moderate and resolved, with no change in frequency or severity. Not validated: already known and listed, no new aspect.', actions: ['no action'], from: 'register' },
  { id: 'SIG-OST-VTE', term: 'Pulmonary embolism', source: 'case review', detectedOn: '2025-09-18', validatedOn: '2025-10-02', decision: 'validated', closedOn: '2026-02-20', outcome: 'important identified risk',
    evaluation: 'Serious pulmonary embolism and deep vein thrombosis reports, most in patients over 50 with other risk factors, with a reporting rate above the background expected in the treated population. Venous thromboembolism moves from an important potential to an important identified risk; a warning is proposed for the CCDS and the RMP is updated.', actions: ['update the CCDS and labels', 'update the RMP', 'discuss in the next PBRER'], from: 'register' },
  { id: 'SIG-OST-MI', term: 'Heart muscle infarction', source: 'disproportionality', detectedOn: '2026-07-15', validatedOn: '2026-07-29', decision: 'validated', closedOn: null, outcome: null,
    evaluation: 'Flagged at the 30 June 2026 screen (reporting odds ratio lower bound above 1); under evaluation.', actions: [], from: 'register' },
]

export const SIGNALS_FORMAT = 'signal-lab/signals'
/** Reads a Signal Detection Lab signals file; returns its signals, or throws with a plain message. */
export function parseSignalsFile(text: string, p: Project): { signals: PSignal[]; warnings: string[] } {
  let j: Record<string, unknown>
  try { j = JSON.parse(text) } catch { throw new Error('This file is not JSON.') }
  if (j.format !== SIGNALS_FORMAT || !Array.isArray(j.signals)) throw new Error('This is not a signals file from the Signal Detection Lab (format signal-lab/signals).')
  const warnings: string[] = []
  const prod = j.product as { inn?: string } | undefined
  if (prod?.inn && prod.inn.toLowerCase() !== p.product.inn.toLowerCase()) warnings.push(`The file is for ${prod.inn}; this project is for ${p.product.inn}.`)
  if (j.dictionary && j.dictionary !== 'SMD 1.1') warnings.push(`The file uses ${String(j.dictionary)}; the planner uses SMD 1.1.`)
  // The two apps hold the same database: confirm each listed case is here, with the same term.
  const db = new Map(ostreviaCases().map((c) => [c.id, c]))
  const signals = (j.signals as Record<string, unknown>[]).filter((s) => typeof s.term === 'string' && typeof s.id === 'string').map((s): PSignal => {
    const v = s.validation as { decision?: 'validated' | 'not validated'; date?: string; reasons?: string[] } | null
    return {
      id: String(s.id), term: String(s.term), source: String(s.source ?? 'disproportionality'), detectedOn: String(s.detectedOn ?? ''),
      validatedOn: v?.date ?? null, decision: v?.decision ?? null, closedOn: (s.closedOn as string) ?? (v?.decision === 'not validated' ? v.date ?? null : null),
      outcome: v?.decision === 'not validated' ? 'not validated' : ((s.outcome as SignalOutcome) ?? null),
      evaluation: String(s.evaluation ?? '') || (v?.reasons?.length ? `Reasons: ${v.reasons.join('; ')}.` : ''), actions: Array.isArray(s.actions) ? (s.actions as string[]) : [], from: 'signal-lab',
      ...(Array.isArray(s.cases) ? { cases: (s.cases as unknown[]).map(String), casesFound: (s.cases as unknown[]).filter((id) => db.get(String(id))?.pt === s.term).length } : {}),
    }
  })
  for (const s of signals) if (s.cases && s.casesFound !== s.cases.length) warnings.push(`"${s.term}": ${s.cases.length - (s.casesFound ?? 0)} of its ${s.cases.length} case(s) are not in this database with that term.`)
  return { signals, warnings }
}

/** Signals that belong in a PBRER: detected by the DLP and not closed before the interval began. */
export const signalsIn = (all: PSignal[], start: string, dlp: string) => all.filter((s) => s.detectedOn && s.detectedOn <= dlp && (!s.closedOn || s.closedOn >= start))
export const signalStatus = (s: PSignal, dlp: string) => (s.closedOn && s.closedOn <= dlp ? 'closed' : 'ongoing')

// ---- risks and the RMP --------------------------------------------------------------------------

export type RiskCategory = 'important identified risk' | 'important potential risk' | 'missing information' | 'not important'
export interface Risk { id: string; name: string; history: { from: string; category: RiskCategory; note: string }[]; rmpPart: string; measures: string; signalId?: string }
export const OSTREVIA_RISKS: Risk[] = [
  { id: 'R1', name: 'Serious infections, including herpes zoster', history: [{ from: '2023-03-14', category: 'important identified risk', note: 'At approval.' }], rmpPart: 'Part II SVII; Part V', measures: 'SmPC 4.3, 4.4 and 4.8; package leaflet.' },
  { id: 'R2', name: 'Venous thromboembolism', history: [{ from: '2023-03-14', category: 'important potential risk', note: 'At approval (class concern).' }, { from: '2026-02-20', category: 'important identified risk', note: 'Signal SIG-OST-VTE closed.' }], rmpPart: 'Part II SVII; Part V', measures: 'SmPC 4.4 warning proposed; package leaflet.', signalId: 'SIG-OST-VTE' },
  { id: 'R3', name: 'Malignancy', history: [{ from: '2023-03-14', category: 'important potential risk', note: 'At approval (class concern).' }], rmpPart: 'Part II SVII; Part III (PASS)', measures: 'SmPC 4.4; post-authorisation safety study HRP-PASS-01.' },
  { id: 'R4', name: 'Major adverse cardiovascular events', history: [{ from: '2023-03-14', category: 'important potential risk', note: 'At approval (class concern).' }], rmpPart: 'Part II SVII; Part III (PASS)', measures: 'SmPC 4.4; HRP-PASS-01.' },
  { id: 'R5', name: 'Use in pregnancy', history: [{ from: '2023-03-14', category: 'missing information', note: 'At approval.' }], rmpPart: 'Part II SVII', measures: 'SmPC 4.6; pregnancy follow-up form.' },
  { id: 'R6', name: 'Long-term safety beyond 2 years', history: [{ from: '2023-03-14', category: 'missing information', note: 'At approval.' }], rmpPart: 'Part II SVII; Part III', measures: 'Long-term extension of VERDANT-1 and VERDANT-2.' },
]
export const categoryAt = (r: Risk, date: string) => [...r.history].filter((h) => h.from <= date).sort((a, b) => a.from.localeCompare(b.from)).pop()?.category ?? null
const important = (c: string | null) => c === 'important identified risk' || c === 'important potential risk'
/** Risks that became important (or changed category) during the interval. */
export const newImportant = (risks: Risk[], start: string, dlp: string) => risks.filter((r) => r.history.some((h) => h.from > start && h.from <= dlp && important(h.category)))

export interface RmpItem { safetySpec: boolean; pvPlan: boolean; measures: string; regulatorAction: '' | 'RMP update submitted with the PSUR' | 'RMP update by variation' | 'no RMP change needed' }
export const REGULATOR_ACTIONS: RmpItem['regulatorAction'][] = ['RMP update submitted with the PSUR', 'RMP update by variation', 'no RMP change needed']

// ---- trials -------------------------------------------------------------------------------

export interface StudyExposureRow { study: string; phase: string; population: string; period: string; lumiravostat: number; comparator: number }
/** Subjects exposed by the data lock point (app-made; completed studies count in full, ongoing ones by enrolment). */
export function studyExposure(dlp: string): StudyExposureRow[] {
  const rows: (StudyExposureRow & { done: string; pace?: [string, number, string, number] })[] = [
    { study: 'HRP-101', phase: '1', population: 'Healthy adults', period: '2018–2019', lumiravostat: 48, comparator: 12, done: '2019-03-01' },
    { study: 'HRP-102', phase: '1b', population: 'Adults with hand eczema', period: '2019–2020', lumiravostat: 64, comparator: 16, done: '2020-06-30' },
    { study: 'HRP-103', phase: '1', population: 'Drug interaction, healthy adults', period: '2020', lumiravostat: 36, comparator: 0, done: '2020-11-30' },
    { study: 'HRP-201', phase: '2', population: 'Adults with chronic hand eczema', period: '2021–2022', lumiravostat: 180, comparator: 60, done: '2022-09-30' },
    { study: 'VERDANT-1/2 (pivotal)', phase: '3', population: 'Adults with chronic hand eczema', period: '2021–2022', lumiravostat: 432, comparator: 216, done: '2022-08-31' },
    { study: 'HRP-301 (VERDANT-1 extension)', phase: '3', population: 'Adolescents and adults', period: '2024 onwards', lumiravostat: 0, comparator: 0, done: '9999-12-31', pace: ['2024-09-01', 0, '2026-09-01', 300] },
  ]
  return rows.filter((r) => (r.pace ? r.pace[0] <= dlp : true)).map((r) => {
    if (!r.pace) return r
    const [a, , b, n] = r.pace, f = Math.max(0, Math.min(1, (Date.parse(dlp) - Date.parse(a)) / (Date.parse(b) - Date.parse(a))))
    return { ...r, lumiravostat: Math.round(n * f * 0.75), comparator: Math.round(n * f * 0.25) }
  }).map(({ study, phase, population, period, lumiravostat, comparator }) => ({ study, phase, population, period, lumiravostat, comparator }))
}

export interface SaeRow { soc: string; pt: string; lumiravostat: number; comparator: number }
/** Cumulative serious adverse events from trials (E2C(R2) 6.2): completed studies (app-made) plus the HRP-301 cases in the database. */
export function studySaes(dlp: string): SaeRow[] {
  const base: [string, number, number, string][] = [['Pneumonia', 3, 1, '2022-09-30'], ['Herpes zoster', 4, 0, '2022-09-30'], ['Cellulitis', 2, 1, '2022-09-30'], ['Liver enzymes raised', 2, 0, '2022-09-30'], ['Pulmonary embolism', 1, 0, '2022-08-31'], ['Fall', 0, 1, '2020-06-30'], ['Chest pain', 1, 1, '2022-08-31']]
  const m = new Map<string, SaeRow>()
  for (const [pt, a, c, d] of base) if (d <= dlp) m.set(pt, { soc: codeTerm(pt)?.soc ?? 'Unclassified', pt, lumiravostat: a, comparator: c })
  for (const c of ostreviaCases().filter((x) => x.source === 'study' && x.received <= dlp)) {
    const r = m.get(c.pt) ?? { soc: c.soc, pt: c.pt, lumiravostat: 0, comparator: 0 }
    if (/placebo/i.test(c.arm ?? '')) r.comparator++; else r.lumiravostat++
    m.set(c.pt, r)
  }
  return [...m.values()].sort((a, b) => a.soc.localeCompare(b.soc) || a.pt.localeCompare(b.pt))
}

// ---- literature ------------------------------------------------------------------------------

export interface Paper { id: string; ref: string; date: string; finding: string; relevant: boolean; why: string }
export const LITERATURE: Paper[] = [
  { id: 'L1', date: '2025-04-02', ref: 'Marsh K, Oduya P. Real-world persistence with oral STRK1 inhibitors in hand eczema. J Fict Dermatol. 2025;18:44-51.', finding: 'Persistence at 12 months of 61%; no safety data.', relevant: false, why: 'No safety information.' },
  { id: 'L2', date: '2025-05-19', ref: 'Hale R, et al. Venous thromboembolism in patients treated with lumiravostat: a case series. Fict Thromb Rep. 2025;9:112-6.', finding: 'Four cases of pulmonary embolism within 6 months of starting lumiravostat 25 mg.', relevant: true, why: 'New safety information on an important potential risk.' },
  { id: 'L3', date: '2025-06-30', ref: 'Ibarra S. Topical treatments for chronic hand eczema: a review. Fict Rev Skin. 2025;31:201-14.', finding: 'Review of topical therapy; lumiravostat mentioned in passing.', relevant: false, why: 'No new safety information.' },
  { id: 'L4', date: '2025-08-21', ref: 'Novak T, Lindqvist A. Herpes zoster incidence with STRK1 inhibition: pooled analysis. Fict J Infect. 2025;40:77-85.', finding: 'Incidence of 3.4 per 100 patient-years, as in the label; no disseminated cases.', relevant: false, why: 'Confirms the known, listed frequency.' },
  { id: 'L5', date: '2025-10-08', ref: 'Chen W, et al. Lumiravostat exposure in pregnancy: three cases. Fict Obstet Med. 2025;12:301-3.', finding: 'Three exposed pregnancies, two live births without anomaly, one ongoing.', relevant: true, why: 'Information on missing information (use in pregnancy).' },
  { id: 'L6', date: '2025-12-12', ref: 'Rao P, Mehta S. Cost-effectiveness of oral therapy for chronic hand eczema in India. Fict Health Econ. 2025;7:55-63.', finding: 'Economic model; no safety data.', relevant: false, why: 'No safety information.' },
  { id: 'L7', date: '2026-01-27', ref: 'Okafor-Lind T. Lipid changes with STRK1 inhibitors. Fict Cardiometab. 2026;4:10-18.', finding: 'Mean LDL cholesterol rose 8% at week 16, reversible on stopping.', relevant: true, why: 'Bears on an important potential risk (cardiovascular events).' },
  { id: 'L8', date: '2026-02-25', ref: 'Duval M. Acne with oral STRK1 inhibitors: a dermatologist\'s view. Fict Skin Lett. 2026;22:9-11.', finding: 'Opinion piece; acne is mild and listed.', relevant: false, why: 'No new information on a listed reaction.' },
  { id: 'L9', date: '2026-05-04', ref: 'Abara N, et al. Myocardial infarction in a patient on lumiravostat. Fict Case Rep Cardiol. 2026;15:88.', finding: 'One case report.', relevant: true, why: 'Relevant, but published after the 13 March 2026 DLP: belongs to the next report or late-breaking information.' },
]
export const literatureIn = (start: string, dlp: string) => LITERATURE.filter((l) => l.date >= start && l.date <= dlp)

// ---- benefits and the effects table -----------------------------------------------------------

export interface Evidence { id: string; kind: 'favourable' | 'unfavourable'; effect: string; value: string; source: string }
export const EVIDENCE: Evidence[] = [
  { id: 'F1', kind: 'favourable', effect: 'IGA-CHE 0 or 1 with a 2-grade improvement at week 16', value: '36% to 48% on Ostrevia vs 13% to 15% on placebo', source: 'VERDANT-1 and VERDANT-2, 648 patients (SmPC 5.1)' },
  { id: 'F2', kind: 'favourable', effect: 'HECSI-75 at week 16 (25 mg)', value: '52% vs 20% on placebo', source: 'VERDANT-1 and VERDANT-2 pooled (app-made)' },
  { id: 'F3', kind: 'favourable', effect: 'Itch NRS improvement of 4 points or more at week 16 (25 mg)', value: '47% vs 18% on placebo', source: 'VERDANT-1 and VERDANT-2 pooled (app-made)' },
  { id: 'F4', kind: 'favourable', effect: 'Response maintained at week 52', value: '71% of week-16 responders', source: 'Long-term extension (app-made)' },
  { id: 'U1', kind: 'unfavourable', effect: 'Serious infections', value: '2.1 vs 1.0 per 100 patient-years', source: 'Pooled placebo-controlled trials (app-made)' },
  { id: 'U2', kind: 'unfavourable', effect: 'Herpes zoster', value: '3.4 vs 0.8 per 100 patient-years', source: 'Pooled trials; Novak 2025' },
  { id: 'U3', kind: 'unfavourable', effect: 'Venous thromboembolism', value: '0.5 vs 0.1 per 100 patient-years', source: 'Pooled trials and post-marketing (signal SIG-OST-VTE)' },
  { id: 'U4', kind: 'unfavourable', effect: 'Major adverse cardiovascular events', value: '0.4 vs 0.3 per 100 patient-years', source: 'Pooled trials (app-made)' },
  { id: 'U5', kind: 'unfavourable', effect: 'Acne', value: '8% vs 2%', source: 'Pooled trials (app-made)' },
]
export const METHODS = ['EMA effects table', 'FDA Benefit-Risk Framework', 'PrOACT-URL', 'BRAT'] as const
export type Method = (typeof METHODS)[number]
export interface EffectRow { id: string; evidenceId: string | null; kind: 'favourable' | 'unfavourable'; effect: string; value: string; uncertainty: string; importance: 'high' | 'medium' | 'low' }
export interface BenefitRisk { method: Method | ''; effects: EffectRow[] }
export const ALTERNATIVES = ['topical corticosteroid', 'alitretinoin', 'phototherapy', 'topical calcineurin', 'ciclosporin', 'methotrexate', 'emollient']

// ---- PBRER pieces kept in the draft -----------------------------------------------------------

export interface PbrerPart {
  region: Region; refVersion: string | null; signals: PSignal[]; risks: Risk[]; studyExposure: StudyExposureRow[]; studySaes: SaeRow[]
  literature: Record<string, boolean>; br: BenefitRisk; rmp: Record<string, RmpItem>; handoffs: { labelling?: string; rsi?: string; variation?: string }
}

export function pbrerPart(p: Project, region: Region, start: string, dlp: string): PbrerPart {
  return {
    region, refVersion: inForce(p.refs, 'CCDS', region, start)?.version ?? null,
    signals: signalsIn(p.signals ?? OSTREVIA_SIGNALS, start, dlp), risks: (p.risks ?? OSTREVIA_RISKS).map((r) => ({ ...r, history: [...r.history] })),
    studyExposure: studyExposure(dlp), studySaes: studySaes(dlp), literature: {}, br: { method: '', effects: [] }, rmp: {}, handoffs: {},
  }
}

export const usIcsrs = (start: string, dlp: string) => ostreviaCases().filter((c) => postMarketing(c) && !c.dupOf && c.country === 'US' && c.received >= start && c.received <= dlp)

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const table = (caption: string, head: string[], rows: (string | number)[][], note = '') => `<table><caption>${esc(caption)}</caption><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v) => `<td>${esc(String(v))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}">None.</td></tr>`}</tbody></table>${note ? `<p class="cap">${esc(note)}</p>` : ''}`

/** The PBRER-only fields for live text. */
export function pbrerFields(x: PbrerPart, p: Project, start: string, dlp: string): Record<string, string> {
  const changes = p.refs.filter((r) => r.kind === 'CCDS' && (r.effective[x.region] ?? r.effective.ALL ?? '') > start && (r.effective[x.region] ?? r.effective.ALL ?? '') <= dlp)
  const usLabel = (d: string) => inForce(p.refs, 'US label', 'US', d)?.version ?? '[none]'
  const usChanges = p.refs.filter((r) => r.kind === 'US label' && (r.effective.US ?? '') > start && (r.effective.US ?? '') <= dlp)
  const lit = literatureIn(start, dlp)
  return {
    ibd: long(p.dates.ibd), formulations: p.product.formulations, indication: p.product.indication, refVersion: x.refVersion ?? '[none]',
    refChanges: changes.length ? `During the interval the CCDS changed: ${changes.map((c) => `CCDS ${c.version} took effect on ${long(c.effective[x.region] ?? c.effective.ALL ?? '')} (${c.note.replace(/\.$/, '')})`).join('; ')}.` : 'The CCDS did not change during the interval.',
    brMethod: x.br.method || '[method not chosen]',
    literatureScreened: String(lit.length), literatureIncluded: String(lit.filter((l) => x.literature[l.id]).length),
    usIcsrs: String(usIcsrs(start, dlp).length),
    usLabelChanges: usChanges.length ? usChanges.map((c) => `${c.version} (${long(c.effective.US ?? '')}): ${c.note}`).join('; ') : 'none.',
    usLabelAtDlp: usLabel(dlp),
  }
}

/** The PBRER-only tables. */
export function pbrerTable(k: string, x: PbrerPart, start: string, dlp: string): string | null {
  switch (k) {
    case 'signals': return table('Signals new, ongoing or closed in the interval', ['Signal', 'Term', 'Source', 'Detected', 'Validated', 'Status at the DLP', 'Closed', 'Outcome', 'Actions'],
      x.signals.map((s) => [s.id, s.term, s.source, s.detectedOn, s.validatedOn ?? '—', signalStatus(s, dlp), s.closedOn && s.closedOn <= dlp ? s.closedOn : '—', s.outcome ?? 'under evaluation', s.actions.join('; ') || '—']), 'Signals detected after the DLP are not shown; describe them in section 14 if they bear on the benefit-risk balance.')
    case 'risks': return table('Safety concerns at the start of the interval', ['Safety concern', 'Category at the start', 'Category at the DLP', 'RMP', 'Measures'],
      x.risks.map((r) => [r.name, categoryAt(r, start) ?? '—', categoryAt(r, dlp) ?? '—', r.rmpPart, r.measures]))
    case 'rmp': return table('Summary of safety concerns at the DLP', ['Category', 'Safety concern'], x.risks.map((r) => [categoryAt(r, dlp) ?? '—', r.name]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))))
    case 'studyExposure': { const t = x.studyExposure.reduce((s, r) => s + r.lumiravostat, 0); return table('Subjects exposed in the clinical development programme', ['Study', 'Phase', 'Population', 'Period', 'Lumiravostat', 'Comparator'], [...x.studyExposure.map((r) => [r.study, r.phase, r.population, r.period, r.lumiravostat, r.comparator]), ['Total', '', '', '', t, x.studyExposure.reduce((s, r) => s + r.comparator, 0)]]) }
    case 'studySaes': return table('Cumulative serious adverse events from clinical trials, by SOC and PT', ['SOC', 'PT', 'Lumiravostat', 'Comparator'], [...x.studySaes.map((r) => [r.soc, r.pt, r.lumiravostat, r.comparator]), ['Total', '', x.studySaes.reduce((s, r) => s + r.lumiravostat, 0), x.studySaes.reduce((s, r) => s + r.comparator, 0)]])
    case 'literature': return table('Publications with new and significant safety information', ['Reference', 'Finding'], literatureIn(start, dlp).filter((l) => x.literature[l.id]).map((l) => [l.ref, l.finding]), `${literatureIn(start, dlp).length} publications screened in the interval.`)
    case 'benefits': return table('Important baseline efficacy information', ['Effect', 'Result', 'Source'], EVIDENCE.filter((e) => e.kind === 'favourable').map((e) => [e.effect, e.value, e.source]))
    case 'effects': return table(`Effects table${x.br.method ? ` (${x.br.method})` : ''}`, ['Effect', 'Favourable or unfavourable', 'Result', 'Uncertainty', 'Importance'], x.br.effects.map((e) => [e.effect, e.kind, e.value, e.uncertainty || '—', e.importance]))
    case 'usIcsrs': return table('US ICSRs received in the interval', ['Case', 'Received', 'PT', 'Serious', 'Outcome'], usIcsrs(start, dlp).map((c) => [c.id, c.received, c.pt, c.serious ? 'Yes' : 'No', c.outcome]))
    default: return null
  }
}

/** PBRER facts from the data. */
export function pbrerSourceExtra(x: PbrerPart) {
  return { trialSubjects: x.studyExposure.reduce((s, r) => s + r.lumiravostat, 0), studySaesCumulative: x.studySaes.reduce((s, r) => s + r.lumiravostat + r.comparator, 0), signalsInterval: x.signals.length }
}

// ---- rules -----------------------------------------------------------------------------------

export interface PFinding { rule: string; severity: 'high' | 'medium' | 'low'; section?: string; source?: string; message: string }
export const PBRER_RULES = [
  { id: 'REF-01', severity: 'high', text: 'The PBRER uses the CCDS version in force at the start of the interval', source: 'E2C(R2) 4' },
  { id: 'REF-03', severity: 'medium', text: 'Changes to the reference document during the interval are listed in section 4', source: 'E2C(R2) 4' },
  { id: 'CON-03', severity: 'high', text: 'A signal closed as a risk appears in the risk evaluation and, if important, in the RMP checklist', source: 'E2C(R2) 16; GVP V' },
  { id: 'CON-04', severity: 'medium', text: 'The benefit-risk conclusion names a method and rests on the effects table', source: 'E2C(R2) 18' },
  { id: 'CON-05', severity: 'medium', text: 'A new important risk produces a proposed label or RSI action and its hand-off', source: 'GVP VII; E2F' },
] as const

export function checkPbrer(x: PbrerPart, p: Project, start: string, dlp: string, text: (id: string) => string): PFinding[] {
  const out: PFinding[] = []
  const want = inForce(p.refs, 'CCDS', x.region, start)?.version ?? null
  if (x.refVersion !== want) out.push({ rule: 'REF-01', severity: 'high', section: 's4', message: `The report uses CCDS ${x.refVersion ?? '[none]'}; the CCDS in force at the start of the interval (${start}) is ${want ?? 'none'}.` })
  for (const c of p.refs.filter((r) => r.kind === 'CCDS' && (r.effective[x.region] ?? r.effective.ALL ?? '') > start && (r.effective[x.region] ?? r.effective.ALL ?? '') <= dlp))
    if (!new RegExp(`\\b${c.version.replace('.', '\\.')}\\b`).test(text('s4'))) out.push({ rule: 'REF-03', severity: 'medium', section: 's4', message: `CCDS ${c.version} took effect during the interval (${c.effective[x.region] ?? c.effective.ALL}) but section 4 does not describe it.` })
  const s16 = text('s16').toLowerCase()
  for (const s of x.signals) {
    if (!(s.closedOn && s.closedOn <= dlp) || !s.outcome || !['important identified risk', 'important potential risk', 'identified risk, not important'].includes(s.outcome)) continue
    const risk = x.risks.find((r) => r.signalId === s.id)
    if (!risk) { out.push({ rule: 'CON-03', severity: 'high', section: 's16', message: `Signal ${s.id} (${s.term}) closed as ${s.outcome}, but no risk in the register is linked to it.` }); continue }
    if (categoryAt(risk, dlp) !== (s.outcome === 'identified risk, not important' ? 'not important' : s.outcome)) out.push({ rule: 'CON-03', severity: 'high', section: 's16', message: `Signal ${s.id} closed as ${s.outcome}, but "${risk.name}" is "${categoryAt(risk, dlp)}" at the DLP.` })
    const words = [s.term, risk.name].map((w) => w.toLowerCase())
    if (!words.some((w) => s16.includes(w)) && !s16.includes(s.id.toLowerCase())) out.push({ rule: 'CON-03', severity: 'high', section: 's16', message: `Section 16 does not evaluate signal ${s.id} (${s.term}) or the risk it became ("${risk.name}").` })
    if (important(s.outcome)) {
      const it = x.rmp[risk.id]
      if (!it || !it.safetySpec || !it.regulatorAction) out.push({ rule: 'CON-03', severity: 'high', source: 'RMP checklist', message: `"${risk.name}" became an ${s.outcome}: the RMP checklist needs the safety specification updated and the regulator action.` })
      else if (!it.measures.trim()) out.push({ rule: 'CON-03', severity: 'high', source: 'RMP checklist', message: `"${risk.name}": the RMP checklist names no risk minimisation measures.` })
    }
  }
  const s18 = text('s18')
  const fav = x.br.effects.filter((e) => e.kind === 'favourable'), unf = x.br.effects.filter((e) => e.kind === 'unfavourable')
  if (!x.br.method) out.push({ rule: 'CON-04', severity: 'medium', section: 's18', message: 'The benefit-risk analysis names no method (EMA effects table, FDA Benefit-Risk Framework, PrOACT-URL or BRAT).' })
  if (fav.length < 2 || unf.length < 2) out.push({ rule: 'CON-04', severity: 'medium', section: 's18', message: `The effects table has ${fav.length} favourable and ${unf.length} unfavourable effects; it needs at least two of each.` })
  const conclusion = s18.split('18.2').slice(1).join(' ').replace(/\[[^\]]*\]/g, ' ').toLowerCase()
  if (x.br.effects.length && (!fav.some((e) => names(conclusion, e.effect)) || !unf.some((e) => names(conclusion, e.effect)))) out.push({ rule: 'CON-04', severity: 'medium', section: 's18', message: 'The conclusion in 18.2 does not weigh a favourable and an unfavourable effect from the effects table by name.' })
  if (!/\b(favourable|positive|negative|unfavourable)\b/.test(conclusion.replace(/favourable or unfavourable/g, ''))) out.push({ rule: 'CON-04', severity: 'medium', section: 's18', message: 'The conclusion does not state the balance (favourable, positive, unfavourable or negative).' })
  for (const r of newImportant(x.risks, start, dlp)) {
    if (!x.handoffs.labelling && !/ccds/i.test(text('s19'))) out.push({ rule: 'CON-05', severity: 'medium', section: 's19', message: `"${r.name}" became important in the interval: propose the CCDS or label change in section 19 and export the labelling signal for the Labelling Workbench.` })
    else if (!x.handoffs.labelling) out.push({ rule: 'CON-05', severity: 'medium', source: 'hand-offs', message: `"${r.name}": the label proposal has no hand-off yet; export the labelling signal file.` })
    if (p.dates.trialsEnd && p.dates.trialsEnd >= dlp && !x.handoffs.rsi) out.push({ rule: 'CON-05', severity: 'medium', source: 'hand-offs', message: `"${r.name}": trials are ongoing, so the RSI may need to change too; export the RSI change for the Protocol Builder's IB module.` })
  }
  return out
}
/** The first words of an effect name, for matching in prose ("Venous thromboembolism", "IGA-CHE"). */
export const key = (effect: string) => effect.toLowerCase().split(/[ (,]/).filter(Boolean).slice(0, 2).join(' ')
/** Whether prose names an effect: its first two words, or a distinctive first word ("IGA-CHE", "Acne"). */
export const names = (text: string, effect: string) => {
  const w = effect.toLowerCase().split(/[ (,]/).filter(Boolean)
  return text.includes(w.slice(0, 2).join(' ')) || (w[0].length >= 4 && !['serious', 'response', 'major', 'itch'].includes(w[0]) && text.includes(w[0]))
}

// ---- hand-off files --------------------------------------------------------------------------

export function labellingSignalFile(p: Project, risk: Risk, wording: string, validatedOn: string, evidence: string) {
  return { kind: 'pv-app/labelling-signal', schema: 1, app: { name: 'Aggregate Report Planner', author: 'Khan Gulrez Shagufa Fazal Ahmed' }, notice: 'Training only. Fictional products and cases.', product: { inn: p.product.inn }, signal: { title: risk.name, kind: 'warning', validatedOn, proposedWording: wording, evidence, markets: ['US', 'EU', 'IN'] } }
}
/** For the Variations Classifier (Labelling page): the proposed CCDS warning, to classify region by region. */
export function safetyVariationFile(p: Project, risk: Risk, wording: string, report: string, dlp: string, ccdsVersion: string, who: { userId: string; classId: string | null }) {
  return { format: 'aggregate/safety-variation', schema: 1, exportedUtc: new Date().toISOString(), ...who, app: { name: 'Aggregate Report Planner', author: 'Khan Gulrez Shagufa Fazal Ahmed' }, notice: 'Training only. Fictional products.', product: { inn: p.product.inn, brand: p.product.brand }, regions: ['us', 'eu', 'in'], foundIn: { report, dataLockPoint: dlp }, change: { kind: 'warning', risk: risk.name, category: categoryAt(risk, dlp), wording, ccdsVersion, date: new Date().toISOString().slice(0, 10) } }
}
export function rsiChangeFile(p: Project, risk: Risk, dlp: string, who: { userId: string; classId: string | null }) {
  return { format: 'aggregate/rsi-change', schema: 1, exportedUtc: new Date().toISOString(), ...who, app: { name: 'Aggregate Report Planner', author: 'Khan Gulrez Shagufa Fazal Ahmed' }, notice: 'Training only. Fictional products.', product: { inn: p.product.inn, brand: p.product.brand }, foundIn: { report: 'PBRER', dataLockPoint: dlp }, change: { term: risk.name, category: categoryAt(risk, dlp), proposal: 'Review the RSI at the next annual IB update: consider adding the reaction if trial data meet the RSI criteria.' } }
}

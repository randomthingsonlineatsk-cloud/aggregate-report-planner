// Ostrevia's safety database: the post-marketing cases the Signal Detection Lab screens (same seed,
// same case IDs), plus the HRP-301 serious adverse event cases the Pharmacovigilance Detective and
// the PV Intake Console hold. Listedness is judged against a reference document version; a US
// 15-day Alert report is a serious and unexpected case from a spontaneous or literature source.
// Every case is fictional; terms come from the Study Medical Dictionary (SMD 1.1), not MedDRA.
import { casesUntil, LAST_DLP, type Case as BaseCase } from './pvdb'
import { codeTerm, SMD_VERSION } from './smd'
import { inForce, type RefDoc, type RefKind, type Region, type CoreRegion } from './project'
import { addDays, daysBetween, today } from './dates'

export const DICTIONARY = `SMD ${SMD_VERSION}`
/** The fixed part of the database ends here; every answer key lies on or before it. */
export const FROZEN_END = LAST_DLP
const LIMIT = '2035-12-31'
let clock: string | null = null
/** For tests and demonstrations: pretend today is another date (null = the real date). */
export function setToday(d: string | null) { clock = d }
/**
 * The database grows by itself: it holds cases received up to the last day of the previous month,
 * worked out from today's date each time the app opens. It never goes back before the fixed end.
 */
export function dataEnd(now = clock ?? today()): string {
  const [y, m] = now.split('-').map(Number)
  const end = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10)
  return end < FROZEN_END ? FROZEN_END : end > LIMIT ? LIMIT : end
}

export type Special = 'pregnancy' | 'overdose' | 'medication error' | 'lack of effect' | 'off-label use'
export interface SafetyCase extends Omit<BaseCase, 'source'> {
  source: 'spontaneous' | 'literature' | 'solicited' | 'study'
  special: Special[]
  study: string | null
  arm: string | null
  causality: 'related' | 'not related' | null
}

const h = (s: string) => { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) } return (x >>> 0) / 4294967296 }

function special(c: BaseCase): Special[] {
  const out: Special[] = []
  if (c.pt === 'Extra dose taken') out.push('overdose')
  if (c.pt === 'Missed dose') out.push('medication error')
  const r = h(c.id)
  if (r < 0.008 && c.sex === 'female') out.push('pregnancy')
  if (r > 0.975) out.push('lack of effect')
  if (r > 0.94 && r <= 0.975) out.push('off-label use')
  return out
}

const STUDY: SafetyCase[] = ([
  { id: 'HRP-2026-00141', pt: 'Herpes zoster', received: '2026-06-13', onset: '2026-06-12', arm: 'Lumiravostat 25 mg', causality: 'related', age: 58, sex: 'male', outcome: 'recovered', country: 'US' },
  { id: 'HRP-2026-00143', pt: 'Cellulitis', received: '2026-07-03', onset: '2026-06-29', arm: 'Lumiravostat 10 mg', causality: 'not related', age: 55, sex: 'female', outcome: 'recovered', country: 'EU' },
  { id: 'HRP-2026-00144', pt: 'Pneumonia', received: '2026-08-03', onset: '2026-08-02', arm: 'Placebo', causality: 'related', age: 51, sex: 'female', outcome: 'recovered', country: 'EU' },
  { id: 'HRP-2026-00900', pt: 'Wrist fracture', received: '2027-03-10', onset: '2026-06-27', arm: 'Lumiravostat 10 mg', causality: 'not related', age: 35, sex: 'male', outcome: 'recovered', country: 'IN' },
] as { id: string; pt: string; received: string; onset: string; arm: string; causality: 'related' | 'not related'; age: number; sex: string; outcome: string; country: string }[]).map((c): SafetyCase => ({
  ...c, productId: 'ostrevia', soc: codeTerm(c.pt)?.soc ?? 'Unclassified', reporter: 'healthcare professional' as const, source: 'study' as const, serious: true,
  tto: null, dechallenge: 'unknown' as const, rechallenge: 'unknown' as const, confounders: [], complete: true, dupOf: null, special: [], study: 'HRP-301', sex: c.sex as 'male' | 'female', outcome: c.outcome as 'recovered', country: c.country as 'US' | 'EU' | 'IN',
}))

const caches = new Map<string, SafetyCase[]>()
/** Ostrevia's cases received up to the data end (today's, unless another end is given). */
export function ostreviaCases(end = dataEnd()): SafetyCase[] {
  const hit = caches.get(end); if (hit) return hit
  const pm = casesUntil(end, ['ostrevia']).map((c): SafetyCase => ({ ...c, special: special(c), study: null, arm: null, causality: null }))
  const out = [...pm, ...STUDY.filter((c) => c.received <= end)].sort((a, b) => a.received.localeCompare(b.received) || a.id.localeCompare(b.id))
  caches.set(end, out)
  return out
}

/** Listed in a reference document (the version in force in a region on a date). */
export function listed(refs: RefDoc[], kind: RefKind, region: Region, date: string, pt: string) {
  return !!inForce(refs, kind, region, date)?.terms?.includes(pt)
}

/** A US 15-day Alert report: serious, not in the US labeling in force when received, from a spontaneous or literature source. */
export const isAlert = (refs: RefDoc[], c: SafetyCase) => c.serious && (c.source === 'spontaneous' || c.source === 'literature') && !listed(refs, 'US label', 'US', c.received, c.pt)

export const inInterval = (c: SafetyCase, from: string, to: string) => c.received >= from && c.received <= to
export const postMarketing = (c: SafetyCase) => c.source !== 'study'

// ---- tabulations ------------------------------------------------------------------------------

export interface Query { kind: string; from: string; to: string; cumulativeFrom: string; filters: string; dictionary: string }
export interface TabRow { soc: string; pt: string; intS: number; intN: number; cumS: number; cumN: number }
export interface Tabulation { title: string; query: Query; rows: TabRow[]; total: Omit<TabRow, 'soc' | 'pt'>; /** Column labels; a column without a label is not shown. */ columns?: { intS: string; intN?: string; cumS: string; cumN?: string } }

/** Post-marketing reactions by SOC and PT, interval and cumulative (E2C(R2) 6.3; the India PSUR and PADER use the same shape). */
export function tabulate(from: string, to: string, cumulativeFrom: string, filter: { region?: Region } = {}): Tabulation {
  const all = ostreviaCases().filter((c) => postMarketing(c) && !c.dupOf && (!filter.region || c.country === filter.region))
  const map = new Map<string, TabRow>()
  for (const c of all) {
    if (c.received < cumulativeFrom || c.received > to) continue
    const row = map.get(c.pt) ?? { soc: c.soc, pt: c.pt, intS: 0, intN: 0, cumS: 0, cumN: 0 }
    if (c.serious) row.cumS++; else row.cumN++
    if (c.received >= from) { if (c.serious) row.intS++; else row.intN++ }
    map.set(c.pt, row)
  }
  const rows = [...map.values()].sort((a, b) => a.soc.localeCompare(b.soc) || a.pt.localeCompare(b.pt))
  const total = rows.reduce((t, r) => ({ intS: t.intS + r.intS, intN: t.intN + r.intN, cumS: t.cumS + r.cumS, cumN: t.cumN + r.cumN }), { intS: 0, intN: 0, cumS: 0, cumN: 0 })
  return { title: `Post-marketing adverse reactions by SOC and PT${filter.region ? ` (${filter.region})` : ''}`, query: { kind: 'post-marketing reactions', from, to, cumulativeFrom, filters: `spontaneous, solicited and literature; duplicates removed${filter.region ? `; ${filter.region} only` : ''}`, dictionary: DICTIONARY }, rows, total }
}

export const socTotals = (t: Tabulation) => {
  const m = new Map<string, { intS: number; intN: number; cumS: number; cumN: number }>()
  for (const r of t.rows) { const x = m.get(r.soc) ?? { intS: 0, intN: 0, cumS: 0, cumN: 0 }; x.intS += r.intS; x.intN += r.intN; x.cumS += r.cumS; x.cumN += r.cumN; m.set(r.soc, x) }
  return m
}

// ---- exposure -------------------------------------------------------------------------------

export interface Formulation { id: string; label: string; strengthMg: number }
export const FORMULATIONS: Formulation[] = [{ id: '10', label: '10 mg tablet', strengthMg: 10 }, { id: '25', label: '25 mg tablet', strengthMg: 25 }]
/** Defined daily dose used for the exposure estimate (app-made: the mean daily dose in use, since the 10 and 25 mg doses are both used). */
export const DDD_MG = 15
export const LAUNCH: Record<CoreRegion, string> = { US: '2023-04-01', EU: '2023-07-01', IN: '2024-02-01' }

export interface SalesRow { quarter: string; start: string; end: string; region: Region; formulation: string; units: number }
const salesCaches = new Map<string, SalesRow[]>()
/** Fictional tablets sold per calendar quarter, region and strength, from launch to the quarter that holds the data end. */
export function sales(end = dataEnd()): SalesRow[] {
  const hit = salesCaches.get(end); if (hit) return hit
  const out: SalesRow[] = []
  const base: Record<CoreRegion, number> = { US: 210000, EU: 150000, IN: 60000 }
  for (let y = 2023; y <= Number(end.slice(0, 4)); y++) for (let q = 1; q <= 4; q++) {
    const start = `${y}-${String(3 * q - 2).padStart(2, '0')}-01`, end = addDays(q === 4 ? `${y + 1}-01-01` : `${y}-${String(3 * q + 1).padStart(2, '0')}-01`, -1)
    if (start > end) continue
    for (const region of ['US', 'EU', 'IN'] as CoreRegion[]) {
      if (end < LAUNCH[region]) continue
      const qs = Math.max(0, Math.round(daysBetween(LAUNCH[region], start) / 91))
      for (const f of FORMULATIONS) {
        const share = f.id === '10' ? 0.62 : 0.38
        const units = Math.round((base[region] * (1 + 0.55 * qs) * share * (0.94 + 0.12 * h(`${region}${y}${q}${f.id}`))) / 100) * 100
        out.push({ quarter: `${y}-Q${q}`, start, end, region, formulation: f.id, units })
      }
    }
  }
  salesCaches.set(end, out)
  return out
}

export interface ExposureLine { region: Region; formulation: string; strengthMg: number; units: number }
export interface Exposure { from: string; to: string; ddd: number; lines: ExposureLine[]; patientDays: number; patientYears: number; assumptions: string }

/** Units sold in a period (a quarter that is partly in the period counts pro rata by days), and patient-years = units × strength ÷ DDD ÷ 365.25. */
export function exposure(from: string, to: string, regions: Region[] = ['US', 'EU', 'IN'], ddd = DDD_MG): Exposure {
  const lines: ExposureLine[] = []
  for (const region of regions) for (const f of FORMULATIONS) {
    let units = 0
    for (const s of sales().filter((x) => x.region === region && x.formulation === f.id)) {
      const a = s.start > from ? s.start : from, b = s.end < to ? s.end : to
      if (a > b) continue
      units += (s.units * (daysBetween(a, b) + 1)) / (daysBetween(s.start, s.end) + 1)
    }
    lines.push({ region, formulation: f.label, strengthMg: f.strengthMg, units: Math.round(units) })
  }
  return finishExposure({ from, to, ddd, lines })
}

export function finishExposure(e: { from: string; to: string; ddd: number; lines: ExposureLine[] }): Exposure {
  const patientDays = e.lines.reduce((s, l) => s + (l.units * l.strengthMg) / e.ddd, 0)
  return { ...e, patientDays: Math.round(patientDays), patientYears: Math.round(patientDays / 365.25), assumptions: `DDD ${e.ddd} mg (the mean daily dose in use, app-made); one patient-year = 365.25 patient-days; sales spread evenly across each quarter.` }
}

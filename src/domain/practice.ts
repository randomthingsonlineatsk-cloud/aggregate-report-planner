// Free practice on trial safety cases from the other apps: the "csr-studio/safety-cases" file that
// Pharmacovigilance Detective (Trial cases tab), the PV Intake & Triage Console (Study cases) and the
// CSR & Narrative Studio export. The learner decides, case by case, whether it belongs in the DSUR's
// interval line listing of serious adverse reactions and which expedited clock would apply if it
// were unexpected. Practice only: it is not a mission and does not count towards the certificate.
import hrp from '../data/practice-hrp-301.json'
import glv from '../data/practice-glv-12-301.json'

export const PRACTICE_FORMAT = 'csr-studio/safety-cases'
export interface PracticeCase {
  caseId: string; subj: string; term: string; onset: string; end?: string; criteria: string[]; outcome: string
  causality: string; sponsorCausality?: string; action?: string; aware?: string; received: string; narrative?: string
}
export type Clock = 'not a SUSAR' | '7 days' | '15 days'
export interface Answer { listing?: boolean; clock?: Clock }
export interface Practice {
  format: 'aggregate-planner/practice'; userId: string; classId: string | null
  study: string; source: string; cases: PracticeCase[]; start: string; dlp: string; answers: Record<string, Answer>; checked: boolean
}

export const SAMPLES = [
  { id: 'hrp', label: 'HRP-301 (Ostrevia), 4 cases from Pharmacovigilance Detective', file: hrp },
  { id: 'glv', label: 'GLV-12-301 (Glyvantra), 7 cases from the CSR & Narrative Studio', file: glv },
]
export const CRITERIA: Record<string, string> = {
  AESDTH: 'death', AESLIFE: 'life-threatening', AESHOSP: 'hospitalisation', AESDISAB: 'disability', AESCONG: 'congenital anomaly', AESMIE: 'other medically important',
}
/** Causality is binary for expedited and periodic reporting ("reasonable possibility"). This app
 * counts NOT RELATED and UNLIKELY RELATED as not related, as many sponsors' mapping does. */
const NOT_RELATED = new Set(['NOT RELATED', 'UNLIKELY RELATED', 'UNRELATED'])
export const related = (c: string | undefined) => !!c && !NOT_RELATED.has(c.trim().toUpperCase())
/** The sponsor may not downgrade the investigator's assessment: related by either counts. */
export const isSar = (c: PracticeCase) => related(c.causality) || related(c.sponsorCausality)
export const inPeriod = (c: PracticeCase, start: string, dlp: string) => c.received >= start && c.received <= dlp
export const keyListing = (c: PracticeCase, p: Pick<Practice, 'start' | 'dlp'>) => isSar(c) && inPeriod(c, p.start, p.dlp)
export const keyClock = (c: PracticeCase): Clock => (!isSar(c) ? 'not a SUSAR' : c.criteria.some((x) => x === 'AESDTH' || x === 'AESLIFE') ? '7 days' : '15 days')

export function explain(c: PracticeCase, p: Pick<Practice, 'start' | 'dlp'>) {
  const sar = isSar(c)
  const who = `investigator: ${c.causality.toLowerCase()}${c.sponsorCausality ? `, sponsor: ${c.sponsorCausality.toLowerCase()}` : ''}`
  const listing = !sar ? `Not a serious adverse reaction (${who}), so it is not in the line listing; it still counts in the cumulative tabulation of serious adverse events.`
    : !inPeriod(c, p.start, p.dlp) ? `A serious adverse reaction (${who}), but received ${c.received}, outside the period ${p.start} to ${p.dlp}: it belongs to another DSUR's line listing.`
    : `A serious adverse reaction (${who}) received in the period: it goes in the interval line listing.`
  const clock = !sar ? 'Not related by either assessor, so not a SUSAR, whatever the RSI says.'
    : keyClock(c) === '7 days' ? 'Fatal or life-threatening: if unexpected against the RSI, a 7-day report (follow-up within 8 more days).'
    : 'Serious but neither fatal nor life-threatening: if unexpected against the RSI, a 15-day report.'
  return { listing, clock }
}

export function parsePractice(text: string, w: { userId: string; classId: string | null }): Practice {
  let j: { format?: string; study?: string; source?: string; cases?: unknown }
  try { j = JSON.parse(text) } catch { throw new Error('This file is not JSON.') }
  return fromFile(j, w)
}
export function fromFile(j: { format?: string; study?: string; source?: string; cases?: unknown }, w: { userId: string; classId: string | null }): Practice {
  if (j?.format !== PRACTICE_FORMAT || !Array.isArray(j.cases)) throw new Error('This is not a safety cases file (format csr-studio/safety-cases). Pharmacovigilance Detective exports one from its Trial cases tab.')
  const cases = (j.cases as Record<string, unknown>[]).filter((c) => c && typeof c.caseId === 'string' && typeof c.term === 'string' && typeof c.received === 'string').map((c) => ({
    caseId: String(c.caseId), subj: String(c.subj ?? ''), term: String(c.term), onset: String(c.onset ?? ''), end: c.end ? String(c.end) : undefined,
    criteria: Array.isArray(c.criteria) ? (c.criteria as string[]) : [], outcome: String(c.outcome ?? ''), causality: String(c.causality ?? ''),
    sponsorCausality: c.sponsorCausality ? String(c.sponsorCausality) : undefined, action: c.action ? String(c.action) : undefined,
    aware: c.aware ? String(c.aware) : undefined, received: String(c.received),
    narrative: String(c.narrative ?? (c.e2b as Record<string, string> | undefined)?.['H.1 case narrative'] ?? ''),
  }))
  if (!cases.length) throw new Error('The file has no cases with an ID, a term and a received date.')
  const years = cases.map((c) => c.received).sort()
  const y = years[years.length - 1].slice(0, 4)
  return { format: 'aggregate-planner/practice', ...w, study: String(j.study ?? 'Unnamed study'), source: String(j.source ?? ''), cases, start: `${Number(y) - 1}-11-01`, dlp: `${y}-10-31`, answers: {}, checked: false }
}

export function scorePractice(p: Practice) {
  let right = 0, total = 0
  for (const c of p.cases) {
    const a = p.answers[c.caseId] ?? {}
    total += 2
    if (a.listing === keyListing(c, p)) right++
    if (a.clock === keyClock(c)) right++
  }
  return { right, total, percent: total ? Math.round((100 * right) / total) : 0 }
}

/** Cases by term: how many, how many related, how many in the period. */
export function tabulate(p: Practice) {
  const m = new Map<string, { term: string; cases: number; sar: number; interval: number; fatal: number }>()
  for (const c of p.cases) {
    const r = m.get(c.term) ?? { term: c.term, cases: 0, sar: 0, interval: 0, fatal: 0 }
    r.cases++; if (isSar(c)) r.sar++; if (inPeriod(c, p.start, p.dlp)) r.interval++; if (c.criteria.includes('AESDTH')) r.fatal++
    m.set(c.term, r)
  }
  return [...m.values()].sort((a, b) => a.term.localeCompare(b.term))
}

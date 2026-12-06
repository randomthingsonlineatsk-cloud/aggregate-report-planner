// Development safety data for the DSUR. Glyvantra's GLV-12-301 subjects, adverse events and
// disposition come from the CSR & Narrative Studio's SDTM file (the same cases the TLF, SDTM and
// CSR apps hold); its earlier studies are summarised from the Protocol Builder's Glyvantra IB.
// Ostrevia's trials are the HRP programme (Protocol Builder, PV Detective). Everything is fictional.
import glv from '../data/glv301.json'
import { codeTerm } from './smd'
import { ostreviaCases } from './safety'
import { studyExposure } from './pbrer'

export type DevProductId = 'glyvantra' | 'ostrevia'
export interface Trial { id: string; phase: string; title: string; population: string; start: string; end: string | null; countries: string; blinded: boolean; drug: number; comparator: number }
export interface DevCase { id: string; study: string; subject: string; arm: string; blinded: boolean; pt: string; soc: string; onset: string; serious: boolean; related: boolean; outcome: string; death: boolean; withdrawn: boolean }
export interface Dropout { subject: string; study: string; arm: string; pt: string; date: string }

const socOf = (pt: string) => codeTerm(pt)?.soc ?? (pt === 'Hypoglycaemia' ? 'Metabolism and nutrition' : 'Unclassified')

// ---- Glyvantra ----------------------------------------------------------------------------------

type GlvSubject = [string, string, number, string, string, string, string | null, string | null, string | null]
type GlvAe = [string, string, string, string, string, string, string, string]
const G = glv as unknown as { subjects: GlvSubject[]; ae: GlvAe[]; ds: [string, string, string | null][] }
const arm = new Map(G.subjects.map((s) => [s[0], s[1]]))
/** GLV-12-301 stays blinded until database lock (after its last dose on 23 November 2026). */
const GLV301_UNBLINDED = '2026-12-15'

const GLV_TRIALS: Trial[] = [
  { id: 'GLV-12-101 to 105', phase: '1', title: 'Single and multiple ascending dose, food effect, drug interaction and QT studies', population: 'Healthy adults', start: '2021-11-01', end: '2023-03-31', countries: 'USA', blinded: false, drug: 90, comparator: 22 },
  { id: 'GLV-12-201', phase: '2', title: '12-week dose-ranging study (5, 10 and 20 mg)', population: 'Adults with type 2 diabetes on metformin', start: '2024-06-03', end: '2025-06-27', countries: 'USA, Germany, India', blinded: false, drug: 120, comparator: 40 },
  { id: 'GLV-12-301', phase: '3', title: '26-week placebo-controlled study of GLV-12 5 mg and 10 mg', population: 'Adults with type 2 diabetes on metformin', start: '2026-01-14', end: '2026-11-23', countries: 'USA, Japan, Germany, India, Brazil', blinded: true, drug: 0, comparator: 0 },
]
const GLV201_SAES: DevCase[] = [
  ['GLV-12-201-SAE-1', 'Fainting', 'GLV-12 20 mg', '2024-08-19', true], ['GLV-12-201-SAE-2', 'Fainting', 'GLV-12 20 mg', '2024-10-02', true],
  ['GLV-12-201-SAE-3', 'Hypoglycaemia', 'GLV-12 10 mg', '2024-11-05', true], ['GLV-12-201-SAE-4', 'Hypoglycaemia', 'GLV-12 20 mg', '2025-01-14', true],
  ['GLV-12-201-SAE-5', 'Pneumonia', 'Placebo', '2025-03-03', false],
].map(([id, pt, a, onset, rel]) => ({ id: id as string, study: 'GLV-12-201', subject: id as string, arm: a as string, blinded: false, pt: pt as string, soc: socOf(pt as string), onset: onset as string, serious: true, related: rel as boolean, outcome: 'recovered', death: false, withdrawn: false }))

function glvCases(): DevCase[] {
  const out = G.ae.map(([subject, pt, soc, ser, rel, outc, onset, acn], i): DevCase => ({
    id: `GLV-12-301-AE-${String(i + 1).padStart(3, '0')}`, study: 'GLV-12-301', subject, arm: arm.get(subject) ?? 'unknown', blinded: true, pt, soc, onset: onset.slice(0, 10),
    serious: ser === 'Y', related: rel === 'RELATED', outcome: outc.toLowerCase().replace('/resolved', ''), death: outc === 'FATAL', withdrawn: acn === 'DRUG WITHDRAWN',
  }))
  return [...GLV201_SAES, ...out]
}

// ---- Ostrevia ----------------------------------------------------------------------------------

function ostTrials(dlp: string): Trial[] {
  return studyExposure(dlp).map((r) => ({ id: r.study, phase: r.phase, title: r.population, population: r.population, start: r.period.slice(0, 4) + '-01-01', end: /onwards/.test(r.period) ? null : `${r.period.slice(-4)}-12-31`, countries: 'USA, EU, India', blinded: /HRP-301/.test(r.study), drug: r.lumiravostat, comparator: r.comparator }))
}
function ostCases(): DevCase[] {
  return ostreviaCases().filter((c) => c.source === 'study').map((c) => ({ id: c.id, study: c.study ?? 'HRP-301', subject: c.id, arm: c.arm ?? 'blinded', blinded: true, pt: c.pt, soc: c.soc, onset: c.onset ?? c.received, serious: c.serious, related: c.causality === 'related', outcome: c.outcome, death: c.outcome === 'fatal', withdrawn: false }))
}

// ---- common -----------------------------------------------------------------------------------

export const devProductOf = (code: string): DevProductId => (code === 'GLV-12' ? 'glyvantra' : 'ostrevia')

/** Trials with their status and subjects exposed at the DLP. */
export function trials(product: DevProductId, dlp: string): (Trial & { status: 'completed' | 'ongoing' | 'not started'; blindedNow: boolean; enrolled: number })[] {
  const list = product === 'glyvantra' ? GLV_TRIALS : ostTrials(dlp)
  return list.filter((t) => t.start <= dlp).map((t) => {
    const status = t.end && t.end <= dlp ? 'completed' : 'ongoing'
    if (product === 'glyvantra' && t.id === 'GLV-12-301') {
      const enrolled = G.subjects.filter((s) => s[6] && s[6].slice(0, 10) <= dlp).length
      return { ...t, status, blindedNow: dlp < GLV301_UNBLINDED, enrolled, drug: 0, comparator: 0 }
    }
    return { ...t, status, blindedNow: t.blinded && status === 'ongoing', enrolled: t.drug + t.comparator }
  })
}

export function devCases(product: DevProductId, upTo: string): DevCase[] {
  const all = product === 'glyvantra' ? glvCases() : ostCases()
  return all.filter((c) => c.onset <= upTo).map((c) => (c.study === 'GLV-12-301' && upTo < GLV301_UNBLINDED ? { ...c, arm: 'Blinded', blinded: true } : c))
}

/** Subjects who stopped the study because of an adverse event, from the disposition data. */
export function dropouts(product: DevProductId, start: string, dlp: string): Dropout[] {
  if (product !== 'glyvantra') return []
  return G.ds.filter(([, decod, date]) => decod === 'ADVERSE EVENT' && date && date >= start && date <= dlp).map(([subject, , date]) => {
    const ae = G.ae.find((a) => a[0] === subject && a[7] === 'DRUG WITHDRAWN')
    return { subject, study: 'GLV-12-301', arm: dlp < GLV301_UNBLINDED ? 'Blinded' : arm.get(subject) ?? '', pt: ae?.[1] ?? 'not recorded', date: date! }
  })
}

/** US IND annual report item: enrolment by age group, sex and race for each ongoing study (21 CFR 312.33(a)). */
export function demographics(product: DevProductId, dlp: string) {
  if (product !== 'glyvantra') return [] as { study: string; group: string; n: number }[]
  const subs = G.subjects.filter((s) => s[6] && s[6].slice(0, 10) <= dlp)
  const count = (f: (s: GlvSubject) => string) => Object.entries(subs.reduce<Record<string, number>>((m, s) => { const k = f(s); m[k] = (m[k] ?? 0) + 1; return m }, {})).sort()
  return [
    ...count((s) => (s[2] < 65 ? 'Age 18 to 64' : 'Age 65 and over')).map(([group, n]) => ({ study: 'GLV-12-301', group, n })),
    ...count((s) => (s[3] === 'M' ? 'Male' : 'Female')).map(([group, n]) => ({ study: 'GLV-12-301', group, n })),
    ...count((s) => s[4].toLowerCase().replace(/^\w/, (x) => x.toUpperCase())).map(([group, n]) => ({ study: 'GLV-12-301', group, n })),
  ]
}

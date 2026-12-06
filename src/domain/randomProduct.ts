// A new fictional product every time, for replaying the calendar mission: random birth dates and
// regions, its own (fictional) EURD entry, and one or two surprises: a US waiver with a gap to
// bridge, an EURD frequency change, an India extension, or Japan, Canada or Brazil. The planner's own
// calendar is the answer key. Practice only: it does not count towards the certificate.
import { addDays, addMonths, daysBetween, monthsOf } from './dates'
import { dueDays, generate, TYPE_LABEL, type ReportType } from './calendar'
import { freqLabel } from './eurd'
import { ostrevia, type GapOption, type Project } from './project'
import type { Result, Row } from './missions'

function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

const B1 = ['Ar', 'Bel', 'Cor', 'Dav', 'Fen', 'Gal', 'Hal', 'Ir', 'Jor', 'Kel', 'Lun', 'Mer', 'Nov', 'Pal', 'Quin', 'Ros', 'Sel', 'Tav', 'Ver', 'Xan', 'Zor']
const B2 = ['a', 'e', 'i', 'o']
const B3 = ['dra', 'nix', 'vel', 'tra', 'zia', 'mora', 'stel', 'quin']
const I1 = ['bra', 'cle', 'dro', 'fla', 'gre', 'ple', 'tro', 'vla', 'zen', 'mo', 'na', 'ri']
const I2 = ['vo', 'li', 'ta', 'po', 'xe', 'mu', 'ra', 'si']
const STEM: [string, string][] = [['stat', 'small molecule'], ['tinib', 'small molecule'], ['gliptin', 'small molecule'], ['mab', 'biological'], ['cept', 'biological']]
const HOLD1 = ['Kestrel', 'Ashvale', 'Harrowgate', 'Silverbeck', 'Lindqvist', 'Corran', 'Westmere', 'Brightholm']
const HOLD2 = ['Therapeutics', 'Pharma', 'Biosciences', 'Medicines']
const IND = ['moderate to severe plaque psoriasis in adults', 'type 2 diabetes in adults', 'chronic migraine prevention', 'relapsing multiple sclerosis', 'heart failure with reduced ejection fraction', 'rheumatoid arthritis']
const GAPS: GapOption[] = ['overlap', 'one-time PADER', 'extend']

export interface Scenario { seed: number; project: Project; brief: string[]; surprises: string[]; window: { from: string; to: string }; types: ReportType[] }

export function scenario(seed: number): Scenario {
  const r = rng(seed), pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)], int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1))
  const brand = pick(B1) + pick(B2) + pick(B3)
  const [stem, kind] = pick(STEM)
  const inn = pick(I1) + pick(I2) + stem
  const holder = `${pick(HOLD1)} ${pick(HOLD2)} (fictional)`
  const ibd = addDays(`${int(2025, 2027)}-01-01`, int(0, 364))
  const usFirst = r() < 0.6
  const us = usFirst ? ibd : addMonths(ibd, int(2, 9)), eu = usFirst ? addMonths(ibd, int(2, 10)) : ibd
  const india = r() < 0.6 ? addMonths(ibd, int(6, 18)) : ''
  const window = { from: `${Number(ibd.slice(0, 4)) + 1}-01-01`, to: `${Number(ibd.slice(0, 4)) + 3}-12-31` }
  const base = ostrevia({ userId: 'practice', classId: null })
  const p: Project = {
    ...base, product: { brand, inn, code: `PX-${seed % 1000}`, holder, type: kind as Project['product']['type'], formulations: kind === 'biological' ? 'solution for injection in a pre-filled pen' : 'film-coated tablets', indication: pick(IND) },
    dates: { ibd, usApproval: us, euApproval: eu, indiaApproval: india, dibd: '', indDate: '', trialsEnd: '' },
    window, eurdId: '', us: { application: kind === 'biological' ? 'BLA' : 'NDA', waiver: null }, dsur: { basis: 'DIBD', replacesIndAnnualReport: true, euTrials: false },
    india: { psurExtendedTo: null, tsrStart: null, tsrMonths: 0, tsrDueDays: 30 }, refs: [], overrides: {}, signals: [], risks: [],
    eurdCustom: { id: `px-${seed}`, substance: inn, products: `${brand} (fictional)`, procedure: `PSUSA/9${String(seed % 10000000).padStart(7, '0')}`, referenceDate: ibd, frequencyMonths: 6, amendment: null, note: 'New active substance: 6-monthly PSURs (fictional entry).' },
  }
  const surprises: string[] = []
  const pool = ['waiver', 'eurd', ...(india ? ['india'] : []), 'jp', 'ca', 'br']
  const chosen = new Set<string>(); while (chosen.size < int(1, 2)) chosen.add(pick(pool))
  for (const s of chosen) {
    if (s === 'waiver') {
      const firstDlp = addDays(addMonths(us, 12 * int(1, 2)), -1), gap = pick(GAPS)
      p.us.waiver = { granted: addMonths(firstDlp, -int(3, 8)), firstDlp, months: 12, gap }
      surprises.push(`FDA granted a waiver on ${p.us.waiver.granted}: PBRERs replace the ${p.us.application === 'BLA' ? 'PAERs (21 CFR 600.80)' : 'PADERs'}, every 12 months, the first with DLP ${firstDlp}; the gap option chosen is "${gap}".`)
    } else if (s === 'eurd') {
      const published = addMonths(window.from, int(3, 18)), months = pick([12, 36])
      p.eurdCustom = { ...p.eurdCustom!, amendment: { published, frequencyMonths: months, note: 'Frequency changed (fictional).' } }
      surprises.push(`The EURD list published on ${published} changes the PSUR frequency to ${freqLabel(months)} (it takes effect 6 months after publication).`)
    } else if (s === 'india') {
      p.india = { ...p.india, psurExtendedTo: addDays(addMonths(india, 72), -1) }
      surprises.push(`CDSCO extends the India PSURs to ${p.india.psurExtendedTo} (annual after the first 4 years).`)
    } else if (s === 'jp') {
      p.more = { ...p.more, jp: { approval: addMonths(ibd, int(8, 20)), reexamYears: 8, anchor: ibd } }
      surprises.push(`Japan approves it on ${p.more.jp!.approval} with an 8-year re-examination period; DLPs on the IBD.`)
    } else if (s === 'ca') {
      p.more = { ...p.more, ca: { firstSale: addMonths(ibd, int(4, 14)), anchor: ibd } }
      surprises.push(`It is first sold in Canada on ${p.more.ca!.firstSale}; annual summary reports on the IBD.`)
    } else {
      p.more = { ...p.more, br: { approval: addMonths(ibd, int(6, 16)), months: 12, firstDlp: addDays(addMonths(ibd, 12), -1) } }
      surprises.push(`Brazil approves it on ${p.more.br!.approval}; the ANVISA list sets annual RPBRs with DLPs on ${addDays(ibd, -1).slice(5)}.`)
    }
  }
  const key = keyOf({ project: p, window })
  const types = [...new Set(key.map((x) => x.type))]
  const brief = [
    `${brand} (${inn}), ${p.product.formulations}, ${holder}, for ${p.product.indication}. A new active substance; no clinical trials are running.`,
    `First approval anywhere: ${usFirst ? `United States, ${p.us.application}, ${us}` : `European Union, ${eu}`}. ${usFirst ? `EU approval: ${eu}.` : `US approval (${p.us.application}): ${us}.`}${india ? ` India approval: ${india}.` : ' Not approved in India.'}`,
    `EURD list entry ${p.eurdCustom!.procedure}: reference date ${ibd}, PSURs every 6 months.`,
    ...surprises,
    `List every report (${types.map((t) => TYPE_LABEL[t].split(' (')[0]).join(', ')}) whose data lock point falls between ${window.from} and ${window.to}, with its DLP and due date.`,
  ]
  return { seed, project: p, brief, surprises, window, types }
}

export const keyOf = (s: Pick<Scenario, 'project' | 'window'>) => generate(s.project).filter((r) => r.dlp >= s.window.from && r.dlp <= s.window.to)

export function gradeScenario(s: Scenario, rows: Row[]): Result {
  const key = keyOf(s), checks: Result['checks'] = []
  for (const t of s.types) {
    const k = key.filter((r) => r.type === t), mine = rows.filter((r) => r.type === t)
    const found = k.filter((r) => mine.some((m) => m.dlp === r.dlp)), dueOk = k.filter((r) => mine.some((m) => m.dlp === r.dlp && m.due === r.due))
    const extra = mine.filter((m) => !k.some((r) => r.dlp === m.dlp)).length
    checks.push({ label: `${TYPE_LABEL[t]}: ${found.length} of ${k.length} data lock points right`, ok: found.length === k.length, points: 0 })
    checks.push({ label: `${TYPE_LABEL[t]}: ${dueOk.length} of ${k.length} due dates right`, ok: dueOk.length === k.length, points: 0 })
    if (extra) checks.push({ label: `${TYPE_LABEL[t]}: ${extra} report(s) the product does not owe in the window`, ok: false, points: 0 })
  }
  const max = key.length * 3
  let score = 0
  for (const r of key) { const m = rows.find((x) => x.type === r.type && x.dlp === r.dlp); if (m) { score += 2; if (m.due === r.due) score += 1 } }
  score = Math.max(0, score - rows.filter((m) => !key.some((r) => r.type === m.type && r.dlp === m.dlp)).length)
  const percent = max ? Math.round((100 * score) / max) : 0
  const hints: string[] = []
  for (const t of s.types) {
    const rs = rows.filter((r) => r.type === t && r.dlp).sort((a, b) => a.dlp.localeCompare(b.dlp))
    rs.forEach((r, i) => { if (!i) return; const months = monthsOf(addDays(rs[i - 1].dlp, 1), r.dlp), want = addDays(r.dlp, dueDays(t, months, s.project)); if (r.due && r.due !== want) hints.push(`${TYPE_LABEL[t]} with DLP ${r.dlp}: a ${months}-month interval is due ${daysBetween(r.dlp, want)} days after the DLP.`) })
  }
  return { score, max, percent, passed: percent >= 80, checks, hints }
}

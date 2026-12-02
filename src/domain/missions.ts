// Mission M1: build a 3-year calendar for a product approved in three regions, by hand. Scored
// against the calendar the planner generates for the same facts. Velquora is fictional.
import { addDays, monthsOf } from './dates'
import { dueDays, generate, REGION_OF, TYPE_LABEL, type ReportType } from './calendar'
import { ostrevia, type Project } from './project'

export interface Row { id: string; type: ReportType; dlp: string; due: string }
export interface Check { label: string; ok: boolean; points: number }
export interface Result { score: number; max: number; percent: number; passed: boolean; checks: Check[]; hints: string[] }

export const M1 = {
  id: 'M1', title: 'Build a 3-year calendar for a product approved in three regions', pass: 80,
  window: { from: '2027-01-01', to: '2029-12-31' },
  brief: [
    'Velquora (pelorasib) 40 mg tablets, Northgate Therapeutics (fictional), a new active substance. No clinical trials are running.',
    'First approval anywhere: United States, NDA, 10 July 2026. EU approval: 20 November 2026. India approval (CDSCO): 15 February 2027.',
    'EURD list entry PSUSA/90000107: EU reference date 10 July 2026, PSURs every 6 months. The list published on 1 March 2028 changes the frequency to 1 year.',
    'No waiver: the US reports are PADERs.',
    'List every PADER, EU PSUR and India PSUR whose data lock point falls between 1 January 2027 and 31 December 2029, with its DLP and due date.',
  ],
  types: ['PADER', 'PSUR', 'IN-PSUR'] as ReportType[],
}

export function m1Project(): Project {
  const p = ostrevia({ userId: 'mission', classId: null })
  return {
    ...p,
    product: { brand: 'Velquora', inn: 'pelorasib', code: 'NGT-118', holder: 'Northgate Therapeutics (fictional)', type: 'small molecule', formulations: '40 mg tablets', indication: '—' },
    dates: { ibd: '2026-07-10', usApproval: '2026-07-10', euApproval: '2026-11-20', indiaApproval: '2027-02-15', dibd: '', indDate: '', trialsEnd: '' },
    window: M1.window, eurdId: 'pelorasib', us: { application: 'NDA', waiver: null }, dsur: { basis: 'DIBD', replacesIndAnnualReport: true, euTrials: false },
    india: { psurExtendedTo: null, tsrStart: null, tsrMonths: 0, tsrDueDays: 30 }, refs: [], overrides: {},
  }
}

export const m1Key = () => generate(m1Project()).filter((r) => M1.types.includes(r.type) && r.dlp >= M1.window.from && r.dlp <= M1.window.to)

/** Feedback a planner would give on the learner's own rows, without revealing the key. */
export function hints(rows: Row[]): string[] {
  const out: string[] = []
  const p = m1Project()
  const first: Record<string, string> = { PADER: p.dates.usApproval, PSUR: '2026-07-10', 'IN-PSUR': p.dates.indiaApproval }
  for (const t of M1.types) {
    const rs = rows.filter((r) => r.type === t && r.dlp).sort((a, b) => a.dlp.localeCompare(b.dlp))
    rs.forEach((r, i) => {
      const start = i === 0 ? null : addDays(rs[i - 1].dlp, 1)
      const months = start ? monthsOf(start, r.dlp) : null
      if (months !== null && r.due) {
        const want = addDays(r.dlp, dueDays(t, months))
        if (r.due !== want) out.push(`${TYPE_LABEL[t]} with DLP ${r.dlp}: a ${months}-month interval is due ${dueDays(t, months)} days after the DLP (CAL-04).`)
      }
      if (r.dlp < first[t]) out.push(`${TYPE_LABEL[t]} with DLP ${r.dlp} is before the product's birth date for that region (CAL-02).`)
    })
    if (rs.length && new Set(rs.map((r) => r.dlp)).size < rs.length) out.push(`${TYPE_LABEL[t]}: the same DLP appears twice.`)
  }
  return out
}

export function gradeM1(rows: Row[]): Result {
  const key = m1Key(), checks: Check[] = []
  const by = (t: ReportType) => rows.filter((r) => r.type === t)
  for (const t of M1.types) {
    const k = key.filter((r) => r.type === t), mine = by(t)
    const found = k.filter((r) => mine.some((m) => m.dlp === r.dlp))
    const dueOk = k.filter((r) => mine.some((m) => m.dlp === r.dlp && m.due === r.due))
    const extra = mine.filter((m) => !k.some((r) => r.dlp === m.dlp)).length
    checks.push({ label: `${TYPE_LABEL[t]} (${REGION_OF[t]}): ${found.length} of ${k.length} data lock points right`, ok: found.length === k.length, points: 0 })
    checks.push({ label: `${TYPE_LABEL[t]}: ${dueOk.length} of ${k.length} due dates right`, ok: dueOk.length === k.length, points: 0 })
    checks.push({ label: `${TYPE_LABEL[t]}: ${extra} report${extra === 1 ? '' : 's'} that the product does not owe in the window`, ok: extra === 0, points: 0 })
  }
  // Points: 2 per DLP found, 1 per due date right, minus 1 per extra row.
  const max = key.length * 3
  let score = 0
  for (const r of key) { const m = rows.find((x) => x.type === r.type && x.dlp === r.dlp); if (m) { score += 2; if (m.due === r.due) score += 1 } }
  score = Math.max(0, score - rows.filter((m) => !key.some((r) => r.type === m.type && r.dlp === m.dlp)).length)
  const percent = Math.round((100 * score) / max)
  return { score, max, percent, passed: percent >= M1.pass, checks, hints: hints(rows) }
}

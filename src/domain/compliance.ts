// Compliance with periodic reporting timelines, as the QPPV and the safety team track it (GVP Module I
// on the QPPV's oversight; GVP Module II on performance indicators in the PSMF). Every report due in
// the period is on time, late or overdue; each late or overdue report needs a root cause and a CAPA
// (corrective and preventive action) with an owner, a due date and an effectiveness check.
// Rules CMP-01 to CMP-05. The history and the people are fictional.
import { addDays, daysBetween, today } from './dates'
import { TYPE_LABEL, type Report } from './calendar'
import type { Region } from './project'
import type { Severity } from './calendar'

export const CAUSES = ['Late case processing before the DLP', 'Data extraction or outputs late', 'Writing resource or absence', 'Review or sign-off delay', 'Publishing or gateway problem', 'Calendar error (date missed)', 'Other'] as const
export type Cause = (typeof CAUSES)[number]
export interface Capa { action: string; owner: string; due: string; status: 'open' | 'closed'; effectiveness: string }
export interface LateRecord { cause: Cause | ''; detail: string; capa: Capa }
export interface Compliance { target: number; late: Record<string, LateRecord> }
export const emptyCompliance = (): Compliance => ({ target: 95, late: {} })
export const emptyLate = (): LateRecord => ({ cause: '', detail: '', capa: { action: '', owner: '', due: '', status: 'open', effectiveness: '' } })

export type Outcome = 'on time' | 'late' | 'overdue' | 'not yet due'
export const outcome = (r: Report, now = today()): Outcome =>
  r.submittedOn ? (r.submittedOn > r.due ? 'late' : 'on time') : r.due < now ? 'overdue' : 'not yet due'
export const daysLate = (r: Report, now = today()) => (r.submittedOn ? daysBetween(r.due, r.submittedOn) : daysBetween(r.due, now))

export interface Kpi { due: number; onTime: number; late: number; overdue: number; percent: number | null }
const kpi = (rs: Report[], now: string): Kpi => {
  const os = rs.map((r) => outcome(r, now)).filter((o) => o !== 'not yet due')
  const onTime = os.filter((o) => o === 'on time').length
  return { due: os.length, onTime, late: os.filter((o) => o === 'late').length, overdue: os.filter((o) => o === 'overdue').length, percent: os.length ? Math.round((1000 * onTime) / os.length) / 10 : null }
}

/** Reports due in the period (due date from..to), with totals overall, by region and by report type. */
export function dashboard(reports: Report[], from: string, to: string, now = today()) {
  const rs = reports.filter((r) => !r.removed && r.due >= from && r.due <= to && r.due < now)
  const regions = [...new Set(rs.map((r) => r.region))] as Region[]
  const types = [...new Set(rs.map((r) => r.type))]
  return {
    reports: rs, all: kpi(rs, now),
    byRegion: regions.map((g) => ({ key: g, ...kpi(rs.filter((r) => r.region === g), now) })),
    byType: types.map((t) => ({ key: TYPE_LABEL[t], ...kpi(rs.filter((r) => r.type === t), now) })),
    missed: rs.filter((r) => ['late', 'overdue'].includes(outcome(r, now))),
  }
}

export interface CFinding { rule: string; severity: Severity; report?: string; message: string }
export const CMP_RULES: { id: string; severity: Severity; text: string }[] = [
  { id: 'CMP-01', severity: 'high', text: 'A late or overdue report without a root cause' },
  { id: 'CMP-02', severity: 'high', text: 'A late or overdue report without a CAPA (action, owner and due date)' },
  { id: 'CMP-03', severity: 'medium', text: 'A CAPA past its due date and still open' },
  { id: 'CMP-04', severity: 'medium', text: 'A CAPA closed without an effectiveness check' },
  { id: 'CMP-05', severity: 'low', text: 'On-time submission below the target' },
]

export function checkCompliance(reports: Report[], c: Compliance, from: string, to: string, now = today()): CFinding[] {
  const d = dashboard(reports, from, to, now), out: CFinding[] = []
  for (const r of d.missed) {
    const name = `${TYPE_LABEL[r.type]} (due ${r.due}, ${outcome(r, now)} by ${daysLate(r, now)} days)`
    const l = c.late[r.id] ?? emptyLate()
    if (!l.cause || !l.detail.trim()) out.push({ rule: 'CMP-01', severity: 'high', report: r.id, message: `${name}: give the root cause and what happened.` })
    if (!l.capa.action.trim() || !l.capa.owner.trim() || !l.capa.due) out.push({ rule: 'CMP-02', severity: 'high', report: r.id, message: `${name}: the CAPA needs an action, an owner and a due date.` })
    if (l.capa.due && l.capa.status === 'open' && l.capa.due < now) out.push({ rule: 'CMP-03', severity: 'medium', report: r.id, message: `${name}: the CAPA was due ${l.capa.due} and is still open.` })
    if (l.capa.status === 'closed' && !l.capa.effectiveness.trim()) out.push({ rule: 'CMP-04', severity: 'medium', report: r.id, message: `${name}: the CAPA is closed with no effectiveness check (how do you know it worked?).` })
  }
  if (d.all.percent !== null && d.all.percent < c.target) out.push({ rule: 'CMP-05', severity: 'low', message: `${d.all.percent}% of ${d.all.due} reports were submitted on time, below the target of ${c.target}%.` })
  return out
}

/** A practice history: three past reports that went wrong, as overrides on the calendar. */
export function practiceHistory(reports: Report[], now = today()) {
  const past = reports.filter((r) => !r.removed && r.due < addDays(now, -20)).sort((a, b) => b.due.localeCompare(a.due))
  const pick = (types: string[]) => past.find((r) => types.includes(r.type))
  const out: Record<string, { submittedOn?: string | null; notSubmitted?: boolean }> = {}
  const a = pick(['PADER', 'PBRER']), b = pick(['IN-PSUR', 'IN-TSR']), c = past.find((r) => r !== a && r !== b)
  if (a) out[a.id] = { submittedOn: addDays(a.due, 4) }
  if (b) out[b.id] = { submittedOn: addDays(b.due, 11) }
  if (c) out[c.id] = { submittedOn: null, notSubmitted: true }
  return out
}

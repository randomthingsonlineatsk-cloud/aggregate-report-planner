// The production timeline: how a safety team plans each periodic report backwards from its due date.
// Every report gets the same chain of steps (data extraction, database outputs, other inputs, first
// draft, medical review, revision, QC, sign-off, publishing, submission), spread over the days
// between the data lock point and the due date, each with an owner from the team. Rules TL-01 to
// TL-09 check the plan: late submission, steps out of order, work started before the DLP, the wrong
// signatory, a reviewer checking their own draft, owners on leave or overloaded, and too little buffer.
// The team, its people and their leave are fictional.
import { addDays, daysBetween } from './dates'
import { TYPE_LABEL, type Report } from './calendar'
import type { Severity } from './calendar'

export type Role = 'safety-db' | 'analyst' | 'scientist' | 'writer' | 'physician' | 'qc' | 'head-safety' | 'eu-qppv' | 'regops'
export const ROLE_LABEL: Record<Role, string> = {
  'safety-db': 'Safety database specialist', analyst: 'Safety data analyst', scientist: 'Safety scientist', writer: 'Medical writer',
  physician: 'Safety physician', qc: 'QC reviewer', 'head-safety': 'Head of global safety', 'eu-qppv': 'EU QPPV', regops: 'Regulatory operations',
}
export interface Person { id: string; name: string; roles: Role[]; leave: { from: string; to: string }[] }
export type StepId = 'extract' | 'outputs' | 'inputs' | 'draft' | 'medical' | 'revise' | 'qc' | 'signoff' | 'publish' | 'submit'
export interface StepDef { id: StepId; label: string; role: Role; from: number; to: number; after: StepId[] }
export interface Step { id: StepId; start: string; end: string; owner: string }
export interface Plan { reportId: string; steps: Step[]; edited: string }

/** Fractions of the days from the DLP to the due date. */
export const STEPS: StepDef[] = [
  { id: 'extract', label: 'Data extraction (cases to the DLP)', role: 'safety-db', from: 0, to: 0.08, after: [] },
  { id: 'outputs', label: 'Database outputs, tabulations and exposure', role: 'analyst', from: 0.08, to: 0.22, after: ['extract'] },
  { id: 'inputs', label: 'Literature, signals and other inputs', role: 'scientist', from: 0, to: 0.22, after: [] },
  { id: 'draft', label: 'First draft', role: 'writer', from: 0.22, to: 0.5, after: ['outputs', 'inputs'] },
  { id: 'medical', label: 'Medical review', role: 'physician', from: 0.5, to: 0.62, after: ['draft'] },
  { id: 'revise', label: 'Revision after review', role: 'writer', from: 0.62, to: 0.7, after: ['medical'] },
  { id: 'qc', label: 'QC: every number against its source', role: 'qc', from: 0.7, to: 0.8, after: ['revise'] },
  { id: 'signoff', label: 'Sign-off', role: 'head-safety', from: 0.8, to: 0.86, after: ['qc'] },
  { id: 'publish', label: 'Publishing (eCTD or portal)', role: 'regops', from: 0.86, to: 0.93, after: ['signoff'] },
  { id: 'submit', label: 'Submission', role: 'regops', from: 0.93, to: 0.95, after: ['publish'] },
]
export const stepDef = (id: StepId) => STEPS.find((s) => s.id === id)!
/** Who must sign: the EU QPPV for an EU PSUR; the head of global safety for the others. */
export const signRole = (r: Pick<Report, 'type'>): Role => (r.type === 'PSUR' ? 'eu-qppv' : 'head-safety')
export const roleFor = (r: Pick<Report, 'type'>, id: StepId): Role => (id === 'signoff' ? signRole(r) : stepDef(id).role)

export const TEAM: Person[] = [
  { id: 'p1', name: 'Rohan Desai', roles: ['safety-db'], leave: [] },
  { id: 'p2', name: 'Ilse Varga', roles: ['analyst', 'safety-db'], leave: [{ from: '2027-04-12', to: '2027-04-23' }] },
  { id: 'p3', name: 'Meera Pillai', roles: ['scientist'], leave: [] },
  { id: 'p4', name: 'Daniel Okafor', roles: ['writer'], leave: [{ from: '2027-05-03', to: '2027-05-21' }] },
  { id: 'p5', name: 'Lena Brandt', roles: ['writer', 'scientist'], leave: [] },
  { id: 'p6', name: 'Dr Arjun Rao', roles: ['physician'], leave: [{ from: '2027-08-02', to: '2027-08-13' }] },
  { id: 'p7', name: 'Sofia Marchetti', roles: ['qc'], leave: [] },
  { id: 'p8', name: 'Dr Karen Holt', roles: ['head-safety'], leave: [] },
  { id: 'p9', name: 'Dr Pieter Janssen', roles: ['eu-qppv'], leave: [{ from: '2027-07-19', to: '2027-07-30' }] },
  { id: 'p10', name: 'Nikhil Shah', roles: ['regops'], leave: [] },
]

/** The default plan: steps spread over the available days, the first team member with the role as owner. */
export function defaultPlan(r: Report, team: Person[]): Plan {
  const D = Math.max(daysBetween(r.dlp, r.due), 10)
  const day = (f: number, cap: number) => Math.min(Math.max(1, Math.round(f * D)), cap)
  const steps = STEPS.map((s) => {
    const cap = s.id === 'submit' ? D - 2 : s.id === 'publish' ? D - 2 : D
    const start = s.from === 0 ? 1 : day(s.from, cap), end = Math.max(start, day(s.to, cap))
    const owner = team.find((p) => p.roles.includes(roleFor(r, s.id)))?.id ?? ''
    return { id: s.id, start: addDays(r.dlp, start), end: addDays(r.dlp, end), owner }
  })
  return { reportId: r.id, steps, edited: '' }
}
export const planFor = (r: Report, plans: Record<string, Plan> | undefined, team: Person[]) => plans?.[r.id] ?? defaultPlan(r, team)

export interface TFinding { rule: string; severity: Severity; report?: string; step?: StepId; person?: string; message: string }
export const TL_RULES: { id: string; severity: Severity; text: string }[] = [
  { id: 'TL-01', severity: 'high', text: 'Submission planned after the due date' },
  { id: 'TL-02', severity: 'high', text: 'A step starts before the step it needs has ended, or ends before it starts' },
  { id: 'TL-03', severity: 'high', text: 'Work on the data planned before the data lock point' },
  { id: 'TL-04', severity: 'high', text: 'Sign-off by someone without the authority (EU PSUR: the EU QPPV)' },
  { id: 'TL-05', severity: 'high', text: 'Medical review or QC by the author of the draft' },
  { id: 'TL-06', severity: 'medium', text: 'Owner on leave during the step' },
  { id: 'TL-07', severity: 'medium', text: 'Owner with more than two steps on the same day' },
  { id: 'TL-08', severity: 'low', text: 'Less than 2 days between the end of publishing and the due date' },
  { id: 'TL-09', severity: 'medium', text: 'Step without an owner, or the owner lacks the role' },
]

const overlaps = (a: { start: string; end: string }, b: { from: string; to: string }) => a.start <= b.to && a.end >= b.from

export function checkPlans(reports: Report[], plans: Record<string, Plan> | undefined, team: Person[]): TFinding[] {
  const out: TFinding[] = []
  const byId = new Map(team.map((p) => [p.id, p]))
  const load = new Map<string, Map<string, string[]>>() // person -> day -> report/step labels
  for (const r of reports) {
    const pl = planFor(r, plans, team), name = `${TYPE_LABEL[r.type]} (DLP ${r.dlp})`
    const get = (id: StepId) => pl.steps.find((s) => s.id === id)!
    const sub = get('submit'), pub = get('publish')
    if (sub.end > r.due) out.push({ rule: 'TL-01', severity: 'high', report: r.id, step: 'submit', message: `${name}: submission ends ${sub.end}, after the due date ${r.due}.` })
    else if (daysBetween(pub.end, r.due) < 2) out.push({ rule: 'TL-08', severity: 'low', report: r.id, step: 'publish', message: `${name}: publishing ends ${pub.end}, ${daysBetween(pub.end, r.due)} day(s) before the due date; a gateway problem would make it late.` })
    for (const s of pl.steps) {
      const d = stepDef(s.id)
      if (s.end < s.start) out.push({ rule: 'TL-02', severity: 'high', report: r.id, step: s.id, message: `${name}: "${d.label}" ends (${s.end}) before it starts (${s.start}).` })
      for (const a of d.after) { const prev = get(a); if (s.start < prev.end) out.push({ rule: 'TL-02', severity: 'high', report: r.id, step: s.id, message: `${name}: "${d.label}" starts ${s.start}, before "${stepDef(a).label}" ends (${prev.end}).` }) }
      if ((s.id === 'extract' || s.id === 'outputs') && s.start <= r.dlp) out.push({ rule: 'TL-03', severity: 'high', report: r.id, step: s.id, message: `${name}: "${d.label}" starts ${s.start}, on or before the DLP (${r.dlp}); the data are not locked yet.` })
      const o = byId.get(s.owner), need = roleFor(r, s.id)
      if (s.id === 'signoff' && o && !o.roles.includes(need)) out.push({ rule: 'TL-04', severity: 'high', report: r.id, step: s.id, message: `${name}: sign-off by ${o.name}, who is not the ${ROLE_LABEL[need]}.` })
      else if (!o || !o.roles.includes(need)) out.push({ rule: 'TL-09', severity: 'medium', report: r.id, step: s.id, message: `${name}: "${d.label}" ${o ? `is owned by ${o.name}, who is not a ${ROLE_LABEL[need].toLowerCase()}` : 'has no owner'}.` })
      if (o) {
        for (const l of o.leave) if (overlaps(s, l)) out.push({ rule: 'TL-06', severity: 'medium', report: r.id, step: s.id, person: o.id, message: `${name}: ${o.name} is on leave ${l.from} to ${l.to}, during "${d.label}" (${s.start} to ${s.end}).` })
        const m = load.get(o.id) ?? new Map<string, string[]>(); load.set(o.id, m)
        for (let x = s.start; x <= s.end; x = addDays(x, 1)) m.set(x, [...(m.get(x) ?? []), `${TYPE_LABEL[r.type]} ${r.dlp}: ${d.label}`])
      }
    }
    const author = get('draft').owner
    for (const id of ['medical', 'qc'] as StepId[]) if (author && get(id).owner === author) out.push({ rule: 'TL-05', severity: 'high', report: r.id, step: id, message: `${name}: ${byId.get(author)?.name ?? author} wrote the draft and is also down for "${stepDef(id).label}"; it needs another person.` })
  }
  // Overload: report each run of days on which a person has more than two steps.
  for (const [pid, days] of load) {
    const busy = [...days.entries()].filter(([, v]) => v.length > 2).map(([d]) => d).sort()
    let i = 0
    while (i < busy.length) {
      let j = i; while (j + 1 < busy.length && busy[j + 1] === addDays(busy[j], 1)) j++
      const peak = Math.max(...busy.slice(i, j + 1).map((d) => days.get(d)!.length))
      out.push({ rule: 'TL-07', severity: 'medium', person: pid, message: `${byId.get(pid)?.name ?? pid} has up to ${peak} steps at once from ${busy[i]} to ${busy[j]} (${[...new Set(busy.slice(i, j + 1).flatMap((d) => days.get(d)!))].slice(0, 4).join('; ')}).` })
      i = j + 1
    }
  }
  const rank = { high: 0, medium: 1, low: 2 }
  return out.sort((a, b) => rank[a.severity] - rank[b.severity])
}

/** Steps a person holds on each day, for the workload strip. */
export function workload(reports: Report[], plans: Record<string, Plan> | undefined, team: Person[]) {
  const m = new Map<string, Map<string, number>>()
  for (const r of reports) for (const s of planFor(r, plans, team).steps) {
    if (!s.owner) continue
    const d = m.get(s.owner) ?? new Map<string, number>(); m.set(s.owner, d)
    for (let x = s.start; x <= s.end; x = addDays(x, 1)) d.set(x, (d.get(x) ?? 0) + 1)
  }
  return m
}

/** Reports that need their own production. The EU annual safety report is the DSUR itself, submitted
 * through CTIS, so it is produced once with the DSUR of the same DLP; only its submission differs. */
export const producedReports = (reports: Report[]) => reports.filter((r) => !(r.type === 'ASR' && reports.some((x) => x.type === 'DSUR' && x.dlp === r.dlp && !x.removed)))

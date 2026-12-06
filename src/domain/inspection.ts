// An inspection simulation. A fictional inspector asks for evidence about periodic reporting, and
// the learner answers by pointing to the record in this app: a signature, an audit trail entry, a
// root cause and CAPA, a production plan, a reply to a regulator. Each request is scored (did you find
// the right record?) and the records themselves are judged, giving inspection findings graded the way
// EU pharmacovigilance inspections grade them: critical, major or minor. Everything is fictional.
import { auditOf, verifyChain } from './audit'
import { daysBetween, today } from './dates'
import { TYPE_LABEL, type Report } from './calendar'
import { checkCompliance, dashboard, emptyCompliance, emptyLate, outcome } from './compliance'
import type { Project } from './project'
import type { Draft } from './reports'
import { checkRequest, statusOf } from './requests'
import { isEuPsur, reviewOf } from './review'
import { sigValid } from './signatures'
import { checkPlans, planFor, producedReports, TEAM } from './timeline'

export type Grade = 'critical' | 'major' | 'minor'
export const GRADE_TEXT: Record<Grade, string> = {
  critical: 'A deficiency that adversely affects, or risks adversely affecting, patients or public health, or a serious breach of the rules.',
  major: 'A deficiency that could adversely affect patients or public health, or a breach of the rules.',
  minor: 'A deficiency not expected to affect patients, but a departure from good practice.',
}
export interface Option { id: string; label: string }
export interface Finding { grade: Grade; text: string }
export interface Ask { id: string; topic: string; question: string; options: Option[]; correct: string[]; findings: Finding[]; why: string }

const shuffle = <T,>(xs: T[], seed: string) => { let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0; return [...xs].map((x, i) => ({ x, k: Math.sin(h + i * 97) })).sort((a, b) => a.k - b.k).map((o) => o.x) }

export function buildInspection(p: Project, reports: Report[], drafts: Draft[], now = today()): Ask[] {
  const asks: Ask[] = []
  const live = reports.filter((r) => !r.removed)

  // 1. Approval: who signed the most recent signed-off report, when, with what meaning.
  const signed = drafts.filter((d) => reviewOf(d).stage === 'signed off').sort((a, b) => (reviewOf(b).signoff?.date ?? '').localeCompare(reviewOf(a).signoff?.date ?? ''))
  const allSigs = drafts.flatMap((d) => (reviewOf(d).signatures ?? []).map((s) => ({ d, s })))
  if (signed.length) {
    const d = signed[0], so = reviewOf(d).signoff!, sig = so.signature
    const fs: Finding[] = []
    if (!sig) fs.push({ grade: 'major', text: `${d.title} was signed off by ${so.by} without an electronic signature: the approval cannot be attributed and linked to the record (21 CFR 11.70).` })
    else if (!sigValid(d, sig)) fs.push({ grade: 'critical', text: `The approval signature on ${d.title} no longer matches the content: the report was changed after approval.` })
    if (isEuPsur(d) && so.role !== 'EU QPPV') fs.push({ grade: 'major', text: `The EU PSUR ${d.title} was not signed off by the EU QPPV.` })
    const opts = allSigs.map(({ d: x, s }) => ({ id: s.id, label: `${s.meaning} by ${s.by}, ${s.utc.slice(0, 16).replace('T', ' ')} UTC, on ${x.title}` }))
    asks.push({ id: 'approval', topic: 'Approval', question: `Show me the approval of "${d.title}": who signed it, when, and with what meaning.`, options: sig ? shuffle(opts, 'a') : [{ id: 'none', label: 'There is no electronic signature for it' }, ...opts], correct: sig ? [sig.id] : ['none'], findings: fs,
      why: sig ? `The Approval signature by ${sig.by} on ${sig.utc.slice(0, 10)}, linked to version ${sig.version}.` : 'The sign-off was recorded without an electronic signature.' })
  } else asks.push({ id: 'approval', topic: 'Approval', question: 'Show me the approval of your most recent periodic report.', options: [{ id: 'none', label: 'No report has been approved in this system yet' }, { id: 'email', label: 'An email from the head of safety' }], correct: ['none'], findings: [{ grade: 'major', text: 'No periodic report could be shown with a documented approval.' }], why: 'Nothing has been signed off in the Reports tab yet.' })

  // 2. Change control: what changed after the report went to review, and why.
  const reviewed = drafts.filter((d) => auditOf(d).entries.some((e) => e.action === 'status' && e.after === 'in review'))
  if (reviewed.length) {
    const d = reviewed[0], es = auditOf(d).entries
    const start = es.findIndex((e) => e.action === 'status' && e.after === 'in review')
    const after = es.slice(start + 1).filter((e) => e.action === 'edit')
    const fs: Finding[] = []
    const chain = verifyChain(es)
    if (!chain.ok) fs.push({ grade: 'critical', text: `The audit trail of ${d.title} is broken at entry ${chain.brokenAt}: records were altered after the fact.` })
    const noReason = after.filter((e) => !e.reason.trim())
    if (noReason.length) fs.push({ grade: 'major', text: `${noReason.length} change(s) to ${d.title} after it went to review have no reason recorded.` })
    const opts = [{ id: 'none', label: 'Nothing changed after review' }, ...es.filter((e) => e.action === 'edit').slice(-8).map((e) => ({ id: `e${e.seq}`, label: `#${e.seq} ${e.utc.slice(0, 16).replace('T', ' ')} ${e.user}: ${e.target}${e.reason ? ` (reason: ${e.reason})` : ''}` }))]
    asks.push({ id: 'change', topic: 'Change control', question: `"${d.title}" went for review on ${es[start].utc.slice(0, 10)}. What was changed after that, by whom and why?`, options: opts, correct: after.length ? after.map((e) => `e${e.seq}`) : ['none'], findings: fs,
      why: after.length ? `Entries after #${es[start].seq} (sent for review): ${after.map((e) => `#${e.seq}`).join(', ')}.` : 'The audit trail shows no edits after the report was sent for review.' })
  }

  // 3. Timeliness: the on-time rate over the last 12 months, and the CAPAs behind the misses.
  const from = new Date(Date.parse(now) - 365 * 864e5).toISOString().slice(0, 10)
  const dash = dashboard(live, from, now, now), c = p.compliance ?? emptyCompliance()
  if (dash.all.due) {
    const pct = dash.all.percent ?? 100
    const values = [...new Set([pct, Math.min(100, pct + 12.5), Math.max(0, pct - 15), 100].map((v) => Math.round(v * 10) / 10))]
    const head = (m: string) => m.split('): ')[0] + ')'
    const fs: Finding[] = checkCompliance(live, c, from, now, now).map((f) => ({
      grade: f.rule === 'CMP-01' || f.rule === 'CMP-02' ? 'major' as const : 'minor' as const,
      text: f.rule === 'CMP-01' ? `${head(f.message)}: no root cause was investigated or recorded.` : f.rule === 'CMP-02' ? `${head(f.message)}: no corrective and preventive action with an owner and a due date.` : f.message,
    }))
    asks.push({ id: 'ontime', topic: 'Compliance', question: 'What proportion of your periodic reports due in the last 12 months went in on time?', options: shuffle(values.map((v) => ({ id: String(v), label: `${v}%` })), 'o'), correct: [String(Math.round(pct * 10) / 10)], findings: fs,
      why: `${dash.all.onTime} of ${dash.all.due} reports were on time (${pct}%).` })
    const late = dash.missed[0]
    if (late) {
      const rec = c.late[late.id] ?? emptyLate()
      asks.push({ id: 'capa', topic: 'Compliance', question: `${TYPE_LABEL[late.type]} (DLP ${late.dlp}) was ${outcome(late, now)}. Show me the root cause and the CAPA.`, options: shuffle([
        ...dash.missed.map((r) => ({ id: r.id, label: `${TYPE_LABEL[r.type]} DLP ${r.dlp}: ${c.late[r.id]?.cause || 'no root cause recorded'}` })), { id: 'none', label: 'No root cause or CAPA was recorded' }], 'c'),
        correct: rec.cause ? [late.id] : ['none'], findings: [], why: rec.cause ? `Recorded: ${rec.cause}; CAPA "${rec.capa.action || '—'}" owned by ${rec.capa.owner || '—'}.` : 'Nothing was recorded for this report.' })
    }
  }

  // 4. Independence in the plan: who reviews the next report, and is that person independent?
  const team = p.team ?? TEAM
  const next = producedReports(live).filter((r) => r.due >= now).sort((a, b) => a.due.localeCompare(b.due))[0]
  if (next) {
    const pl = planFor(next, p.plans, team), rev = pl.steps.find((s) => s.id === 'medical')!.owner
    const fs = checkPlans([next], p.plans, team).filter((f) => ['TL-01', 'TL-04', 'TL-05'].includes(f.rule)).map((f) => ({ grade: 'major' as const, text: f.message }))
    asks.push({ id: 'plan', topic: 'Planning', question: `Who does the medical review of the next report due (${TYPE_LABEL[next.type]}, due ${next.due})?`, options: shuffle(team.map((t) => ({ id: t.id, label: t.name })), 'p'), correct: [rev], findings: fs,
      why: `The production plan names ${team.find((t) => t.id === rev)?.name ?? 'nobody'} for the medical review.` })
  }

  // 5. Regulators' requests: the reply to the oldest letter.
  const reqs = p.requests ?? []
  if (reqs.length) {
    const r = [...reqs].sort((a, b) => a.received.localeCompare(b.received))[0]
    const fs: Finding[] = []
    const st = statusOf(r, now)
    if (st === 'overdue' || st === 'answered late') fs.push({ grade: 'major', text: `The reply to "${r.subject}" was ${st === 'overdue' ? 'not sent by' : 'sent after'} the deadline (${r.deadline}).` })
    if (r.response.sentOn && checkRequest(r, now).some((f) => f.rule === 'RFI-03')) fs.push({ grade: 'major', text: `The reply to "${r.subject}" gave figures that do not match the safety database.` })
    asks.push({ id: 'request', topic: 'Regulators', question: `You received "${r.subject}" from ${r.authority} on ${r.received}. When did you reply?`, options: shuffle([
      { id: 'sent', label: r.response.sentOn ? `On ${r.response.sentOn}` : 'On the deadline day' }, { id: 'not', label: 'Not yet' }, { id: 'late', label: `On ${new Date(Date.parse(r.deadline) + 3 * 864e5).toISOString().slice(0, 10)}` }], 'r'), correct: [r.response.sentOn ? 'sent' : 'not'], findings: fs,
      why: r.response.sentOn ? `The reply went on ${r.response.sentOn} (deadline ${r.deadline}).` : `No reply has been sent (deadline ${r.deadline}${now > r.deadline ? `, passed ${daysBetween(r.deadline, now)} days ago` : ''}).` })
  }

  // 6. The calendar: which report is due next?
  const upcoming = live.filter((r) => r.due >= now).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 4)
  if (upcoming.length) {
    const overdue = live.filter((r) => outcome(r, now) === 'overdue')
    asks.push({ id: 'next', topic: 'Calendar', question: 'Which periodic report is due next, and when?', options: shuffle(upcoming.map((r) => ({ id: r.id, label: `${TYPE_LABEL[r.type]}, due ${r.due}` })), 'n'), correct: [upcoming[0].id],
      findings: overdue.filter((r) => r.due < from).map((r) => ({ grade: 'major' as const, text: `${TYPE_LABEL[r.type]} (DLP ${r.dlp}) was due ${r.due} and has still not been submitted.` })), why: `${TYPE_LABEL[upcoming[0].type]} is due ${upcoming[0].due}.` })
  }
  return asks
}

export function inspectionResult(asks: Ask[], picks: Record<string, string>) {
  const right = asks.filter((a) => a.correct.includes(picks[a.id] ?? '')).length
  const findings = asks.flatMap((a) => a.findings)
  const count = (g: Grade) => findings.filter((f) => f.grade === g).length
  return { right, total: asks.length, findings, critical: count('critical'), major: count('major'), minor: count('minor') }
}

// The evidence for the second certificate, gathered from the Ostrevia project and the learner's work.
import { addDays, today } from './dates'
import { applyOverrides, generate } from './calendar'
import { checkCompliance, dashboard, emptyCompliance } from './compliance'
import { scoreExam } from './exam'
import { buildInspection, inspectionResult } from './inspection'
import { draftKey } from './reports'
import { checkRequest, statusOf } from './requests'
import { projectOf, type State, type Who } from './store'
import type { OpsInputs } from './certificate'

export function opsInputs(s: State, w: Who, now = today()): OpsInputs {
  const p = projectOf(s, 'HRP-4417', w)
  const reports = applyOverrides(p, generate(p), now)
  const drafts = [...new Set(reports.map((r) => draftKey(p, r)))].map((k) => s.drafts[k]).filter(Boolean)
  const ins = p.inspection
  let inspection: OpsInputs['inspection'] = null
  if (ins?.closed) { const r = inspectionResult(buildInspection(p, reports, drafts, now), ins.picks); inspection = { closed: true, right: r.right, total: r.total, critical: r.critical, major: r.major } }
  const from = addDays(now, -365), missed = dashboard(reports, from, now, now).missed
  const open = new Set(checkCompliance(reports, p.compliance ?? emptyCompliance(), from, now, now).filter((f) => f.rule === 'CMP-01' || f.rule === 'CMP-02').map((f) => f.report))
  const exam = s.exam?.submittedUtc ? (() => { const r = scoreExam(s.exam!, p); return { score: r.score, late: r.late } })() : null
  const replies = (p.requests ?? []).filter((r) => statusOf(r, now) === 'answered' && checkRequest(r, now).length === 0).length
  return { quiz: s.quiz, inspection, late: { total: missed.length, handled: missed.filter((r) => !open.has(r.id)).length }, exam, replies }
}

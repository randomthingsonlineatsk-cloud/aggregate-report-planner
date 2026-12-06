// Timed exam: write one report against the clock, as a real deadline works. The draft starts with
// the template's prompts and empty key figures ("Fill from the data" is off), so every figure must be
// found in the Safety data tab. Scored on accuracy (key figures 60, sections written 30, no high
// number findings 10) and on time: a late submission is halved, because a late report is a
// compliance deviation. Practice only.
import { generate } from './calendar'
import type { Project } from './project'
import { buildDraft, checkDraft, FACTS, sectionContent, sectionsFor, sectionText, sourceFacts, type Draft } from './reports'
import { dataEnd } from './safety'

export const EXAMS = [
  { id: 'pader', label: 'PADER for one quarter', type: 'PADER' as const, minutes: 30 },
  { id: 'india', label: 'India PSUR for six months', type: 'IN-PSUR' as const, minutes: 45 },
]
export interface Exam { id: string; draft: Draft; startedUtc: string; minutes: number; submittedUtc: string | null }

/** The latest report of that kind whose data are in the database. */
export function startExam(id: string, p: Project, who: { userId: string; classId: string | null }, now = new Date()): Exam {
  const e = EXAMS.find((x) => x.id === id)!
  const r = generate(p).filter((x) => x.type === e.type && x.dlp <= dataEnd()).sort((a, b) => b.dlp.localeCompare(a.dlp))[0]
  if (!r) throw new Error('No report of that kind has data yet.')
  const d = buildDraft(r, p, who)
  return { id, draft: { ...d, title: `${d.title} (timed exam)`, facts: Object.fromEntries(Object.keys(d.facts).map((k) => [k, null])) }, startedUtc: now.toISOString(), minutes: e.minutes, submittedUtc: null }
}

export const deadlineOf = (x: Exam) => new Date(Date.parse(x.startedUtc) + x.minutes * 60000)
export const secondsLeft = (x: Exam, now = new Date()) => Math.round((deadlineOf(x).getTime() - (x.submittedUtc ? Date.parse(x.submittedUtc) : now.getTime())) / 1000)

export function scoreExam(x: Exam, p: Project) {
  const d = x.draft, src = sourceFacts(d.type, d.start, d.dlp, p)
  const facts = FACTS[d.type], right = facts.filter((f) => d.facts[f.key] === src[f.key])
  const req = sectionsFor(d).filter((s) => s.required), written = req.filter((s) => !sectionContent(d.type, s, sectionText(d, p, s.id)))
  const numHigh = checkDraft(d, p).filter((f) => f.severity === 'high' && f.rule !== 'CON-01' && f.rule !== 'DATA')
  const accuracy = Math.round(60 * (right.length / facts.length) + 30 * (written.length / req.length) + (numHigh.length ? 0 : 10))
  const late = x.submittedUtc ? Date.parse(x.submittedUtc) > deadlineOf(x).getTime() : false
  const minutesLate = x.submittedUtc && late ? Math.ceil((Date.parse(x.submittedUtc) - deadlineOf(x).getTime()) / 60000) : 0
  return {
    accuracy, late, minutesLate, score: late ? Math.round(accuracy / 2) : accuracy,
    facts: facts.map((f) => ({ label: f.label, given: d.facts[f.key], want: src[f.key], ok: d.facts[f.key] === src[f.key] })),
    sections: { written: written.length, required: req.length, missing: req.filter((s) => !written.includes(s)).map((s) => s.title) },
    numHigh: numHigh.map((f) => `${f.rule}: ${f.message}`),
  }
}

// Requests from regulators after a report is submitted: an FDA information request on a PADER or a
// DSUR, a request from the PRAC Rapporteur during an EU PSUR assessment, a CDSCO query on an India
// PSUR, a Health Canada request for an annual summary report (C.01.018(5)). The letters, their
// deadlines and the people are fictional; real letters set their own deadlines. The answers are
// computed from the same data as the reports, so each reply is checked: on time (RFI-01), every
// question answered (RFI-02), each number right (RFI-03), each answer with its source (RFI-04), and
// the reply approved by someone other than its author (RFI-05).
import { addDays, daysBetween, today } from './dates'
import { TYPE_LABEL, type Report } from './calendar'
import type { Project } from './project'
import { dataEnd, inInterval, ostreviaCases, postMarketing } from './safety'
import { sourceFacts } from './reports'
import type { Severity } from './calendar'

export interface Question { id: string; text: string; kind: 'number' | 'date' | 'text'; expected?: number | string; answer: string; note: string }
export interface Request {
  id: string; reportId: string; reportType: Report['type']; authority: string; received: string; deadline: string
  subject: string; letter: string; questions: Question[]; response: { author: string; approver: string; sentOn: string }
}

const q = (id: string, text: string, kind: Question['kind'], expected?: number | string): Question => ({ id, text, kind, expected, answer: '', note: '' })
const pmCases = (from: string, to: string) => ostreviaCases().filter((c) => postMarketing(c) && !c.dupOf && inInterval(c, from, to))

/** A letter about one submitted report, received `received`. */
export function letterFor(p: Project, r: Report, received: string): Request | null {
  const base = { id: `rfi-${r.id}`, reportId: r.id, reportType: r.type, received, response: { author: '', approver: '', sentOn: '' } }
  const period = `${r.start} to ${r.dlp}`
  const brand = `${p.product.brand} (${p.product.inn})`
  switch (r.type) {
    case 'PADER': case 'PBRER': {
      const f = sourceFacts(r.type === 'PADER' ? 'PADER' : 'PBRER', r.start, r.dlp, p)
      return { ...base, authority: 'US FDA (Office of Surveillance and Epidemiology)', deadline: addDays(received, 30), subject: `Information request: ${TYPE_LABEL[r.type]}, ${period}`,
        letter: `We are reviewing the periodic report for ${brand} covering ${period}. Please answer the questions below within 30 calendar days of this letter, through the same submission route.`,
        questions: [q('q1', 'How many serious post-marketing reports were received in the interval?', 'number', f.seriousInterval), q('q2', 'How many of the interval reports had a fatal outcome?', 'number', f.fatalInterval),
          q('q3', 'Describe the actions taken in the interval as a result of these reports (labeling, studies, communications), or state that there were none.', 'text')] }
    }
    case 'PSUR': {
      const cum = pmCases(p.dates.ibd, r.dlp).filter((c) => c.serious)
      const counts = new Map<string, number>(); for (const c of cum) counts.set(c.pt, (counts.get(c.pt) ?? 0) + 1)
      const pt = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? 'Herpes zoster'
      const ofPt = pmCases(p.dates.ibd, r.dlp).filter((c) => c.pt === pt)
      return { ...base, authority: 'PRAC Rapporteur (EU PSUSA procedure)', deadline: addDays(received, 30), subject: `Request for a cumulative review: ${pt}`,
        letter: `In the assessment of the PSUR for ${brand} (DLP ${r.dlp}), the Rapporteur asks the MAH for supplementary information: a cumulative review of "${pt}" since the international birth date, within 30 days. (Such requests generally come at day 60 of the procedure, with 30 days to reply: EMA explanatory note to GVP Module VII, Rev. 4, April 2026.)`,
        questions: [q('q1', `Cumulative number of serious post-marketing cases of "${pt}" up to the DLP.`, 'number', ofPt.filter((c) => c.serious).length),
          q('q2', `How many of these cases were fatal?`, 'number', ofPt.filter((c) => c.serious && c.outcome === 'fatal').length),
          q('q3', 'Does the MAH propose a change to the product information or the RMP? Give the reasons.', 'text')] }
    }
    case 'IN-PSUR': {
      const f = sourceFacts('IN-PSUR', r.start, r.dlp, p)
      return { ...base, authority: 'CDSCO (Pharmacovigilance Division)', deadline: addDays(received, 15), subject: `Query on the PSUR for ${period}`,
        letter: `With reference to the PSUR of ${brand} for ${period}, you are requested to furnish the following within 15 days of this letter.`,
        questions: [q('q1', 'Number of adverse drug reaction reports received from India in the period.', 'number', f.indiaCases), q('q2', 'Estimated exposure in India in the period (patient-years).', 'number', f.patientYearsIndia),
          q('q3', 'State the steps taken to stimulate reporting in India and their result.', 'text')] }
    }
    case 'DSUR': {
      const f = sourceFacts('DSUR', r.start, r.dlp, p)
      return { ...base, authority: 'US FDA (review division, IND)', deadline: addDays(received, 30), subject: `Information request on the DSUR for ${period}`,
        letter: `In our review of the DSUR for ${brand} submitted in place of the IND annual report, please clarify the following within 30 days.`,
        questions: [q('q1', 'Number of IND safety reports submitted in the period.', 'number', f.indSafetyReports), q('q2', 'Number of deaths in the period across the programme.', 'number', f.deathsInterval),
          q('q3', 'Summarise any changes to the investigational plan in the coming year that respond to the safety findings.', 'text')] }
    }
    case 'CA-ASR':
      return { ...base, authority: 'Health Canada (Marketed Health Products Directorate)', deadline: addDays(received, 30), subject: 'Request for an annual summary report (Food and Drug Regulations C.01.018(5))',
        letter: `Under C.01.018(5), please submit the most recent annual summary report for ${brand} within 30 days of this letter.`,
        questions: [q('q1', 'Data lock point of the annual summary report you are sending.', 'date', r.dlp), q('q2', 'Did the report conclude that there was a significant change in the known risks and benefits (C.01.018(3))? Explain.', 'text')] }
    default: return null
  }
}

/** New letters: one for the latest submitted report of each kind that has none yet, received `now`. */
export function newRequests(p: Project, reports: Report[], existing: Request[], now = today()): Request[] {
  const out: Request[] = []
  const data = dataEnd()
  for (const type of ['PADER', 'PBRER', 'PSUR', 'IN-PSUR', 'DSUR', 'CA-ASR'] as Report['type'][]) {
    const r = reports.filter((x) => x.type === type && !x.removed && x.submittedOn && x.submittedOn <= now && x.dlp <= data).sort((a, b) => b.dlp.localeCompare(a.dlp))[0]
    if (!r || existing.some((e) => e.reportId === r.id)) continue
    const l = letterFor(p, r, now); if (l) out.push(l)
  }
  return out
}

export interface RFinding { rule: string; severity: Severity; message: string }
export const RFI_RULES: { id: string; severity: Severity; text: string }[] = [
  { id: 'RFI-01', severity: 'high', text: 'Reply sent after the deadline, or not sent and the deadline has passed' },
  { id: 'RFI-02', severity: 'high', text: 'A question without an answer' },
  { id: 'RFI-03', severity: 'high', text: 'A number or date that does not match the data' },
  { id: 'RFI-04', severity: 'medium', text: 'An answer without its source or method' },
  { id: 'RFI-05', severity: 'high', text: 'Reply not approved, or approved by its author' },
]

export function checkRequest(r: Request, now = today()): RFinding[] {
  const out: RFinding[] = [], s = r.response
  if (s.sentOn && s.sentOn > r.deadline) out.push({ rule: 'RFI-01', severity: 'high', message: `Sent ${s.sentOn}, ${daysBetween(r.deadline, s.sentOn)} days after the deadline (${r.deadline}).` })
  if (!s.sentOn && now > r.deadline) out.push({ rule: 'RFI-01', severity: 'high', message: `Not sent, and the deadline (${r.deadline}) has passed.` })
  for (const x of r.questions) {
    const a = x.answer.trim()
    if (!a || (x.kind === 'text' && a.length < 20)) { out.push({ rule: 'RFI-02', severity: 'high', message: `${x.id.toUpperCase()}: no answer yet${x.kind === 'text' && a ? ' (too short to be an answer)' : ''}.` }); continue }
    if (x.kind === 'number' && Number(a) !== x.expected) out.push({ rule: 'RFI-03', severity: 'high', message: `${x.id.toUpperCase()}: ${a} does not match the data; check the query (period, seriousness, duplicates).` })
    if (x.kind === 'date' && a !== x.expected) out.push({ rule: 'RFI-03', severity: 'high', message: `${x.id.toUpperCase()}: ${a} is not the DLP of the report that was asked for.` })
    if (x.kind !== 'text' && x.note.trim().length < 10) out.push({ rule: 'RFI-04', severity: 'medium', message: `${x.id.toUpperCase()}: say where the answer comes from (the query, table or report section).` })
  }
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  if (!s.approver.trim() || !s.author.trim()) out.push({ rule: 'RFI-05', severity: 'high', message: 'Name the author and the approver of the reply.' })
  else if (same(s.author, s.approver)) out.push({ rule: 'RFI-05', severity: 'high', message: 'The approver must not be the author.' })
  return out
}

export type RStatus = 'open' | 'overdue' | 'answered' | 'answered late'
export const statusOf = (r: Request, now = today()): RStatus => (r.response.sentOn ? (r.response.sentOn > r.deadline ? 'answered late' : 'answered') : now > r.deadline ? 'overdue' : 'open')

// The Aggregate Report Planner certificate, its Skills Passport record, and the report file that
// goes to the eCTD Dossier Builder and the pharmolecule hub's journey. The verification code is
// cyrb53 of the basis, the method the hub's Skills Passport recomputes (verify.js, prefix ARP-).
import { LESSONS, QUESTIONS } from './learn'
import type { Project } from './project'
import { documentHtml, checkDraft, type Draft } from './reports'
import { reviewOf } from './review'
import { hash } from './hash'
import { auditOf, contentHash, verifyChain } from './audit'
import { sigValid } from './signatures'

export const PASSPORT_KIND = 'pharmolecule/passport-record' as const
export const PASSPORT_PAGE = 'https://randomthingsonlineatsk-cloud.github.io/pharmolecule/passport.html'
export const APP_ID = 'aggregate-report-planner'
export const APP_NAME = 'Aggregate Report Planner'
export const APP_URL = 'https://randomthingsonlineatsk-cloud.github.io/aggregate-report-planner/'
const NOTICE = 'Portfolio certificate from a training app. Not an accreditation.'

export { hash }

export const MISSION_IDS = ['M1', 'P1', 'P2', 'B1', 'B2', 'D1']
export const MISSION_TITLES: Record<string, string> = {
  M1: 'Build a 3-year calendar for a product approved in three regions', P1: 'Write the last quarterly PADER', P2: 'Fix an India PSUR with eight errors',
  B1: 'Write the PBRER benefit-risk section', B2: 'Respond to a PRAC assessment', D1: 'Fix a DSUR with 15 number mismatches',
}
/** A lesson's quiz counts as passed at 80% or more right. */
export const quizPassed = (quiz: Record<string, number>, lesson: string) => {
  const qs = QUESTIONS.filter((q) => (q.lesson ?? 'L1') === lesson)
  return qs.length > 0 && qs.filter((q) => quiz[q.id] === q.answer).length / qs.length >= 0.8
}

export interface Cert { eligible: boolean; basis: string; code: string; criteria: { label: string; met: boolean }[]; passed: string[]; quizzes: number; signed: number }

export function certificate(passed: string[], quiz: Record<string, number>, signedReports: number, learner: { name: string; userId: string }): Cert {
  const done = MISSION_IDS.filter((id) => passed.includes(id))
  const quizzes = LESSONS.filter((l) => quizPassed(quiz, l.id)).length
  const criteria = [
    ...MISSION_IDS.map((id) => ({ label: `${id} ${MISSION_TITLES[id]} passed`, met: passed.includes(id) })),
    { label: `All ${LESSONS.length} lesson quizzes passed (80% or more right)`, met: quizzes === LESSONS.length },
    { label: 'At least one report taken through review and sign-off (REV-01)', met: signedReports > 0 },
    { label: 'Your name entered', met: !!learner.name.trim() },
  ]
  const basis = `${learner.name.trim().toLowerCase()}|${done.join(',')}|quiz:${quizzes}/${LESSONS.length}|signed:${signedReports}|${learner.userId}`
  const h = hash(basis).slice(-10).toUpperCase()
  return { eligible: criteria.every((c) => c.met), basis, code: `ARP-${h.slice(0, 5)}-${h.slice(5)}`, criteria, passed: done, quizzes, signed: signedReports }
}

export const sealOf = (rec: object) => { const { seal: _s, ...rest } = rec as Record<string, unknown>; void _s; return hash(JSON.stringify(rest)) }
export function passportRecord(c: Cert, learner: { name: string; userId: string; classId: string | null }, issued = new Date().toISOString().slice(0, 10)) {
  const rec = {
    kind: PASSPORT_KIND, schema: 1, app: APP_ID, appName: APP_NAME, certificate: 'Periodic safety reporting (PBRER, DSUR, PADER, India PSUR)', appUrl: APP_URL,
    name: learner.name.trim(), userId: learner.userId, classId: learner.classId, issued, alg: 'cyrb53', basis: c.basis, code: c.code, criteria: c.criteria, notice: NOTICE,
  }
  return { ...rec, seal: sealOf(rec) }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!)
export function certificateHtml(c: Cert, learner: { name: string }, issued = new Date().toISOString().slice(0, 10)) {
  const rows = MISSION_IDS.map((id) => `<tr><td>${id}</td><td>${esc(MISSION_TITLES[id])}</td><td>${c.passed.includes(id) ? 'passed' : '—'}</td></tr>`).join('')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Certificate: periodic safety reporting</title><style>body{font-family:Georgia,serif;max-width:46rem;margin:3rem auto;padding:2rem;border:6px double #334;color:#111}h1{font-size:1.6rem}table{border-collapse:collapse;width:100%;margin:1rem 0}td{border-bottom:1px solid #ccc;padding:4px 6px;font-size:.95rem}.n{font-size:.8rem;color:#555}code{font-size:1rem}</style></head><body>
<p class="n">Aggregate Report Planner · training certificate</p><h1>Periodic safety reporting: PBRER, DSUR, PADER and India PSUR</h1>
<p>This certifies that <b>${esc(learner.name)}</b> planned the periodic safety reports of a product across the US, the EU and India; wrote PADER, India PSUR, PBRER and DSUR sections from the data with every number checked against its source; weighed benefit and risk; answered a PRAC assessment; and took a report through review and sign-off.</p>
<table>${rows}<tr><td></td><td>Lesson quizzes</td><td>${c.quizzes} passed</td></tr><tr><td></td><td>Reports signed off</td><td>${c.signed}</td></tr></table>
<p>Issued ${issued}. Verification code: <code>${c.code}</code></p>
<p class="n">Check it on the Regulatory Skills Passport: ${PASSPORT_PAGE}. ${NOTICE} All products, cases and companies are fictional.</p>
<p class="n">Built by Khan Gulrez Shagufa Fazal Ahmed.</p></body></html>`
}

// ---- the report file ----------------------------------------------------------------------------

export const REPORT_FORMAT = 'aggregate-planner/report'
/** Where each report goes in the eCTD (as the eCTD Dossier Builder places it). */
export function ectdPlace(d: Draft): { region: 'US' | 'EU' | 'IN'; node: string; submissionType: string; subType: string } {
  if (d.type === 'DSUR') return { region: 'US', node: '1.13.15', submissionType: 'annual-report', subType: 'report' }
  if (d.type === 'IN-PSUR') return { region: 'IN', node: 'none', submissionType: 'none', subType: 'none' }
  if (d.type === 'PBRER' && d.pb?.region === 'EU') return { region: 'EU', node: '5.3.6', submissionType: 'psur', subType: 'initial' }
  return { region: 'US', node: '5.3.6', submissionType: 'periodic-safety-reports', subType: 'report' }
}

export function reportFile(d: Draft, p: Project) {
  const r = reviewOf(d), f = checkDraft(d, p)
  const kind = d.type === 'PBRER' ? (d.pb?.region === 'EU' ? 'EU PSUR (PBRER format)' : 'PBRER') : d.type === 'IN-PSUR' ? 'India PSUR' : d.type
  const place = ectdPlace(d)
  const file = {
    format: REPORT_FORMAT, schema: 1, exportedUtc: new Date().toISOString(), userId: d.userId, classId: d.classId,
    app: { name: APP_NAME, author: 'Khan Gulrez Shagufa Fazal Ahmed', url: APP_URL }, notice: 'Training only. Fictional products, cases and companies; SMD, not MedDRA.',
    report: { type: d.type, kind, title: d.title, region: place.region, start: d.start, dataLockPoint: d.dlp, dictionary: d.dictionary },
    product: { brand: p.product.brand, inn: p.product.inn, code: p.product.code, holder: p.product.holder },
    findings: { high: f.filter((x) => x.severity === 'high').length, medium: f.filter((x) => x.severity === 'medium').length },
    review: { stage: r.stage, author: r.author, reviewer: r.reviewer, role: r.role, signoff: r.signoff, versions: r.versions.length, openComments: r.comments.filter((c) => !c.resolved).length },
    audit: { entries: auditOf(d).entries.length, intact: verifyChain(auditOf(d).entries).ok, lastHash: auditOf(d).entries.at(-1)?.hash ?? null, contentHash: contentHash(d),
      signatures: (r.signatures ?? []).map((s) => ({ by: s.by, meaning: s.meaning, utc: s.utc, version: s.version, method: s.method, valid: sigValid(d, s) })) },
    /** The signals the report evaluates (PBRER section 15 and 16), for the cross-app case chain. */
    signals: (d.pb?.signals ?? []).map((s) => ({ id: s.id, term: s.term, from: s.from, decision: s.decision, validatedOn: s.validatedOn, closedOn: s.closedOn, outcome: s.outcome, evaluated: !!s.evaluation.trim(), ...(s.cases ? { cases: s.cases, casesFound: s.casesFound ?? 0 } : {}) })),
    handoffs: d.pb?.handoffs ?? {},
    facts: d.facts,
    ectd: { ...place, title: d.title.replace(/\s*\(draft for mission \w+\)/, ''), fileName: `${p.product.brand.toLowerCase()}-${kind.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${d.dlp}.pdf` },
    html: documentHtml(d, p),
  }
  return { ...file, seal: sealOf(file) }
}

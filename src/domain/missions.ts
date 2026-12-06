// Mission M1: build a 3-year calendar for a product approved in three regions, by hand. Scored
// against the calendar the planner generates for the same facts. Velquora is fictional.
import { addDays, monthsOf } from './dates'
import { dueDays, generate, REGION_OF, TYPE_LABEL, type ReportType } from './calendar'
import { ostrevia, type Project } from './project'
import { addDays as addD } from './dates'
import { ALTERNATIVES, EVIDENCE, names } from './pbrer'
import { buildDraft, checkDraft, fillFacts, SECTIONS, sectionText, sourceFacts, type Draft } from './reports'
import { dsurPart as dsurPartFor } from './dsur'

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

// ---- Phase 2 missions -------------------------------------------------------------------------

export const P1 = {
  id: 'P1', title: 'Write the Ostrevia PADER for the last quarter (14 December 2025 to 13 March 2026)', pass: 80,
  brief: [
    'The twelfth quarterly PADER is the last before the waiver takes over. Open it from the Reports tab.',
    'Fill the key figures from the data. Sections 1 and 2 each end with a prompt in [square brackets]: replace both with your own analysis. A report that still holds a prompt cannot be marked final (CON-01).',
    'Section 3 is empty: record the actions taken since the last report. The US labeling changed during the quarter (see Set-up, Reference documents).',
    'Clear every high finding before you check.',
  ],
  dlp: '2026-03-13',
}
export const P2 = {
  id: 'P2', title: 'Fix the India PSUR for July 2025 to January 2026', pass: 80,
  brief: [
    'A colleague drafted the last 6-monthly India PSUR (18 July 2025 to 17 January 2026). It has eight errors of different kinds.',
    'Load the draft, read the checks, and fix each error at its source: a key figure, a sentence, a table cell, the exposure assumptions, a section, or the dictionary.',
    'Rebuilding a table from the data is a fair fix; deleting a sentence that carries a wrong number is not enough if the section then says nothing.',
  ],
  dlp: '2026-01-17',
}

export const calFor = (p: Project, type: 'PADER' | 'IN-PSUR', dlp: string) => generate(p).find((r) => r.type === type && r.dlp === dlp)!

export function gradeP1(d: Draft | undefined, p: Project): Result {
  const checks: Check[] = []
  const f = d ? checkDraft(d, p) : []
  const src = sourceFacts('PADER', '2025-12-14', P1.dlp, p)
  checks.push({ label: 'The PADER for the quarter ending 13 March 2026 is started', ok: !!d, points: 1 })
  for (const k of Object.keys(src)) checks.push({ label: `Key figure "${k}" matches the data`, ok: !!d && d.facts[k] === src[k], points: 1 })
  checks.push({ label: 'Every section is written and no prompt is left in [square brackets] (CON-01)', ok: !!d && !f.some((x) => x.rule === 'CON-01'), points: 2 })
  checks.push({ label: 'No number findings (NUM rules)', ok: !!d && !f.some((x) => x.rule.startsWith('NUM')), points: 2 })
  const words = (t: string) => t.replace(/\{\{[^}]+\}\}/g, '').replace(/\[[^\]]*\]/g, '').split(/\s+/).filter((w) => /[a-z]/i.test(w)).length
  const own = (i: number) => (d ? words(d.sections[SECTIONS.PADER[i].id] ?? '') - words(SECTIONS.PADER[i].template) : 0)
  const prompt = (id: string) => !!d && /\[[A-Z][^\]]{10,}\]/.test(d.sections[id] ?? '')
  checks.push({ label: 'Section 1: the prompt is replaced by your own analysis (at least 60 words besides the template)', ok: !!d && !prompt('narrative') && own(0) >= 60, points: 1 })
  checks.push({ label: 'Section 2: the prompt is replaced by your own analysis of the 15-day Alert reports (at least 15 words)', ok: !!d && !prompt('alerts') && own(1) >= 15, points: 1 })
  checks.push({ label: 'Section 3 records the US labeling revision of February 2026', ok: !!d && /label/i.test(sectionText(d, p, 'actions')) && /(February 2026|2026-02-12|12 February)/i.test(sectionText(d, p, 'actions')), points: 2 })
  return total(checks, P1.pass)
}

/** The colleague's draft: correct tables and figures, then eight planted errors. */
export function p2Draft(p: Project, who: { userId: string; classId: string | null }): Draft {
  let d = fillFacts(buildDraft(calFor(p, 'IN-PSUR', P2.dlp), p, who), p)
  d = { ...d, id: 'mission-P2', title: `${d.title} (draft for mission P2)` }
  const src = sourceFacts('IN-PSUR', d.start, d.dlp, p)
  const wrongPy = Math.round(src.patientYears * 1.18)
  d.sections = {
    ...d.sections,
    actions: 'No regulatory action was taken for safety reasons in any country during the period.',
    rsi: '',
    studies: 'HRP-301 (VERDANT-1) and HRP-302 (VERDANT-2) continued in chronic hand eczema; no new safety finding arose from them in the period.',
    other: 'No late-breaking information.',
    evaluation: `The reports received in the period are in line with the known profile. With about ${wrongPy.toLocaleString('en-GB')} patient-years of exposure, the reporting rate is stable. Upper respiratory tract infection, acne and herpes zoster remain the most reported reactions, all listed in the package insert.`,
    conclusion: 'The benefit-risk balance of Ostrevia remains favourable, based on 4,812 reports reviewed. No change to the package insert is proposed.',
  }
  d.facts = { ...d.facts, fatalInterval: (src.fatalInterval ?? 0) + 1 }
  d.dictionary = 'SMD 1.0'
  const rows = d.tab.rows.map((r) => ({ ...r }))
  const i = rows.findIndex((r) => r.cumS > r.intS && r.intS > 0)
  rows[i] = { ...rows[i], cumS: rows[i].cumS + 2 }
  d.tab = { ...d.tab, rows, total: { ...d.tab.total, cumS: d.tab.total.cumS + 2, intN: d.tab.total.intN + 3 } }
  d.exposure = { ...d.exposure, ddd: 10 }
  return d
}

export const P2_ERRORS: { label: string; fixed: (f: ReturnType<typeof checkDraft>, d: Draft) => boolean }[] = [
  { label: 'Fatal cases match the data and the listing (NUM-04)', fixed: (f) => !f.some((x) => x.rule === 'NUM-04') },
  { label: 'The exposure cited in the evaluation matches the source (NUM-02)', fixed: (f) => !f.some((x) => x.rule === 'NUM-02') },
  { label: 'Patient-years follow from units, strength and the DDD (NUM-06)', fixed: (f) => !f.some((x) => x.rule === 'NUM-06') },
  { label: 'Cumulative = previous cumulative + interval (NUM-01)', fixed: (f) => !f.some((x) => x.rule === 'NUM-01') },
  { label: 'Tabulation totals add up (NUM-03)', fixed: (f) => !f.some((x) => x.rule === 'NUM-03') },
  { label: 'Every required section is written (CON-01)', fixed: (f) => !f.some((x) => x.rule === 'CON-01') },
  { label: 'The dictionary stated is the one used (CON-02)', fixed: (f) => !f.some((x) => x.rule === 'CON-02') },
  { label: 'Every number in the conclusion is supported (NUM-05)', fixed: (f) => !f.some((x) => x.rule === 'NUM-05') },
]

export function gradeP2(d: Draft | undefined, p: Project): Result {
  const f = d ? checkDraft(d, p) : []
  const checks = P2_ERRORS.map((e) => ({ label: e.label, ok: !!d && e.fixed(f, d), points: 1 }))
  return total(checks, P2.pass)
}

function total(checks: Check[], pass: number): Result {
  const max = checks.reduce((s, c) => s + c.points, 0), score = checks.reduce((s, c) => s + (c.ok ? c.points : 0), 0)
  const percent = max ? Math.round((100 * score) / max) : 0
  return { score, max, percent, passed: percent >= pass, checks, hints: [] }
}

// ---- Phase 3 missions -------------------------------------------------------------------------

export const B1 = {
  id: 'B1', title: 'Write the PBRER benefit-risk section', pass: 80, dlp: '2026-03-13',
  brief: [
    'Open the EU PSUR (PBRER format) for 14 March 2025 to 13 March 2026 from the Reports tab.',
    'Venous thromboembolism became an important identified risk during the interval (signal SIG-OST-VTE). Benefit-risk has to take it in.',
    'Build the effects table from the evidence: the key favourable effects and the key unfavourable ones, each with its uncertainty. Keep the results as the evidence gives them.',
    'Write 17.2 and 17.3, then 18.1 (the disease, the need and the alternatives) and your structured conclusion in 18.2, naming the method. State the conclusion and the CCDS proposal in section 19.',
  ],
}

export function gradeB1(d: Draft | undefined, p: Project): Result {
  const f = d ? checkDraft(d, p) : []
  const x = d?.pb
  const fav = x?.br.effects.filter((e) => e.kind === 'favourable') ?? [], unf = x?.br.effects.filter((e) => e.kind === 'unfavourable') ?? []
  const exact = (e: { evidenceId: string | null; value: string }) => !!e.evidenceId && EVIDENCE.find((v) => v.id === e.evidenceId)?.value === e.value
  const s18 = d ? sectionText(d, p, 's18') : '', s181 = s18.split('18.2')[0].toLowerCase()
  const checks: Check[] = [
    { label: 'The EU PSUR for the interval ending 13 March 2026 is started', ok: !!d, points: 1 },
    { label: 'A benefit-risk method is named', ok: !!x?.br.method, points: 1 },
    { label: 'At least two favourable effects, with the results the evidence gives', ok: fav.filter(exact).length >= 2, points: 2 },
    { label: 'At least two unfavourable effects, including venous thromboembolism, with the results the evidence gives', ok: unf.filter(exact).length >= 2 && unf.some((e) => e.evidenceId === 'U3' && exact(e)), points: 2 },
    { label: 'Every effect states its uncertainty', ok: !!x && x.br.effects.length > 0 && x.br.effects.every((e) => e.uncertainty.trim().length >= 5), points: 1 },
    { label: '18.1 names the medical need and at least one alternative treatment', ok: /need|unmet|burden|disab|quality of life/.test(s181) && ALTERNATIVES.some((a) => s181.includes(a)), points: 1 },
    { label: 'The conclusion weighs effects from the table by name and states the balance (CON-04)', ok: !!d && !f.some((v) => v.rule === 'CON-04'), points: 2 },
    { label: '18.2 weighs venous thromboembolism', ok: names(s18.split('18.2').slice(1).join(' ').toLowerCase(), 'Venous thromboembolism'), points: 1 },
    { label: 'Sections 17 and 18 are written (no prompt left, CON-01)', ok: !!d && !f.some((v) => v.rule === 'CON-01' && (v.section === 's17' || v.section === 's18')), points: 1 },
    { label: 'Section 19 states the conclusion and proposes the CCDS change', ok: !!d && /ccds/i.test(sectionText(d, p, 's19')) && !f.some((v) => v.rule === 'CON-01' && v.section === 's19'), points: 1 },
  ]
  return total(checks, B1.pass)
}

/** Mission B2: the PSUSA that follows the PSUR. Procedure start is fictional (EMA publishes the real timetables). */
export const B2 = {
  id: 'B2', title: 'Respond to a PRAC assessment', pass: 80, start: '2026-06-01',
  brief: [
    'The EU PSUR for 14 March 2025 to 13 March 2026 went to the PSUR Repository on 22 May 2026. The single assessment (PSUSA) for lumiravostat started on 1 June 2026 (Day 0).',
    'Work out the procedure dates, answer each request in the PRAC rapporteur\'s preliminary assessment report, and say what the outcome is and how it is put into effect for Ostrevia, a centrally authorised product.',
  ],
}
export const B2_DATES = [
  { key: 'd60', label: 'Day 60: preliminary assessment report', days: 60 },
  { key: 'd90', label: 'Day 90: MAH comments due', days: 90 },
  { key: 'd105', label: 'Day 105: updated assessment report', days: 105 },
  { key: 'd120', label: 'Day 120: PRAC recommendation', days: 120 },
  { key: 'd134', label: 'Day 134: CHMP opinion', days: 134 },
  { key: 'ec', label: 'Latest date for the Commission decision (67 days after the opinion)', days: 134 + 67 },
]
export function b2Requests(p: Project) {
  const src = sourceFacts('PBRER', '2025-03-14', '2026-03-13', p)
  const py = src.patientYears.toLocaleString('en-GB'), wrong = Math.round(src.patientYears * 0.91).toLocaleString('en-GB')
  return [
    { id: 'Q1', text: 'Provide a cumulative review of venous thromboembolism, with incidence per 100 patient-years from the trials and reporting rates from post-marketing data, and propose wording for SmPC section 4.4.',
      options: ['Send the cumulative review and the proposed 4.4 wording with the Day 90 comments', 'Defer the review to the next PSUR', 'Withdraw from the PSUSA and file a separate type II variation instead', 'Reply that venous thromboembolism is already in the RMP, so no wording is needed'], answer: 0 },
    { id: 'Q2', text: `Section 5 gives ${py} patient-years for the interval, but section 18 cites ${wrong}. Clarify.`,
      options: [`Confirm ${py} from the exposure source, correct section 18 and explain how the figure was derived (units × strength ÷ DDD)`, 'Keep both figures: they come from different sections', 'Explain the difference as rounding', 'Remove the exposure figure from section 18'], answer: 0 },
    { id: 'Q3', text: 'Discuss major adverse cardiovascular events in patients aged 65 and over, in view of the class.',
      options: ['Give the analysis by age group from the trials and the post-marketing data, and commit to follow it in the post-authorisation safety study HRP-PASS-01', 'State that no cases occurred in that group', 'Propose a contraindication in patients over 65 at once', 'Reply that cardiovascular events are outside the scope of the PSUSA'], answer: 0 },
    { id: 'Q4', text: 'The case series by Hale et al. (2025) on pulmonary embolism is not discussed in section 11.',
      options: ['Acknowledge it, add it to section 11 and to the cumulative venous thromboembolism review', 'Reply that literature is screened only for the next PSUR', 'Reply that case series are never relevant', 'Remove the cases from the database'], answer: 0 },
    { id: 'Q5', text: 'Reports of myocardial infarction have been published after the data lock point. Is the MAH evaluating them?',
      options: ['Yes: signal SIG-OST-MI was validated on 29 July 2026 and is under evaluation; it will be presented in the next PSUR, sooner if the evaluation changes the benefit-risk balance', 'No: anything after the data lock point is out of scope', 'Yes: myocardial infarction is now an important identified risk', 'No: the reports come from consumers'], answer: 0 },
  ]
}
export const B2_OUTCOMES = ['Variation: amend the product information (add a venous thromboembolism warning in 4.4 and the reaction in 4.8)', 'Maintenance: no change to the marketing authorisation', 'Suspension of the marketing authorisation', 'Revocation of the marketing authorisation']
export const B2_IMPLEMENT = ['The CHMP opinion goes to the European Commission, whose decision amends the marketing authorisation; no separate variation is submitted', 'The MAH submits a type IB variation (C.I.3.a) to implement the wording', 'Nothing until the next renewal', 'Each member state decides separately']
export interface B2Answer { dates: Record<string, string>; answers: Record<string, number>; outcome: number | null; implement: number | null; nextDlp: string }
export const emptyB2 = (): B2Answer => ({ dates: {}, answers: {}, outcome: null, implement: null, nextDlp: '' })

export function gradeB2(a: B2Answer, p: Project): Result {
  const checks: Check[] = B2_DATES.map((d) => ({ label: `${d.label}: ${a.dates[d.key] === addD(B2.start, d.days) ? 'right' : 'not yet right'}`, ok: a.dates[d.key] === addD(B2.start, d.days), points: 1 }))
  for (const q of b2Requests(p)) checks.push({ label: `Request ${q.id}: the right response`, ok: a.answers[q.id] === q.answer, points: 2 })
  checks.push({ label: 'The outcome the evidence supports', ok: a.outcome === 0, points: 2 })
  checks.push({ label: 'How the outcome takes effect for a centrally authorised product', ok: a.implement === 0, points: 2 })
  checks.push({ label: 'The next EU PSUR data lock point (the EURD list amendment of 20 May 2026 applies from 20 November 2026)', ok: a.nextDlp === '2029-03-13', points: 1 })
  return total(checks, B2.pass)
}

// ---- Phase 4 mission --------------------------------------------------------------------------

export const D1 = {
  id: 'D1', title: 'Fix a DSUR with 15 number mismatches', pass: 80, dlp: '2026-10-31',
  brief: [
    'Glyvantra\'s fifth DSUR (1 November 2025 to 31 October 2026) is due on 30 December 2026. A colleague drafted it; 15 numbers disagree with the study data or with each other.',
    'Switch the product to Glyvantra to look at the trial data, then load the draft below. Fix each number at its source: a key figure, a sentence, a tabulation cell, the exposure table, the list of deaths or the dropouts.',
    'GLV-12-301 is still blinded at the data lock point, so its cases are presented blinded.',
  ],
}

const COLLEAGUE: Record<string, string> = {
  exec: 'This DSUR covers {{product}} from {{start}} to {{dlp}}, the data lock point; the development international birth date is {{dibd}}. {{trialsOngoing}} trials were ongoing and {{trialsCompleted}} completed during the period. Cumulatively {{subjectsDrug}} subjects have received the investigational drug in unblinded trials and {{subjectsBlinded}} are enrolled in blinded trials. In the period, {{saesInterval}} serious adverse events were reported, {{sarsInterval}} of them serious adverse reactions; {{deathsInterval}} subjects died and {{dropoutsAe}} stopped because of an adverse event. There were 37 hypoglycaemia episodes. The safety profile is unchanged and the trials continue.',
  d3: 'No action was taken for safety reasons by the sponsor, regulators, ethics committees or the data monitoring committee.',
  d8: '8.1 Completed clinical trials: none in the period.\n\n8.2 Ongoing clinical trials: GLV-12-301 enrolled its last subject in March 2026 and remains blinded; the data monitoring committee reviewed unblinded data in July 2026 and recommended that the study continue unchanged.\n\n8.3 Long-term follow-up: none.\n\n8.4 Other therapeutic use of the investigational drug: none.\n\n8.5 New safety data related to combination therapies: not applicable.',
  d9: 'None.', d10: 'None.', d12: 'No new non-clinical safety findings.', d13: 'No significant safety findings were published.', d14: 'None.', d15: 'None.', d17: 'None.',
  d16us: 'Enrolment by age, sex and race in ongoing studies:\n\n{{table:usStudyInfo}}\n\nIND safety reports submitted in the period: {{indSafetyReports}}.\n\nSubjects who died during participation in an investigation:\n\n{{table:deaths}}\n\nSubjects who dropped out because of an adverse event:\n\n{{table:dropouts}}\n\nGeneral investigational plan for the coming year: complete GLV-12-301, lock its database and start the 52-week extension GLV-12-302.\n\nChanges to the Investigator\'s Brochure: edition 4 (15 September 2026) updated the RSI frequencies with GLV-12-301 data.',
  d18: '18.1 Evaluation of the risks: fainting and hypoglycaemia remain the main risks and match the RSI. One fatal myocardial infarction in GLV-12-301 was assessed as not related. In all, 2 subjects died in the programme.\n\n18.2 Benefit-risk considerations: the benefit-risk balance of the trials remains acceptable.',
  d19: 'Important identified risks: hypoglycaemia; fainting (syncope). Important potential risk: orthostatic hypotension (non-clinical).',
  d20: 'The safety profile of GLV-12 is unchanged. No change to the RSI or to the trials is proposed.',
}

/** The colleague's draft: tables and text built from the data, then 15 planted number mismatches. */
export function d1Draft(p: Project, who: { userId: string; classId: string | null }): Draft {
  const cal = generate(p).find((r) => r.type === 'DSUR' && r.dlp === D1.dlp)!
  let d = fillFacts(buildDraft(cal, p, who), p)
  d = { ...d, id: 'mission-D1', title: `${d.title} (draft for mission D1)`, sections: { ...d.sections, ...COLLEAGUE } }
  const s = d.facts as Record<string, number>
  d.facts = { ...d.facts, saesInterval: s.saesInterval + 2, sarsInterval: s.sarsInterval + 1, deathsInterval: 0, dropoutsAe: s.dropoutsAe + 1, subjectsDrug: s.subjectsDrug + 40, subjectsBlinded: s.subjectsBlinded + 1, susarsEu: 0, trialsOngoing: s.trialsOngoing + 1 }
  const rows = d.tab.rows.map((r) => ({ ...r })), i = rows.findIndex((r) => r.pt === 'Fainting')
  rows[i] = { ...rows[i], cumS: rows[i].cumS + 1 }
  d.tab = { ...d.tab, rows, total: { ...d.tab.total, cumS: d.tab.total.cumS + 1, intS: d.tab.total.intS - 1 } }
  const ds = d.ds!
  d.ds = { ...ds, inventory: ds.inventory.map((t) => (t.id === 'GLV-12-201' ? { ...t, drug: t.drug + t.comparator } : t)), deaths: [], dropouts: [...ds.dropouts, ds.dropouts[0]] }
  return d
}

export function d1Errors(d: Draft, p: Project) {
  const src = sourceFacts('DSUR', d.start, d.dlp, p)
  const f = checkDraft(d, p)
  const fresh = dsurPartFor(p, d.start, d.dlp)
  const fact = (k: string, label: string) => ({ label, fixed: d.facts[k] === src[k] })
  return [
    fact('saesInterval', 'Serious adverse events in the period'), fact('sarsInterval', 'Serious adverse reactions in the period'), fact('deathsInterval', 'Deaths in the period'),
    fact('dropoutsAe', 'Dropouts for adverse events'), fact('subjectsDrug', 'Subjects on the investigational drug'), fact('subjectsBlinded', 'Subjects in blinded trials (dosed by the DLP, not randomised)'),
    fact('susarsEu', 'SUSARs against the EU RSI at the start'), fact('trialsOngoing', 'Trials ongoing at the DLP'),
    { label: 'Tabulation: cumulative = previous cumulative + period (NUM-01)', fixed: !f.some((x) => x.rule === 'NUM-01') },
    { label: 'Tabulation: the period total adds up (NUM-03)', fixed: d.tab.total.intS === d.tab.rows.reduce((t, r) => t + r.intS, 0) && d.tab.total.cumS === d.tab.rows.reduce((t, r) => t + r.cumS, 0) },
    { label: 'Exposure table: GLV-12-201 subjects on the drug', fixed: d.ds?.inventory.find((t) => t.id === 'GLV-12-201')?.drug === fresh.inventory.find((t) => t.id === 'GLV-12-201')?.drug },
    { label: 'The list of deaths', fixed: JSON.stringify(d.ds?.deaths) === JSON.stringify(fresh.deaths) },
    { label: 'The dropout list (each subject once)', fixed: d.ds?.dropouts.length === fresh.dropouts.length && new Set(d.ds?.dropouts.map((v) => v.subject)).size === fresh.dropouts.length },
    { label: 'Deaths cited in section 18 (NUM-04)', fixed: !f.some((x) => x.rule === 'NUM-04' && x.section === 'd18') },
    { label: 'Every number in the executive summary is supported (NUM-05)', fixed: !f.some((x) => x.rule === 'NUM-05') },
  ]
}

export function gradeD1(d: Draft | null | undefined, p: Project): Result {
  if (!d) return total(d1Errors(d1Draft(p, { userId: '', classId: null }), p).map((e) => ({ label: e.label, ok: false, points: 1 })), D1.pass)
  return total(d1Errors(d, p).map((e) => ({ label: e.label, ok: e.fixed, points: 1 })), D1.pass)
}

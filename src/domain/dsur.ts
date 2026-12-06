// The DSUR (ICH E2F) with its US part (the IND annual report items of 21 CFR 312.33, which FDA
// accepts the DSUR for) and its EU part (the annual safety report of Regulation (EU) 536/2014,
// Article 43, submitted through CTIS). Rules: CON-06 (the regional parts carry what each region
// asks), REF-02 by region (the RSI in effect at the start of the period), REF-03 (RSI changes
// during the period described), and the number rules on the DSUR's own tables.
import { addDays, long } from './dates'
import { inForce, type Project, type Region } from './project'
import type { PSection } from './pbrerSections'
import { demographics, devCases, devProductOf, dropouts, trials, type DevCase, type DevProductId, type Dropout } from './devdata'
import { DICTIONARY, type TabRow, type Tabulation } from './safety'

export const DSUR_SECTIONS: PSection[] = [
  { id: 'exec', title: 'Executive summary', required: true, template: 'This DSUR covers {{product}} from {{start}} to {{dlp}}, the data lock point; the development international birth date is {{dibd}}. {{trialsOngoing}} trials were ongoing and {{trialsCompleted}} completed during the period. Cumulatively {{subjectsDrug}} subjects have received the investigational drug in unblinded trials and {{subjectsBlinded}} are enrolled in blinded trials. In the period, {{saesInterval}} serious adverse events were reported, {{sarsInterval}} of them serious adverse reactions; {{deathsInterval}} subjects died and {{dropoutsAe}} stopped because of an adverse event.\n\n[Summarise the overall safety assessment and any change to the RSI or the development plan.]' },
  { id: 'd1', title: '1. Introduction', required: true, template: 'This development safety update report for {{product}} ({{indication}}) is prepared by {{holder}} under ICH E2F for the period {{start}} to {{dlp}}.' },
  { id: 'd2', title: '2. Worldwide marketing approval status', required: true, template: '{{approvalStatus}}' },
  { id: 'd3', title: '3. Actions taken in the reporting period for safety reasons', required: true, template: '[Actions by sponsors, regulators, ethics committees or data monitoring committees for safety reasons, or none.]' },
  { id: 'd4', title: '4. Changes to reference safety information', required: true, template: 'The reference safety information for expectedness in this report is the RSI in effect at the start of the period: {{rsiAtStart}}. {{rsiChanges}}' },
  { id: 'd5', title: '5. Inventory of clinical trials ongoing and completed during the reporting period', required: true, template: 'The trials ongoing or completed during the reporting period are listed below.\n\n{{table:inventory}}' },
  { id: 'd6', title: '6. Estimated cumulative exposure', required: true, template: '6.1 Cumulative subject exposure in the development programme: {{subjectsDrug}} subjects on the investigational drug in unblinded trials, and {{subjectsBlinded}} enrolled in trials that are still blinded.\n\n{{table:devExposure}}\n\n6.2 Patient exposure from marketing experience: {{marketingExposure}}' },
  { id: 'd7', title: '7. Data in line listings and tabulations', required: true, template: '7.1 Reference information: terms are coded with the {{dictionary}}; expectedness is judged against the RSI in effect at the start of the period.\n\n7.2 Line listing of the serious adverse reactions in the period ({{sarsInterval}}):\n\n{{table:sars}}\n\n7.3 Cumulative summary tabulation of serious adverse events ({{saesInterval}} in the period):\n\n{{table:tabulation}}' },
  { id: 'd8', title: '8. Significant findings from clinical trials during the reporting period', required: true, template: '8.1 Completed clinical trials: [findings].\n\n8.2 Ongoing clinical trials: [findings, blinded where the trial is still blinded].\n\n8.3 Long-term follow-up: none.\n\n8.4 Other therapeutic use of the investigational drug: none.\n\n8.5 New safety data related to combination therapies: not applicable.' },
  { id: 'd9', title: '9. Safety findings from non-interventional studies', required: true, template: '[Findings, or "None."]' },
  { id: 'd10', title: '10. Other clinical trial and study safety information', required: true, template: '[Information from other trials or studies, or "None."]' },
  { id: 'd11', title: '11. Safety findings from marketing experience', required: true, template: '{{marketingFindings}}' },
  { id: 'd12', title: '12. Non-clinical data', required: true, template: '[Major non-clinical safety findings in the period, or "None."]' },
  { id: 'd13', title: '13. Literature', required: true, template: '[Significant safety findings in the literature, or "None."]' },
  { id: 'd14', title: '14. Other DSURs', required: true, template: '[Other DSURs for the same drug, or "None."]' },
  { id: 'd15', title: '15. Lack of efficacy', required: true, template: '[Lack of efficacy that could mean a significant risk, or "None."]' },
  { id: 'd16us', title: '16. Region-specific information: United States (IND annual report, 21 CFR 312.33)', required: true, region: 'US', template: 'Enrolment by age, sex and race in ongoing studies:\n\n{{table:usStudyInfo}}\n\nIND safety reports submitted in the period: {{indSafetyReports}}.\n\nSubjects who died during participation in an investigation:\n\n{{table:deaths}}\n\nSubjects who dropped out because of an adverse event:\n\n{{table:dropouts}}\n\nGeneral investigational plan for the coming year: [the studies planned or under way next year].\n\nChanges to the Investigator\'s Brochure: [what changed in the IB in the period, or none].' },
  { id: 'd16eu', title: '16. Region-specific information: European Union (annual safety report, Regulation (EU) 536/2014, Article 43)', required: true, region: 'EU', template: 'Serious adverse reactions in the period, assessed against the EU RSI in effect at the start of the period ({{rsiEu}}):\n\n{{table:euSars}}\n\nSUSARs (suspected unexpected serious adverse reactions) on this assessment: {{susarsEu}}.' },
  { id: 'd17', title: '17. Late-breaking information', required: true, template: '[Important safety information received after the data lock point, or "None."]' },
  { id: 'd18', title: '18. Overall safety assessment', required: true, template: '18.1 Evaluation of the risks: [new information on known risks and any new risk].\n\n18.2 Benefit-risk considerations: [whether the benefit-risk balance of the trials remains acceptable].' },
  { id: 'd19', title: '19. Summary of important risks', required: true, template: '[Each important identified and potential risk, with what is known and what is being done.]' },
  { id: 'd20', title: '20. Conclusions', required: true, template: '[Conclusions and the actions proposed, including changes to the RSI or to the trials.]' },
]

export const DSUR_FACTS = [
  { key: 'trialsOngoing', label: 'Trials ongoing at the DLP' }, { key: 'trialsCompleted', label: 'Trials completed in the period' },
  { key: 'subjectsDrug', label: 'Subjects on the investigational drug (unblinded, cumulative)' }, { key: 'subjectsBlinded', label: 'Subjects in blinded trials' },
  { key: 'saesInterval', label: 'Serious adverse events in the period' }, { key: 'sarsInterval', label: 'Serious adverse reactions in the period' },
  { key: 'deathsInterval', label: 'Deaths in the period' }, { key: 'dropoutsAe', label: 'Dropouts for adverse events' },
  { key: 'susarsEu', label: 'SUSARs on the EU RSI at the start' }, { key: 'indSafetyReports', label: 'US IND safety reports submitted' },
]

export interface DsurPart {
  product: DevProductId
  /** The RSI version the report uses, by region. */
  rsi: Partial<Record<Region, string | null>>
  inventory: ReturnType<typeof trials>
  saes: string[]; sars: string[]; deaths: string[]; dropouts: Dropout[]
}

const between = (c: DevCase, start: string, dlp: string) => c.onset >= start && c.onset <= dlp
export const rsiAt = (p: Project, region: Region, date: string) => inForce(p.refs, 'RSI', region, date)
export const expected = (p: Project, region: Region, date: string, pt: string) => !!rsiAt(p, region, date)?.terms?.includes(pt)

export function dsurPart(p: Project, start: string, dlp: string): DsurPart {
  const product = devProductOf(p.product.code)
  const cases = devCases(product, dlp).filter((c) => between(c, start, dlp) && c.serious)
  return {
    product, rsi: { US: rsiAt(p, 'US', start)?.version ?? null, EU: rsiAt(p, 'EU', start)?.version ?? null },
    inventory: trials(product, dlp),
    saes: cases.map((c) => c.id), sars: cases.filter((c) => c.related).map((c) => c.id), deaths: cases.filter((c) => c.death).map((c) => c.id), dropouts: dropouts(product, start, dlp),
  }
}

/** Cumulative SAEs by PT: interval and cumulative, all arms (E2F 7.3). */
export function devTabulate(product: DevProductId, start: string, dlp: string): Tabulation {
  const m = new Map<string, TabRow>()
  for (const c of devCases(product, dlp).filter((x) => x.serious)) {
    const r = m.get(c.pt) ?? { soc: c.soc, pt: c.pt, intS: 0, intN: 0, cumS: 0, cumN: 0 }
    r.cumS++; if (c.onset >= start) r.intS++
    m.set(c.pt, r)
  }
  const rows = [...m.values()].sort((a, b) => a.soc.localeCompare(b.soc) || a.pt.localeCompare(b.pt))
  const total = rows.reduce((t, r) => ({ intS: t.intS + r.intS, intN: 0, cumS: t.cumS + r.cumS, cumN: 0 }), { intS: 0, intN: 0, cumS: 0, cumN: 0 })
  return { title: 'Serious adverse events from clinical trials by SOC and PT (all arms, blinded where the trial is blinded)', columns: { intS: 'Serious adverse events in the period', cumS: 'Cumulative serious adverse events' }, query: { kind: 'clinical trial serious adverse events', from: start, to: dlp, cumulativeFrom: 'first trial', filters: 'all studies in the programme; event onset dates', dictionary: DICTIONARY }, rows, total }
}

export function dsurSource(p: Project, start: string, dlp: string): Record<string, number> {
  const x = dsurPart(p, start, dlp), product = x.product
  const all = devCases(product, dlp)
  const sars = all.filter((c) => between(c, start, dlp) && c.serious && c.related)
  const inv = trials(product, dlp)
  return {
    trialsOngoing: inv.filter((t) => t.status === 'ongoing').length, trialsCompleted: inv.filter((t) => t.status === 'completed' && t.end && t.end >= start).length,
    subjectsDrug: inv.filter((t) => !t.blindedNow).reduce((s, t) => s + t.drug, 0), subjectsBlinded: inv.filter((t) => t.blindedNow).reduce((s, t) => s + t.enrolled, 0),
    saesInterval: x.saes.length, sarsInterval: sars.length, deathsInterval: x.deaths.length, dropoutsAe: x.dropouts.length,
    susarsEu: sars.filter((c) => !expected(p, 'EU', start, c.pt)).length,
    indSafetyReports: sars.filter((c) => !expected(p, 'US', c.onset, c.pt)).length,
  }
}

// ---- fields and tables -------------------------------------------------------------------------

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const table = (caption: string, head: string[], rows: (string | number)[][], note = '') => `<table><caption>${esc(caption)}</caption><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v) => `<td>${esc(String(v))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}">None.</td></tr>`}</tbody></table>${note ? `<p class="cap">${esc(note)}</p>` : ''}`

export function dsurFields(x: DsurPart, p: Project, start: string, dlp: string): Record<string, string> {
  const changes = p.refs.filter((r) => r.kind === 'RSI').flatMap((r) => (['US', 'EU', 'IN'] as Region[]).filter((g) => (r.effective[g] ?? '') > start && (r.effective[g] ?? '') <= dlp).map((g) => `${r.version} took effect in ${g === 'IN' ? 'India' : g} on ${long(r.effective[g]!)}`))
  const marketed = !!p.dates.ibd
  return {
    dibd: long(p.dates.dibd), indication: p.product.indication,
    approvalStatus: marketed ? `Approved in the United States on ${long(p.dates.usApproval)} (the international birth date), in the European Union on ${long(p.dates.euApproval)} and in India on ${long(p.dates.indiaApproval)}.` : 'Not approved in any country.',
    rsiAtStart: `${x.rsi.US ?? '[none]'} in the US and ${x.rsi.EU ?? '[none]'} in the EU`,
    rsiChanges: changes.length ? `During the period: ${changes.join('; ')}.` : 'The RSI did not change during the period.',
    rsiEu: x.rsi.EU ?? '[none]',
    marketingExposure: marketed ? 'see the PBRER for the same period (post-marketing exposure from sales).' : 'not applicable; the product is not marketed.',
    marketingFindings: marketed ? 'Post-marketing findings are presented in the PBRER for the same period.' : 'Not applicable; the product is not marketed.',
  }
}

export function dsurTable(k: string, x: DsurPart, p: Project, start: string, dlp: string): string | null {
  const byId = new Map(devCases(x.product, dlp).map((c) => [c.id, c]))
  const cases = (ids: string[]) => ids.map((id) => byId.get(id)).filter((c): c is DevCase => !!c)
  switch (k) {
    case 'inventory': return table('Clinical trials ongoing or completed in the period', ['Study', 'Phase', 'Title', 'Population', 'Started', 'Status at the DLP', 'Countries', 'Enrolled'], x.inventory.filter((t) => !t.end || t.end >= start).map((t) => [t.id, t.phase, t.title, t.population, t.start, t.status + (t.blindedNow ? ' (blinded)' : ''), t.countries, t.enrolled]))
    case 'devExposure': return table('Cumulative subject exposure in the development programme', ['Study', 'Investigational drug', 'Comparator', 'Blinded'], [...x.inventory.map((t) => [t.id, t.blindedNow ? '—' : t.drug, t.blindedNow ? '—' : t.comparator, t.blindedNow ? t.enrolled : '—']), ['Total', x.inventory.filter((t) => !t.blindedNow).reduce((s, t) => s + t.drug, 0), x.inventory.filter((t) => !t.blindedNow).reduce((s, t) => s + t.comparator, 0), x.inventory.filter((t) => t.blindedNow).reduce((s, t) => s + t.enrolled, 0)]])
    case 'sars': return table('Serious adverse reactions in the period', ['Case', 'Study', 'Arm', 'PT', 'Onset', 'Outcome', 'Expected (US RSI at start)', 'Expected (EU RSI at start)'], cases(x.sars).map((c) => [c.id, c.study, c.arm, c.pt, c.onset, c.outcome, expected(p, 'US', start, c.pt) ? 'Yes' : 'No', expected(p, 'EU', start, c.pt) ? 'Yes' : 'No']))
    case 'deaths': return table('Subjects who died in the period', ['Subject', 'Study', 'Arm', 'Cause (PT)', 'Date', 'Related'], cases(x.deaths).map((c) => [c.subject, c.study, c.arm, c.pt, c.onset, c.related ? 'Yes' : 'No']))
    case 'dropouts': return table('Subjects who dropped out because of an adverse event', ['Subject', 'Study', 'Arm', 'Adverse event', 'Date'], x.dropouts.map((d) => [d.subject, d.study, d.arm, d.pt, d.date]))
    case 'usStudyInfo': return table('Enrolment in ongoing studies by age group, sex and race', ['Study', 'Group', 'Subjects'], demographics(x.product, dlp).map((r) => [r.study, r.group, r.n]))
    case 'euSars': return table(`Serious adverse reactions against the EU RSI (${x.rsi.EU ?? 'none'})`, ['Case', 'Study', 'PT', 'Onset', 'Expected', 'SUSAR'], cases(x.sars).map((c) => { const e = expected(p, 'EU', start, c.pt); return [c.id, c.study, c.pt, c.onset, e ? 'Yes' : 'No', e ? 'No' : 'Yes'] }))
    default: return null
  }
}

// ---- rules -------------------------------------------------------------------------------------

export interface DFinding { rule: string; severity: 'high' | 'medium' | 'low'; section?: string; source?: string; message: string }
export const DSUR_RULES = [
  { id: 'REF-02', severity: 'high', text: 'The DSUR uses the RSI in effect at the start of the period, region by region', source: 'E2F 2.6; CTCG Q&A' },
  { id: 'REF-03', severity: 'medium', text: 'RSI changes during the period are described in section 4', source: 'E2F 4' },
  { id: 'CON-06', severity: 'medium', text: 'The region-specific part carries what the region asks (US IND annual report items; EU Article 43)', source: '312.33; Regulation (EU) 536/2014 Art. 43' },
] as const

export function checkDsur(x: DsurPart, d: { tab: Tabulation; facts: Record<string, number | null>; sections: Record<string, string>; start: string; dlp: string }, p: Project, text: (id: string) => string): DFinding[] {
  const out: DFinding[] = []
  const src = dsurSource(p, d.start, d.dlp)
  for (const g of ['US', 'EU'] as Region[]) {
    const want = rsiAt(p, g, d.start)?.version ?? null
    if ((x.rsi[g] ?? null) !== want) out.push({ rule: 'REF-02', severity: 'high', section: 'd4', message: `${g}: the report uses ${x.rsi[g] ?? 'no RSI'}; the RSI in effect in the ${g} at the start of the period (${d.start}) is ${want ?? 'none'}.` })
  }
  for (const r of p.refs.filter((v) => v.kind === 'RSI')) for (const g of ['US', 'EU'] as Region[]) {
    const e = r.effective[g]
    if (e && e > d.start && e <= d.dlp && !new RegExp(r.version.replace(/\s+/g, '\\s+'), 'i').test(text('d4'))) out.push({ rule: 'REF-03', severity: 'medium', section: 'd4', message: `${r.version} took effect in the ${g} during the period (${e}), but section 4 does not describe it.` })
  }
  // CON-06: what each regional part needs.
  const us = d.sections.d16us ?? '', eu = d.sections.d16eu ?? ''
  for (const [t, what] of [['usStudyInfo', 'enrolment by age, sex and race'], ['deaths', 'the subjects who died'], ['dropouts', 'the subjects who dropped out for adverse events']] as const) if (!us.includes(`{{table:${t}}}`)) out.push({ rule: 'CON-06', severity: 'medium', section: 'd16us', message: `The US part lacks ${what} (21 CFR 312.33(b)).` })
  if (!/IND safety report/i.test(text('d16us'))) out.push({ rule: 'CON-06', severity: 'medium', section: 'd16us', message: 'The US part does not give the IND safety reports submitted in the period.' })
  if (!/investigational plan|plan for the coming year|next year/i.test(text('d16us').replace(/\[[^\]]*\]/g, '')) || /\[the studies planned/.test(us)) out.push({ rule: 'CON-06', severity: 'medium', section: 'd16us', message: 'The US part needs the general investigational plan for the coming year (312.33(d)).' })
  if (/\[what changed in the IB/.test(us) || !/Investigator|IB\b/.test(text('d16us'))) out.push({ rule: 'CON-06', severity: 'medium', section: 'd16us', message: 'The US part needs the changes to the Investigator\'s Brochure (312.33(e)).' })
  if (!eu.includes('{{table:euSars}}')) out.push({ rule: 'CON-06', severity: 'medium', section: 'd16eu', message: 'The EU part lacks the serious adverse reactions assessed against the EU RSI.' })
  if (!/SUSAR/i.test(text('d16eu'))) out.push({ rule: 'CON-06', severity: 'medium', section: 'd16eu', message: 'The EU part does not state the SUSARs on the EU RSI.' })
  // NUM-01 and NUM-03 on the SAE tabulation.
  const prev = devTabulate(x.product, d.start, addDays(d.start, -1))
  const prevCum = new Map(prev.rows.map((r) => [r.pt, r.cumS]))
  for (const r of d.tab.rows) { const pc = prevCum.get(r.pt) ?? 0; if (r.cumS !== pc + r.intS) out.push({ rule: 'NUM-01', severity: 'high', source: 'tabulation', message: `${r.pt}: cumulative ${r.cumS}, but the previous cumulative (${pc}) plus the period (${r.intS}) gives ${pc + r.intS}.` }) }
  const sumI = d.tab.rows.reduce((s, r) => s + r.intS, 0), sumC = d.tab.rows.reduce((s, r) => s + r.cumS, 0)
  if (sumI !== d.tab.total.intS) out.push({ rule: 'NUM-03', severity: 'high', source: 'tabulation', message: `The tabulation total for the period is ${d.tab.total.intS}; the rows add up to ${sumI}.` })
  if (sumC !== d.tab.total.cumS) out.push({ rule: 'NUM-03', severity: 'high', source: 'tabulation', message: `The cumulative total is ${d.tab.total.cumS}; the rows add up to ${sumC}.` })
  if (d.facts.saesInterval !== null && d.facts.saesInterval !== undefined && d.facts.saesInterval !== d.tab.total.intS) out.push({ rule: 'NUM-03', severity: 'high', source: 'tabulation', message: `The report gives ${d.facts.saesInterval} serious adverse events in the period; the tabulation totals ${d.tab.total.intS}.` })
  if (d.facts.sarsInterval !== null && d.facts.sarsInterval !== undefined && d.facts.sarsInterval !== x.sars.length) out.push({ rule: 'NUM-03', severity: 'high', source: 'line listing', message: `The report gives ${d.facts.sarsInterval} serious adverse reactions; the line listing holds ${x.sars.length}.` })
  // NUM-04: deaths in the facts, the list and the text.
  if (x.deaths.length !== src.deathsInterval) out.push({ rule: 'NUM-04', severity: 'high', source: 'list of deaths', message: `The list of deaths holds ${x.deaths.length} subject${x.deaths.length === 1 ? '' : 's'}; the data give ${src.deathsInterval}.` })
  if (d.facts.deathsInterval !== null && d.facts.deathsInterval !== undefined && d.facts.deathsInterval !== x.deaths.length) out.push({ rule: 'NUM-04', severity: 'high', source: 'list of deaths', message: `The report gives ${d.facts.deathsInterval} deaths; the list holds ${x.deaths.length}.` })
  const cumDeaths = devCases(x.product, d.dlp).filter((c) => c.death).length
  for (const s of DSUR_SECTIONS) for (const mm of text(s.id).matchAll(/\b(\d+)\s+(?:subjects?\s+|patients?\s+|participants?\s+)?(?:died|deaths?|fatal)\b/gi)) {
    const n = Number(mm[1])
    if (n !== src.deathsInterval && n !== cumDeaths) out.push({ rule: 'NUM-04', severity: 'high', section: s.id, message: `"${mm[0]}" in "${s.title}": the data give ${src.deathsInterval} death${src.deathsInterval === 1 ? '' : 's'} in the period and ${cumDeaths} cumulatively.` })
  }
  // Dropouts: list, facts, data.
  if (x.dropouts.length !== src.dropoutsAe || new Set(x.dropouts.map((v) => v.subject)).size !== x.dropouts.length) out.push({ rule: 'NUM-03', severity: 'high', source: 'dropouts', message: `The dropout list holds ${x.dropouts.length} entries${new Set(x.dropouts.map((v) => v.subject)).size !== x.dropouts.length ? ', with a subject listed twice' : ''}; the disposition data give ${src.dropoutsAe} subjects.` })
  // NUM-02: exposure snapshot against the key figures and the data.
  const snapDrug = x.inventory.filter((t) => !t.blindedNow).reduce((s, t) => s + t.drug, 0), snapBl = x.inventory.filter((t) => t.blindedNow).reduce((s, t) => s + t.enrolled, 0)
  const fresh = trials(x.product, d.dlp)
  for (const t of x.inventory) { const f = fresh.find((v) => v.id === t.id); if (f && (f.drug !== t.drug || f.enrolled !== t.enrolled)) out.push({ rule: 'NUM-02', severity: 'high', source: 'exposure', message: `${t.id}: the exposure table gives ${t.blindedNow ? `${t.enrolled} enrolled` : `${t.drug} on the drug`}; the study data give ${t.blindedNow ? `${f.enrolled} enrolled` : `${f.drug}`}.` }) }
  if (d.facts.subjectsDrug !== null && d.facts.subjectsDrug !== undefined && d.facts.subjectsDrug !== snapDrug) out.push({ rule: 'NUM-02', severity: 'high', source: 'exposure', message: `The report gives ${d.facts.subjectsDrug} subjects on the drug; the exposure table totals ${snapDrug}.` })
  if (d.facts.subjectsBlinded !== null && d.facts.subjectsBlinded !== undefined && d.facts.subjectsBlinded !== snapBl) out.push({ rule: 'NUM-02', severity: 'high', source: 'exposure', message: `The report gives ${d.facts.subjectsBlinded} subjects in blinded trials; the exposure table totals ${snapBl}.` })
  return out
}

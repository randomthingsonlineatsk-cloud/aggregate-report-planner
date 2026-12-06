// The calendar of periodic safety reports a product owes in the US, the EU and India, generated from
// its birth dates, and the rules that check a calendar (CAL-01 to CAL-08, REF-01 and REF-02).
//
// Convention: an interval starts on its birth date (or the day after the previous data lock point)
// and its DLP is the day before the anniversary, so consecutive intervals join with no gap.
//
// Sources: ICH E2C(R2) (PBRER; 70 days for intervals up to 12 months, 90 days for longer); GVP
// Module VII and the EURD list (EU PSUR); 21 CFR 314.80(c)(2) and 600.80(c)(2) (PADER/PAER:
// quarterly for 3 years from US approval, due 30 days after the quarter, then annually, due 60 days
// after the anniversary); FDA guidance, November 2016 (PBRER in place of the PADER under a waiver,
// with no gap when the DLP moves); ICH E2F (DSUR, annual from the DIBD, due 60 days after the DLP;
// an authorised product may use the IBD); 21 CFR 312.33 (IND annual report within 60 days of the
// anniversary; FDA accepts the DSUR in its place); Regulation (EU) 536/2014 Article 43 (annual
// safety report in DSUR format through CTIS); NDCT Rules 2019 Fifth Schedule 1(5)(C) (India PSUR
// every 6 months for 2 years, then annually for 2 years, within 30 days of the period's end).
// Optional regions: Japan, Enforcement Regulations of the PMD Act Article 63(3) and MHLW notice
// 0517-2 of 17 May 2013 (periodic safety reports every 6 months for 2 years, then annually, through
// the re-examination period, counted from a designated date, generally the IBD; due within 70 days,
// or 3 months when the materials from the survey are not in Japanese;
// a PBRER may be attached). Here the 2 years run from the Japanese approval. Canada, Food and Drug
// Regulations C.01.018 (an annual summary report of the previous 12 months, prepared every year and
// submitted only on request; Health Canada prefers IBD-based DLPs and calls completion within 70 days
// common practice). Brazil, RDC 406/2020 and IN 63/2020 Articles 16 to 20 (RPBR in ICH E2C format, on
// the periodicity ANVISA publishes per active substance; due 70 days after the DLP for periods up to
// 12 months, 90 days for longer ones).
import { addDays, addMonths, daysBetween, monthsOf, today } from './dates'
import { eurdById, type EurdEntry } from './eurd'
import { inForce, type Project, type RefKind, type Region } from './project'

export type ReportType = 'PADER' | 'PADER-1x' | 'PBRER' | 'PSUR' | 'DSUR' | 'ASR' | 'INDAR' | 'IN-PSUR' | 'IN-TSR' | 'JP-PSR' | 'CA-ASR' | 'BR-RPBR'
export const TYPE_LABEL: Record<ReportType, string> = {
  PADER: 'PADER', 'PADER-1x': 'One-time PADER (bridging)', PBRER: 'PBRER (US, under waiver)', PSUR: 'EU PSUR (PBRER format)', DSUR: 'DSUR (US, in place of the IND annual report)',
  ASR: 'EU annual safety report (DSUR, CTIS)', INDAR: 'IND annual report', 'IN-PSUR': 'India PSUR', 'IN-TSR': 'India trial status report',
  'JP-PSR': 'Japan periodic safety report (re-examination)', 'CA-ASR': 'Canada annual summary report (prepared; sent on request)', 'BR-RPBR': 'Brazil RPBR (PBRER format)',
}
export const REGION_OF: Record<ReportType, Region> = { PADER: 'US', 'PADER-1x': 'US', PBRER: 'US', PSUR: 'EU', DSUR: 'US', ASR: 'EU', INDAR: 'US', 'IN-PSUR': 'IN', 'IN-TSR': 'IN', 'JP-PSR': 'JP', 'CA-ASR': 'CA', 'BR-RPBR': 'BR' }
/** Reports in one chain must cover time with no gap. */
export const CHAIN: Record<ReportType, string> = { PADER: 'US post-marketing', 'PADER-1x': 'US post-marketing', PBRER: 'US post-marketing', PSUR: 'EU PSUR', DSUR: 'US development', INDAR: 'US development', ASR: 'EU development', 'IN-PSUR': 'India PSUR', 'IN-TSR': 'India trial status', 'JP-PSR': 'Japan periodic safety reports', 'CA-ASR': 'Canada annual summary reports', 'BR-RPBR': 'Brazil RPBR' }
const REF_FOR: Partial<Record<ReportType, RefKind>> = { PBRER: 'CCDS', PSUR: 'CCDS', DSUR: 'RSI', ASR: 'RSI', INDAR: 'RSI', PADER: 'US label', 'PADER-1x': 'US label', 'IN-PSUR': 'India insert', 'JP-PSR': 'CCDS', 'CA-ASR': 'CCDS', 'BR-RPBR': 'CCDS' }

export interface Report {
  id: string; type: ReportType; region: Region; start: string; dlp: string; due: string; months: number
  basis: string; reference: { kind: RefKind; version: string | null } | null
  submittedOn: string | null; removed?: boolean
}

export function dueDays(type: ReportType, months: number, p?: Pick<Project, 'india'>): number {
  switch (type) {
    case 'PBRER': case 'PSUR': return months <= 12 ? 70 : 90
    case 'PADER': return months <= 3 ? 30 : 60
    case 'PADER-1x': return months <= 3 ? 30 : 60
    case 'DSUR': case 'ASR': case 'INDAR': return 60
    case 'IN-PSUR': return 30
    case 'IN-TSR': return p?.india.tsrDueDays ?? 30
    case 'JP-PSR': return 70
    case 'CA-ASR': return 70
    case 'BR-RPBR': return months <= 12 ? 70 : 90
  }
}

/** The due date. Japan allows 3 months instead of 70 days when the materials from the survey are not
 * in Japanese (MHLW notice of 17 May 2013, section 3); the period runs from the end of the survey period. */
export function dueDate(type: ReportType, dlp: string, months: number, p?: Pick<Project, 'india'> & Partial<Pick<Project, 'more'>>): string {
  if (type === 'JP-PSR' && p?.more?.jp?.foreignData) return addMonths(dlp, 3)
  return addDays(dlp, dueDays(type, months, p))
}
export const dueRule = (type: ReportType, months: number, p?: Pick<Project, 'india'> & Partial<Pick<Project, 'more'>>) =>
  type === 'JP-PSR' && p?.more?.jp?.foreignData ? '3 months (survey materials not in Japanese)' : `${dueDays(type, months, p)} days`

/** DLPs of an EURD entry: multiples of the frequency from the reference date; an amendment applies to DLPs after it takes effect. */
export function eurdDlps(e: EurdEntry, until: string): { start: string; dlp: string; months: number; amended: boolean }[] {
  const out: { start: string; dlp: string; months: number; amended: boolean }[] = []
  const effective = e.amendment ? addMonths(e.amendment.published, 6) : null
  let start = e.referenceDate, k = 1, freq = e.frequencyMonths, amended = false
  while (start <= until && out.length < 400) {
    let dlp = addDays(addMonths(e.referenceDate, k * freq), -1)
    if (!amended && effective && e.amendment && dlp > effective) {
      amended = true; freq = e.amendment.frequencyMonths
      k = 1; while (addDays(addMonths(e.referenceDate, k * freq), -1) <= addDays(start, -1)) k++
      dlp = addDays(addMonths(e.referenceDate, k * freq), -1)
    }
    out.push({ start, dlp, months: monthsOf(start, dlp), amended }); start = addDays(dlp, 1); k++
  }
  return out
}

function mk(p: Project, type: ReportType, start: string, dlp: string, basis: string, n: number): Report {
  const months = monthsOf(start, dlp), region = REGION_OF[type]
  const kind = REF_FOR[type]
  const due = dueDate(type, dlp, months, p)
  const ref = kind ? inForce(p.refs, kind, region, start) : null
  return { id: `${type}-${dlp}-${n}`, type, region, start, dlp, due, months, basis, reference: kind ? { kind, version: ref?.version ?? null } : null, submittedOn: null }
}

/** Every report the project owes from the birth dates up to the end of the planning window (with history before it). */
export function generate(p: Project): Report[] {
  const out: Report[] = [], until = p.window.to, d = p.dates
  // US post-marketing: PADER, then a PBRER under a waiver.
  if (d.usApproval) {
    const paders: Report[] = []
    for (let k = 1, start = d.usApproval; start <= until && k < 200; k++) {
      const months = k <= 12 ? 3 * k : 36 + 12 * (k - 12)
      const dlp = addDays(addMonths(d.usApproval, months), -1)
      paders.push(mk(p, 'PADER', start, dlp, k <= 12 ? `Quarterly for 3 years from US approval (${d.usApproval}), quarter ${k}` : `Annual from the approval anniversary`, k))
      start = addDays(dlp, 1)
    }
    const w = p.us.waiver
    if (w && w.firstDlp) {
      const pbStart = addMonths(addDays(w.firstDlp, 1), -w.months)
      let kept = w.gap === 'overlap' ? paders.filter((r) => r.start < pbStart) : paders.filter((r) => r.dlp < pbStart)
      if (!kept.length) kept = []
      out.push(...kept)
      const last = kept[kept.length - 1]
      let firstStart = pbStart
      if (last && addDays(last.dlp, 1) < pbStart) {
        if (w.gap === 'one-time PADER') out.push(mk(p, 'PADER-1x', addDays(last.dlp, 1), addDays(pbStart, -1), 'Bridges the gap between the last PADER and the first PBRER under the waiver', 1))
        if (w.gap === 'extend') firstStart = addDays(last.dlp, 1)
      }
      for (let k = 0, start = firstStart; start <= until && k < 200; k++) {
        const dlp = addDays(addMonths(addDays(w.firstDlp, 1), k * w.months), -1)
        out.push(mk(p, 'PBRER', start, dlp, k === 0 && firstStart !== pbStart ? `First PBRER under the waiver of ${w.granted}, extended back to the last PADER` : `Waiver of ${w.granted}: PBRER every ${w.months} months, DLP ${w.firstDlp.slice(5)}`, k + 1))
        start = addDays(dlp, 1)
      }
    } else out.push(...paders)
  }
  // EU PSUR from the EURD list.
  const e = p.eurdCustom ?? eurdById(p.eurdId)
  if (e && d.euApproval) {
    eurdDlps(e, until).forEach((x, i) => {
      if (x.dlp < d.euApproval) return
      out.push(mk(p, 'PSUR', x.start < d.euApproval && i === 0 ? x.start : x.start, x.dlp, x.amended ? `EURD entry ${e.procedure}, amended frequency (${x.months} months), in force ${addMonths(e.amendment!.published, 6)}` : `EURD entry ${e.procedure}: reference date ${e.referenceDate}, every ${e.frequencyMonths} months`, i + 1))
    })
  }
  // India PSUR: 6-monthly for 2 years, then annual for 2 (longer if the licensing authority extends it).
  if (d.indiaApproval) {
    const end = p.india.psurExtendedTo ?? addDays(addMonths(d.indiaApproval, 48), -1)
    for (let k = 1, start = d.indiaApproval; k < 60; k++) {
      const months = k <= 4 ? 6 * k : 24 + 12 * (k - 4)
      const dlp = addDays(addMonths(d.indiaApproval, months), -1)
      if (dlp > end && k > 1) break
      out.push(mk(p, 'IN-PSUR', start, dlp, k <= 4 ? `Every 6 months for 2 years from India approval (${d.indiaApproval})` : k <= 6 ? 'Annually for the next 2 years' : 'Annually, extended by the licensing authority', k))
      start = addDays(dlp, 1)
    }
  }
  // Optional regions.
  const m = p.more ?? {}
  if (m.jp?.approval) {
    const end = addDays(addMonths(m.jp.approval, 12 * m.jp.reexamYears), -1), switchAt = addMonths(m.jp.approval, 24), anchor = m.jp.anchor || d.ibd || m.jp.approval
    const dlps: string[] = []
    for (let k = 1; k < 400; k++) { const dlp = addDays(addMonths(anchor, 6 * k), -1); if (dlp < m.jp.approval) continue; if (dlp > switchAt && (6 * k) % 12 !== 0) continue; dlps.push(dlp); if (dlp >= end || dlp > until) break }
    let start = m.jp.approval
    dlps.forEach((x, i) => { const dlp = x > end ? end : x; out.push(mk(p, 'JP-PSR', start, dlp, i === 0 || dlp <= switchAt ? `Every 6 months for 2 years from Japanese approval (${m.jp!.approval}), DLPs on the designated date (${anchor})` : `Annually after the first 2 years, until re-examination ends (${end})`, i + 1)); start = addDays(dlp, 1) })
  }
  if (m.ca?.firstSale) {
    const anchor = m.ca.anchor || d.ibd || m.ca.firstSale
    let start = m.ca.firstSale
    for (let k = 1; k < 200 && start <= until; k++) { const dlp = addDays(addMonths(anchor, 12 * k), -1); if (dlp < start) continue; out.push(mk(p, 'CA-ASR', start, dlp, `Prepared every year from the first sale in Canada (${m.ca.firstSale}), DLP on ${anchor.slice(5)}; sent to Health Canada only on request`, k)); start = addDays(dlp, 1) }
  }
  if (m.br?.approval && m.br.firstDlp && m.br.months > 0) {
    let start = m.br.approval
    for (let k = 0, n = 1; k < 200 && start <= until; k++) { const dlp = addDays(addMonths(addDays(m.br.firstDlp, 1), m.br.months * k), -1); if (dlp < start) continue; out.push(mk(p, 'BR-RPBR', start, dlp, `ANVISA list for ${p.product.inn}: every ${m.br.months} months, DLP ${m.br.firstDlp.slice(5)}`, n++)); start = addDays(dlp, 1) }
  }
  // Development: DSUR (US: in place of the IND annual report), EU annual safety report, India trial status.
  if (d.trialsEnd) {
    const anchor = p.dsur.basis === 'IBD' && d.ibd ? d.ibd : d.dibd
    if (anchor) {
      for (let k = 1, start = anchor; start <= d.trialsEnd && start <= until; k++) {
        const dlp = addDays(addMonths(anchor, 12 * k), -1)
        const basis = p.dsur.basis === 'IBD' ? `Annual on the IBD (${d.ibd}), as E2F allows for an authorised product` : `Annual on the DIBD (${d.dibd})`
        if (p.dsur.replacesIndAnnualReport) out.push(mk(p, 'DSUR', start, dlp, basis, k))
        if (p.dsur.euTrials) out.push(mk(p, 'ASR', start, dlp, `${basis}; Regulation (EU) 536/2014 Article 43`, k))
        start = addDays(dlp, 1)
      }
    }
    if (!p.dsur.replacesIndAnnualReport && d.indDate) {
      for (let k = 1, start = d.indDate; start <= d.trialsEnd && start <= until; k++) {
        const dlp = addDays(addMonths(d.indDate, 12 * k), -1)
        out.push(mk(p, 'INDAR', start, dlp, `Annual from the IND effective date (${d.indDate}), 21 CFR 312.33`, k)); start = addDays(dlp, 1)
      }
    }
    if (p.india.tsrStart && p.india.tsrMonths > 0) {
      for (let k = 1, start = p.india.tsrStart; start <= d.trialsEnd && start <= until; k++) {
        const dlp = addDays(addMonths(p.india.tsrStart, p.india.tsrMonths * k), -1)
        out.push(mk(p, 'IN-TSR', start, dlp, `Every ${p.india.tsrMonths} months, as the licensing authority's permission sets (the Rules give no periodicity)`, k)); start = addDays(dlp, 1)
      }
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due) || a.region.localeCompare(b.region))
}

/** The calendar after the learner's edits; reports due before today count as submitted on time unless an edit says otherwise. */
export function applyOverrides(p: Project, expected: Report[], now = today()): Report[] {
  return expected.map((r) => {
    const o = p.overrides[r.id] ?? {}
    const dlp = o.dlp ?? r.dlp, months = monthsOf(r.start, dlp)
    const submittedOn = o.notSubmitted ? null : o.submittedOn !== undefined ? o.submittedOn : r.due < now ? r.due : null
    return { ...r, dlp, months, due: o.due ?? r.due, submittedOn, removed: !!o.removed, reference: r.reference ? { ...r.reference, version: o.refVersion ?? r.reference.version } : null }
  })
}

export const inWindow = (r: Report, w: { from: string; to: string }) => (r.dlp >= w.from && r.dlp <= w.to) || (r.due >= w.from && r.due <= w.to)

// ---- rules --------------------------------------------------------------------------------

export type Severity = 'high' | 'medium' | 'low'
export interface Finding { rule: string; severity: Severity; report?: string; message: string }

export const RULES: { id: string; severity: Severity; text: string; source: string }[] = [
  { id: 'CAL-01', severity: 'high', text: 'Every report the product owes in a region appears in the calendar', source: '314.80(c)(2); GVP VII; Fifth Schedule; E2F' },
  { id: 'CAL-02', severity: 'high', text: 'Each DLP follows its birth date (US approval, DIBD or IBD, India approval) or a recorded waiver', source: 'E2C(R2) 3.2; E2F 2.3; FDA 2016 guidance' },
  { id: 'CAL-03', severity: 'high', text: 'No gap between consecutive intervals; overlaps only where the region allows', source: 'FDA 2016 guidance; GVP VII' },
  { id: 'CAL-04', severity: 'high', text: 'Due date = DLP + 70 or 90 (PBRER/PSUR), 30 or 60 (PADER), 60 (DSUR, IND annual report), 30 (India PSUR)', source: 'GVP VII; 314.80; Fifth Schedule; E2F' },
  { id: 'CAL-05', severity: 'high', text: 'Periodicity changes on schedule (PADER after 3 years; India PSUR after 2 years and ends after 4)', source: '314.80; Fifth Schedule' },
  { id: 'CAL-06', severity: 'high', text: 'EU reports follow the substance\'s EURD entry; an amendment applies 6 months after publication', source: 'Directive 2001/83/EC Art. 107c; EURD list' },
  { id: 'CAL-07', severity: 'low', text: 'Clash: three or more reports due within 14 days', source: 'Planning practice' },
  { id: 'CAL-08', severity: 'high', text: 'A missed deadline or a late submission is flagged with the days late', source: 'Each region\'s rule' },
  { id: 'REF-01', severity: 'high', text: 'The PBRER uses the CCDS version in force at the start of the interval', source: 'E2C(R2) 4' },
  { id: 'REF-02', severity: 'high', text: 'The DSUR uses the RSI in effect at the start of the period, per region', source: 'E2F 2.6; CTCG Q&A' },
]

const name = (r: Report) => `${TYPE_LABEL[r.type]} (DLP ${r.dlp})`

export function check(p: Project, expected: Report[], actual: Report[], now = today()): Finding[] {
  const out: Finding[] = []
  const live = actual.filter((r) => !r.removed)
  const exp = new Map(expected.map((r) => [r.id, r]))
  for (const r of actual) if (r.removed && inWindow(r, p.window)) out.push({ rule: 'CAL-01', severity: 'high', report: r.id, message: `${name(r)} is missing from the calendar: ${r.basis}.` })
  for (const r of live) {
    const e = exp.get(r.id)!
    if (r.dlp !== e.dlp) {
      if (r.region === 'EU' && r.type === 'PSUR') out.push({ rule: 'CAL-06', severity: 'high', report: r.id, message: `${TYPE_LABEL[r.type]}: DLP ${r.dlp} does not follow the EURD entry, which sets ${e.dlp}.` })
      else out.push({ rule: 'CAL-02', severity: 'high', report: r.id, message: `${TYPE_LABEL[r.type]}: DLP ${r.dlp} does not follow its birth date or waiver; expected ${e.dlp} (${e.basis}).` })
      if ((r.type === 'PADER' || r.type === 'IN-PSUR') && r.months !== e.months) out.push({ rule: 'CAL-05', severity: 'high', report: r.id, message: `${TYPE_LABEL[r.type]}: a ${r.months}-month interval where the schedule gives ${e.months} months at this point.` })
    }
    const want = dueDate(r.type, r.dlp, r.months, p)
    if (r.due !== want) out.push({ rule: 'CAL-04', severity: 'high', report: r.id, message: `${name(r)}: due ${r.due}, but DLP + ${dueRule(r.type, r.months, p)} = ${want}.` })
    if (r.submittedOn && r.submittedOn > r.due) out.push({ rule: 'CAL-08', severity: 'high', report: r.id, message: `${name(r)} was submitted ${daysBetween(r.due, r.submittedOn)} days late (${r.submittedOn}; due ${r.due}).` })
    if (!r.submittedOn && r.due < now) out.push({ rule: 'CAL-08', severity: 'high', report: r.id, message: `${name(r)} is overdue by ${daysBetween(r.due, now)} days (due ${r.due}).` })
    if (r.reference && e.reference && r.reference.version !== e.reference.version) {
      if (r.type === 'PBRER' || r.type === 'PSUR') out.push({ rule: 'REF-01', severity: 'high', report: r.id, message: `${name(r)} uses CCDS ${r.reference.version}; the CCDS in force at the start of the interval (${r.start}) is ${e.reference.version ?? 'none'}.` })
      if (r.type === 'DSUR' || r.type === 'ASR' || r.type === 'INDAR') out.push({ rule: 'REF-02', severity: 'high', report: r.id, message: `${name(r)} uses ${r.reference.version} as the RSI; in ${r.region} the RSI in effect at the start of the period (${r.start}) is ${e.reference.version ?? 'none'}.` })
    }
  }
  // Gaps and overlaps within each chain.
  const chains = new Map<string, Report[]>()
  for (const r of live) chains.set(`${CHAIN[r.type]}`, [...(chains.get(CHAIN[r.type]) ?? []), r])
  for (const [chain, rs] of chains) {
    rs.sort((a, b) => a.start.localeCompare(b.start) || a.dlp.localeCompare(b.dlp))
    for (let i = 1; i < rs.length; i++) {
      const a = rs[i - 1], b = rs[i]
      if (!inWindow(b, p.window) && !inWindow(a, p.window)) continue
      const next = addDays(a.dlp, 1)
      if (b.start > next) out.push({ rule: 'CAL-03', severity: 'high', report: b.id, message: `${chain}: a gap from ${next} to ${addDays(b.start, -1)} between ${name(a)} and ${name(b)}.` })
      else if (b.start < next) {
        const allowed = chain === 'US post-marketing' && a.type === 'PADER' && b.type === 'PBRER' && p.us.waiver?.gap === 'overlap'
        if (!allowed) out.push({ rule: 'CAL-03', severity: 'high', report: b.id, message: `${chain}: ${name(a)} and ${name(b)} overlap from ${b.start} to ${a.dlp}.` })
      }
      if (b.type === 'PBRER' && a.type !== 'PBRER' && p.us.waiver?.gap === 'extend' && p.us.waiver) {
        const normal = addMonths(addDays(p.us.waiver.firstDlp, 1), -p.us.waiver.months)
        const ext = daysBetween(b.start, normal)
        if (ext > 0 && addMonths(b.start, 3) < normal) out.push({ rule: 'CAL-03', severity: 'high', report: b.id, message: `The first PBRER under the waiver is extended back ${ext} days to close the gap; FDA allows an extension of up to 3 months. Use a one-time PADER or an overlap instead.` })
      }
    }
  }
  // Clashes: three or more reports due within 14 days.
  const due = live.filter((r) => inWindow(r, p.window)).sort((a, b) => a.due.localeCompare(b.due))
  for (let i = 0; i < due.length; i++) {
    const group = due.filter((r) => r.due >= due[i].due && daysBetween(due[i].due, r.due) <= 14)
    if (group.length >= 3) {
      out.push({ rule: 'CAL-07', severity: 'low', report: due[i].id, message: `${group.length} reports due between ${group[0].due} and ${group[group.length - 1].due}: ${group.map((r) => TYPE_LABEL[r.type]).join('; ')}.` })
      i += group.length - 1
    }
  }
  return out
}

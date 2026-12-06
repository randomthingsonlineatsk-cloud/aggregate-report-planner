// Bridging and addendum reports, and what replaced them. ICH E2C(R1)'s 2003 addendum let a company
// fill a gap between its international PSUR and a national date with a "summary bridging report" or
// an "addendum report". E2C(R2) dropped both: each PBRER is stand-alone, with interval and cumulative
// data (2.8.2), and regulators normally accept IBD-based DLPs; where a national date differs, the MAH
// discusses it with that authority (2.8.2), and a regulator wanting 6-monthly reports may accept
// 12-month ones. In the EU, GVP Module VII.B.3: "summary bridging reports and addendum reports,
// introduced in ICH-E2C(R1) guideline, will not be accepted."
// This module shows, for each regional report, whether a PBRER the company already writes on the
// IBD cycle can be reused, or whether a stand-alone report is needed (rule BRG-01 for EU PSURs that
// call themselves addenda or bridging reports; BRG-02 for regional reports with no matching PBRER).
import { addDays } from './dates'
import { TYPE_LABEL, type Report } from './calendar'

export type Fit = 'reuse' | 'two-six-month' | 'attach' | 'stand-alone' | 'own format'
export interface Coverage { report: Report; fit: Fit; pbrers: Report[]; advice: string }

/** The PBRERs the company writes anyway: the EU PSURs and the US PBRERs under a waiver. */
export const masterPbrers = (rs: Report[]) => rs.filter((r) => !r.removed && (r.type === 'PSUR' || r.type === 'PBRER'))

export function coverage(rs: Report[]): Coverage[] {
  const master = masterPbrers(rs)
  const byDlp = (dlp: string) => master.filter((m) => m.dlp === dlp)
  const out: Coverage[] = []
  for (const r of rs.filter((x) => !x.removed && ['JP-PSR', 'CA-ASR', 'BR-RPBR', 'IN-PSUR'].includes(x.type))) {
    const same = byDlp(r.dlp)
    if (r.type === 'IN-PSUR') { out.push({ report: r, fit: 'own format', pbrers: same, advice: 'India: the PSUR follows the Fifth Schedule of the NDCT Rules 2019 on its own 6-monthly then annual cycle from the Indian approval; a PBRER with the same DLP can supply most of the content, but the report is written for India.' }); continue }
    // A PBRER can stand in only if it locks on the same day and covers the whole regional period.
    const whole = same.filter((m) => m.start <= r.start)
    if (whole.length) {
      const longer = whole[0].start < r.start
      out.push({ report: r, fit: 'reuse', pbrers: whole, advice: `Use the ${TYPE_LABEL[whole[0].type]} with the same DLP (${r.dlp}), with a regional appendix if the authority asks for one. No bridging is needed.${longer ? ` It covers a longer period (from ${whole[0].start}); an authority that wants shorter periods may accept it by agreement (E2C(R2) 2.8.2).` : ''}` }); continue
    }
    if (r.type === 'CA-ASR') {
      const firstHalf = master.find((m) => m.start === r.start && m.months === 6), secondHalf = firstHalf && master.find((m) => m.start === addDays(firstHalf.dlp, 1) && m.dlp === r.dlp && m.months === 6)
      if (firstHalf && secondHalf) { out.push({ report: r, fit: 'two-six-month', pbrers: [firstHalf, secondHalf], advice: 'Health Canada accepts two consecutive 6-month reports prepared for another authority as the annual summary report.' }); continue }
    }
    if (r.type === 'JP-PSR') {
      const latest = master.filter((m) => m.dlp <= r.dlp).sort((a, b) => b.dlp.localeCompare(a.dlp))[0]
      out.push({ report: r, fit: 'attach', pbrers: latest ? [latest] : [], advice: `Japan: the periodic safety report covers its own survey period; the most recent PBRER on the same ingredient${latest ? ` (DLP ${latest.dlp})` : ''} can be attached in place of item-by-item foreign data (MHLW notice of 17 May 2013). To reuse one PBRER fully, ask for the designated date to be the IBD.` }); continue
    }
    out.push({ report: r, fit: 'stand-alone', pbrers: [], advice: `No PBRER locks on ${r.dlp}. Write a stand-alone report for ${r.start} to ${r.dlp} with interval and cumulative data, or agree a different DLP with the authority (E2C(R2) 2.8.2). Do not send an older PBRER with a "bridging" or "addendum" report: E2C(R2) has no such reports and the EU does not accept them (GVP VII.B.3).` })
  }
  return out.sort((a, b) => a.report.dlp.localeCompare(b.report.dlp))
}

export const BRG_RULES = [
  { id: 'BRG-01', severity: 'high' as const, text: 'An EU PSUR presented as a summary bridging or addendum report (GVP VII.B.3: not accepted)' },
  { id: 'BRG-02', severity: 'medium' as const, text: 'A regional report with no PBRER on its DLP: plan a stand-alone report' },
]
export const BRIDGING_WORDS = /\b(summary bridging report|bridging report|addendum report)\b/i

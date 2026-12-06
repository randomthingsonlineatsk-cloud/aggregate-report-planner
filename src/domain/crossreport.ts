// Cross-report consistency: a company QC check, not a regulatory requirement. When a DSUR and a PBRER
// share a data lock point (ICH E2F 2.2 allows the DSUR to follow the IBD so the two are synchronised),
// readers compare them: the same trial exposure, the same cumulative serious adverse events from
// trials and the same important risks should appear in both, or the difference should be explained
// (for example, E2F 6.1 lets a blinded trial's arms be estimated from the randomisation scheme, with
// the method stated). Each E2F/E2C(R2) report must still stand alone (E2F 1.4).
// Rules XR-01 to XR-04.
import { categoryAt, OSTREVIA_RISKS } from './pbrer'
import type { Project } from './project'
import { sectionHtml, type Draft } from './reports'
import type { Severity } from './calendar'

export interface XFinding { rule: string; severity: Severity; key: string; pbrer: string; dsur: string; message: string }
export const XR_RULES: { id: string; severity: Severity; text: string }[] = [
  { id: 'XR-01', severity: 'medium', text: 'Same DLP, different cumulative trial exposure in the PBRER (5.1) and the DSUR (6.1)' },
  { id: 'XR-02', severity: 'medium', text: 'Same DLP, different cumulative serious adverse events from trials (PBRER 6.2, DSUR 7)' },
  { id: 'XR-03', severity: 'medium', text: 'An important risk named in one report and not the other' },
  { id: 'XR-04', severity: 'low', text: 'Periods overlap but the DLPs differ: the figures cannot be compared (E2F 2.2 allows synchronising the DSUR with the IBD)' },
]

const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').toLowerCase()
const tokens = (name: string) => name.toLowerCase().split(/,| including | and /).map((s) => s.replace(/^serious /, '').trim()).filter((s) => s.length > 3)
export const mentions = (text: string, risk: string) => tokens(risk).some((t) => text.includes(t))

export function crossCheck(drafts: Draft[], p: Project): XFinding[] {
  const out: XFinding[] = []
  const pbs = drafts.filter((d) => d.type === 'PBRER'), dss = drafts.filter((d) => d.type === 'DSUR')
  const risks = p.risks ?? OSTREVIA_RISKS
  for (const a of pbs) for (const b of dss) {
    if (a.start > b.dlp || b.start > a.dlp) continue
    const pair = `${a.calId}|${b.calId}`
    const base = { pbrer: a.title, dsur: b.title }
    if (a.dlp !== b.dlp) { out.push({ ...base, rule: 'XR-04', severity: 'low', key: `${pair}|XR-04`, message: `The PBRER (to ${a.dlp}) and the DSUR (to ${b.dlp}) overlap but lock on different dates, so their cumulative figures cannot be compared.` }); continue }
    const pt = a.facts.trialSubjects, dd = b.facts.subjectsDrug, db = b.facts.subjectsBlinded
    if (pt != null && dd != null && pt !== dd && pt !== dd + (db ?? 0)) out.push({ ...base, rule: 'XR-01', severity: 'medium', key: `${pair}|XR-01`, message: `The PBRER gives ${pt} subjects exposed to the drug in trials; the DSUR gives ${dd} on the drug${db ? ` plus ${db} in blinded trials` : ''}. Align them, or explain the difference (for example a blinded trial estimated from the randomisation ratio) and state the method in both.` })
    const ps = a.facts.studySaesCumulative, ds = b.tab?.total?.cumS
    if (ps != null && ds != null && ps !== ds) out.push({ ...base, rule: 'XR-02', severity: 'medium', key: `${pair}|XR-02`, message: `The PBRER counts ${ps} serious adverse events from trials (cumulative); the DSUR's cumulative tabulation counts ${ds}. Same DLP, same trials: align them or explain why they differ.` })
    const ta = plain(Object.entries(a.sections).filter(([k]) => ['s16', 's19', 'exec'].includes(k)).map(([, v]) => sectionHtml(a, p, v)).join(' '))
    const tb = plain(Object.entries(b.sections).filter(([k]) => ['d18', 'd19', 'exec'].includes(k)).map(([, v]) => sectionHtml(b, p, v)).join(' '))
    for (const r of risks) {
      const c = categoryAt(r, a.dlp)
      if (c !== 'important identified risk' && c !== 'important potential risk') continue
      const inA = mentions(ta, r.name), inB = mentions(tb, r.name)
      if (inA !== inB) out.push({ ...base, rule: 'XR-03', severity: 'medium', key: `${pair}|XR-03|${r.id}`, message: `"${r.name}" (${c}) is in the ${inA ? 'PBRER (sections 16 and 19)' : 'DSUR (sections 18 and 19)'} but not in the ${inA ? 'DSUR (sections 18 and 19)' : 'PBRER (sections 16 and 19)'}.` })
    }
  }
  return out
}

/** Findings not yet explained. */
export const openCross = (fs: XFinding[], notes: Record<string, string> | undefined) => fs.filter((f) => !(notes?.[f.key] ?? '').trim())

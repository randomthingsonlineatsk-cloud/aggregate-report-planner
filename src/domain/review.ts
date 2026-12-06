// Review, versions and sign-off. A report moves from draft to review to signed off. Rule REV-01
// (company QC practice): sign-off needs every high finding resolved, a reason for every medium
// finding, every comment resolved, and a reviewer who is not the author. An EU PSUR is signed off
// by the EU QPPV, who is responsible for pharmacovigilance in the EEA (GVP Module I).
import type { Project } from './project'
import { checkDraft, sectionsFor, type Draft, type NumFinding } from './reports'
import { auditOf, logEvent, verifyChain } from './audit'
import type { Signature } from './signatures'

export type Role = 'Medical reviewer' | 'Safety physician' | 'EU QPPV'
export const ROLES: Role[] = ['Medical reviewer', 'Safety physician', 'EU QPPV']
export interface Comment { id: string; section: string; by: string; text: string; created: string; resolved: boolean; reply: string }
export interface Version { n: number; savedUtc: string; by: string; note: string; sections: Record<string, string>; facts: Record<string, number | null> }
export interface Review {
  author: string; reviewer: string; role: Role; stage: 'draft' | 'in review' | 'signed off'
  comments: Comment[]; versions: Version[]; reasons: Record<string, string>
  signoff: { by: string; role: Role; date: string; version: number; medium: number; signature?: Signature } | null
  /** Electronic signatures given on this report (Part 11 style), newest last. */
  signatures?: Signature[]
}

export const emptyReview = (author = ''): Review => ({ author, reviewer: '', role: 'Medical reviewer', stage: 'draft', comments: [], versions: [], reasons: {}, signoff: null })
export const reviewOf = (d: Draft): Review => d.review ?? emptyReview()
export const withReview = (d: Draft, r: Review): Draft => ({ ...d, review: r })

/** A stable key for a finding, so a reason stays attached while the finding exists. */
export const findingKey = (f: NumFinding) => `${f.rule}|${f.section ?? f.source ?? ''}|${f.message}`
const same = (a: string, b: string) => a.trim().toLowerCase().replace(/\s+/g, ' ') === b.trim().toLowerCase().replace(/\s+/g, ' ')
export const isEuPsur = (d: Draft) => d.type === 'PBRER' && d.pb?.region === 'EU'

export function saveVersion(d: Draft, by: string, note: string): Draft {
  const r = reviewOf(d)
  const v: Version = { n: (r.versions.at(-1)?.n ?? 0) + 1, savedUtc: new Date().toISOString(), by, note, sections: { ...d.sections }, facts: { ...d.facts } }
  return withReview(d, { ...r, versions: [...r.versions, v] })
}

/** The REV-01 findings: what still blocks sign-off. */
export function signoffBlocks(d: Draft, p: Project): NumFinding[] {
  const r = reviewOf(d), f = checkDraft(d, p), out: NumFinding[] = []
  const high = f.filter((x) => x.severity === 'high')
  if (high.length) out.push({ rule: 'REV-01', severity: 'high', source: 'sign-off', message: `${high.length} high finding${high.length === 1 ? '' : 's'} still open; sign-off needs every one resolved.` })
  const noReason = f.filter((x) => x.severity === 'medium' && !(r.reasons[findingKey(x)] ?? '').trim())
  if (noReason.length) out.push({ rule: 'REV-01', severity: 'high', source: 'sign-off', message: `${noReason.length} medium finding${noReason.length === 1 ? '' : 's'} without a reason; give one for each, or fix it.` })
  if (!r.author.trim()) out.push({ rule: 'REV-01', severity: 'high', source: 'sign-off', message: 'Name the author.' })
  if (!r.reviewer.trim()) out.push({ rule: 'REV-01', severity: 'high', source: 'sign-off', message: 'Name the reviewer.' })
  else if (same(r.reviewer, r.author)) out.push({ rule: 'REV-01', severity: 'high', source: 'sign-off', message: 'The reviewer must not be the author.' })
  if (isEuPsur(d) && r.role !== 'EU QPPV') out.push({ rule: 'REV-01', severity: 'high', source: 'sign-off', message: 'An EU PSUR is signed off by the EU QPPV.' })
  const open = r.comments.filter((c) => !c.resolved)
  if (open.length) out.push({ rule: 'REV-01', severity: 'high', source: 'sign-off', message: `${open.length} review comment${open.length === 1 ? '' : 's'} still open.` })
  const chain = verifyChain(auditOf(d).entries)
  if (!chain.ok) out.push({ rule: 'AUD-01', severity: 'high', source: 'audit trail', message: `The audit trail is broken at entry ${chain.brokenAt}: an entry was changed or removed after it was recorded.` })
  if (r.stage === 'draft') out.push({ rule: 'REV-01', severity: 'high', source: 'sign-off', message: 'Send the report for review first: that saves the version the reviewer reads.' })
  return out
}

const signed = (d: Draft, sig?: Signature) => (sig ? logEvent(withReview(d, { ...reviewOf(d), signatures: [...(reviewOf(d).signatures ?? []), sig] }), { user: sig.by, action: 'sign', target: `version ${sig.version}`, before: '', after: `${sig.meaning} (${sig.method})`, reason: '' }) : d)

/** Send for review; with the author's signature (meaning Authorship) when given. */
export function sendForReview(d: Draft, sig?: Signature): Draft {
  const v = saveVersion(d, reviewOf(d).author || 'author', 'Sent for review')
  const s = withReview(v, { ...reviewOf(v), stage: 'in review' })
  return signed(s, sig && { ...sig, version: reviewOf(s).versions.at(-1)!.n })
}

/** Sign off; with the reviewer's signature (meaning Approval) when given. */
export function signOff(d: Draft, p: Project, date = new Date().toISOString().slice(0, 10), sig?: Signature): Draft {
  if (signoffBlocks(d, p).length) throw new Error('Sign-off is blocked: see the REV-01 findings.')
  const r = reviewOf(d)
  const medium = checkDraft(d, p).filter((x) => x.severity === 'medium').length
  const v = saveVersion(d, r.reviewer, `Signed off by ${r.reviewer} (${r.role})`)
  const rv = reviewOf(v), n = rv.versions.at(-1)!.n
  const s = sig && { ...sig, version: n }
  return { ...signed(withReview(v, { ...rv, stage: 'signed off', signoff: { by: r.reviewer, role: r.role, date, version: n, medium, signature: s } }), s), status: 'final' }
}

export function reopen(d: Draft, by = 'author', reason = ''): Draft {
  const r = reviewOf(d)
  const x = { ...withReview(d, { ...r, stage: 'draft' as const, signoff: null }), status: 'draft' as const }
  return logEvent(x, { user: by, action: 'reopen', target: 'report', before: 'signed off', after: 'draft', reason })
}

/** Word-level differences between two texts: runs of [kind, text], kind '=' same, '+' added, '-' removed. */
export function diffWords(a: string, b: string): [string, string][] {
  const x = a.split(/(\s+)/), y = b.split(/(\s+)/)
  if (x.length * y.length > 400000) return a === b ? [['=', a]] : [['-', a], ['+', b]]
  const m = x.length, n = y.length, L = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1))
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const out: [string, string][] = []
  const push = (k: string, t: string) => { if (out.length && out[out.length - 1][0] === k) out[out.length - 1][1] += t; else out.push([k, t]) }
  let i = 0, j = 0
  while (i < m && j < n) { if (x[i] === y[j]) { push('=', x[i]); i++; j++ } else if (L[i + 1][j] >= L[i][j + 1]) push('-', x[i++]); else push('+', y[j++]) }
  while (i < m) push('-', x[i++]); while (j < n) push('+', y[j++])
  return out
}

/** Sections that changed between two versions. */
export const changedSections = (d: Draft, a: Version, b: Version) => sectionsFor(d).filter((s) => (a.sections[s.id] ?? '') !== (b.sections[s.id] ?? ''))

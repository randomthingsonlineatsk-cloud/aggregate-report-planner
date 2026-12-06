// The audit trail of a report, modelled on 21 CFR 11.10(e) and EU GMP Annex 11 section 9: a
// computer-generated, time-stamped record of who created, changed or signed what, which keeps the
// old value next to the new one and never overwrites an earlier entry. Once a report is in review,
// each change needs a reason. Entries are chained by hash (each entry's hash covers the one before),
// so an entry edited or removed afterwards breaks the chain (rule AUD-01).
// Training model only: a browser app cannot make records secure the way a validated system must.
import { hash } from './hash'
import type { Draft } from './reports'
import { reviewOf } from './review'

export type AuditAction = 'create' | 'edit' | 'review' | 'comment' | 'version' | 'status' | 'sign' | 'sign-failed' | 'reopen'
export interface AuditEntry { seq: number; utc: string; user: string; action: AuditAction; target: string; before: string; after: string; reason: string; hash: string }
export interface Audit { entries: AuditEntry[]; /** The reason given for the changes now being made (needed once in review). */ reason: string }

export const auditOf = (d: Draft): Audit => d.audit ?? { entries: [], reason: '' }
export const needsReason = (d: Draft) => reviewOf(d).stage === 'in review'
const CAP = 4000
const cut = (s: string) => (s.length > CAP ? `${s.slice(0, CAP)}… (${s.length} characters)` : s)
const js = (v: unknown) => (v === undefined ? '' : JSON.stringify(v))

/** The content a signature covers: everything a reader sees in the report. */
export const contentOf = (d: Draft) => js({ title: d.title, sections: d.sections, facts: d.facts, dictionary: d.dictionary, tab: d.tab, exposure: d.exposure, index: d.index, pb: d.pb ?? null, ds: d.ds ?? null })
export const contentHash = (d: Draft) => hash(contentOf(d))

const entryHash = (prev: string, e: Omit<AuditEntry, 'hash'>) => hash(prev + js(e))

type Change = Omit<AuditEntry, 'seq' | 'utc' | 'hash' | 'reason'> & { content: boolean }

/** What changed between two states of a report, attributed to the person who would make each change. */
export function diffDraft(a: Draft, b: Draft, author: string): Change[] {
  const out: Change[] = []
  const ra = reviewOf(a), rb = reviewOf(b)
  const ed = (target: string, before: string, after: string) => out.push({ user: author, action: 'edit', target, before: cut(before), after: cut(after), content: true })
  if (a.title !== b.title) ed('title', a.title, b.title)
  for (const id of new Set([...Object.keys(a.sections), ...Object.keys(b.sections)])) if ((a.sections[id] ?? '') !== (b.sections[id] ?? '')) ed(`section ${id}`, a.sections[id] ?? '', b.sections[id] ?? '')
  for (const k of new Set([...Object.keys(a.facts), ...Object.keys(b.facts)])) if (a.facts[k] !== b.facts[k]) ed(`figure ${k}`, String(a.facts[k] ?? ''), String(b.facts[k] ?? ''))
  if (a.dictionary !== b.dictionary) ed('dictionary', a.dictionary, b.dictionary)
  if (js(a.tab) !== js(b.tab) || js(a.exposure) !== js(b.exposure) || js(a.index) !== js(b.index)) ed('table snapshots', js({ tab: a.tab.total, exposure: a.exposure.patientYears, index: a.index.length }), js({ tab: b.tab.total, exposure: b.exposure.patientYears, index: b.index.length }))
  if (js(a.pb) !== js(b.pb)) ed('PBRER panels', js(a.pb), js(b.pb))
  if (js(a.ds) !== js(b.ds)) ed('DSUR panel', js(a.ds), js(b.ds))
  for (const k of ['author', 'reviewer', 'role'] as const) if (ra[k] !== rb[k]) out.push({ user: author, action: 'review', target: k, before: ra[k], after: rb[k], content: false })
  if (js(ra.reasons) !== js(rb.reasons)) out.push({ user: author, action: 'review', target: 'reasons for medium findings', before: js(ra.reasons), after: js(rb.reasons), content: false })
  for (const c of rb.comments) {
    const o = ra.comments.find((x) => x.id === c.id)
    if (!o) out.push({ user: c.by || 'reviewer', action: 'comment', target: `section ${c.section}`, before: '', after: c.text, content: false })
    else {
      if (o.reply !== c.reply) out.push({ user: author, action: 'comment', target: `reply on section ${c.section}`, before: o.reply, after: c.reply, content: false })
      if (o.resolved !== c.resolved) out.push({ user: author, action: 'comment', target: `comment on section ${c.section}`, before: o.resolved ? 'resolved' : 'open', after: c.resolved ? 'resolved' : 'open', content: false })
    }
  }
  for (const v of rb.versions.filter((v) => !ra.versions.some((x) => x.n === v.n))) out.push({ user: v.by, action: 'version', target: `version ${v.n}`, before: '', after: v.note, content: false })
  if (ra.stage !== rb.stage && !(rb.stage === 'signed off' || ra.stage === 'signed off')) out.push({ user: rb.stage === 'in review' ? rb.author || author : author, action: 'status', target: 'stage', before: ra.stage, after: rb.stage, content: false })
  if (a.status !== b.status && !(rb.stage === 'signed off' || ra.stage === 'signed off')) out.push({ user: author, action: 'status', target: 'status', before: a.status, after: b.status, content: false })
  return out
}

function append(entries: AuditEntry[], c: Omit<AuditEntry, 'seq' | 'hash'>): AuditEntry[] {
  const prev = entries.at(-1)
  const e = { ...c, seq: (prev?.seq ?? 0) + 1 }
  return [...entries, { ...e, hash: entryHash(prev?.hash ?? '', e) }]
}

/** Add the changes from `prev` to `next` to next's trail. Repeated edits of the same field by the same
 * person within two minutes are one entry (as an autosave would record one save), keeping the first
 * old value; the chain is recomputed only for that last entry. */
export function record(prev: Draft | undefined, next: Draft, author: string, now = new Date()): Draft {
  const a = auditOf(next), utc = now.toISOString()
  // Start from the previous trail, or from next's if it extends it (an event such as a signature was logged).
  const pe = prev ? auditOf(prev).entries : [], ne = a.entries
  let entries = prev && !(ne.length >= pe.length && (!pe.length || ne[pe.length - 1]?.hash === pe.at(-1)!.hash)) ? pe : ne
  if (!prev) {
    if (a.entries.length) return next
    return { ...next, audit: { reason: '', entries: append([], { utc, user: author || 'author', action: 'create', target: 'report', before: '', after: next.title, reason: '' }) } }
  }
  const changes = diffDraft(prev, next, author || reviewOf(next).author || 'author')
  if (!changes.length) return entries === ne ? next : { ...next, audit: { ...a, entries } }
  const reason = needsReason(prev) ? a.reason.trim() : ''
  for (const c of changes) {
    const { content: _c, ...rest } = c; void _c
    const last = entries.at(-1)
    if (last && last.user === rest.user && last.action === rest.action && last.target === rest.target && last.reason === reason && ['edit', 'review'].includes(rest.action) && now.getTime() - Date.parse(last.utc) < 120000) {
      const merged = { ...last, utc, after: rest.after }
      const { hash: _h, ...body } = merged; void _h
      entries = [...entries.slice(0, -1), { ...merged, hash: entryHash(entries.at(-2)?.hash ?? '', body) }]
      if (merged.before === merged.after) entries = entries.slice(0, -1)
    } else entries = append(entries, { ...rest, utc, reason: c.content ? reason : '' })
  }
  return { ...next, audit: { ...a, entries } }
}

/** Add one entry (a signature, a failed attempt, a reopening). */
export const logEvent = (d: Draft, e: Omit<AuditEntry, 'seq' | 'hash' | 'utc'>, now = new Date()): Draft =>
  ({ ...d, audit: { ...auditOf(d), entries: append(auditOf(d).entries, { ...e, utc: now.toISOString() }) } })

export function verifyChain(entries: AuditEntry[]): { ok: boolean; brokenAt: number | null } {
  let prev = ''
  for (let i = 0; i < entries.length; i++) {
    const { hash: h, ...body } = entries[i]
    if (body.seq !== i + 1 || entryHash(prev, body) !== h) return { ok: false, brokenAt: body.seq ?? i + 1 }
    prev = h
  }
  return { ok: true, brokenAt: null }
}

export function auditCsv(d: Draft) {
  const q = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`
  return ['seq,utc,user,action,target,before,after,reason,hash', ...auditOf(d).entries.map((e) => [e.seq, e.utc, e.user, e.action, e.target, e.before, e.after, e.reason, e.hash].map(q).join(','))].join('\n')
}

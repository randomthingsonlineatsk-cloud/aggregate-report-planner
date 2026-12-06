import { useMemo, useState } from 'react'
import type { Project } from './domain/project'
import { checkDraft, sectionsFor, type Draft } from './domain/reports'
import { changedSections, diffWords, findingKey, isEuPsur, reopen, reviewOf, ROLES, saveVersion, sendForReview, signOff, signoffBlocks, withReview, type Comment, type Role } from './domain/review'
import { btn, btnPrimary, field, panel } from './ui'
import { auditOf, logEvent } from './domain/audit'
import { makeSignature } from './domain/signatures'
import { AuditPanel, SignPanel } from './SignPanel'
import { cn } from './lib/utils'

/** Review, versions and sign-off for one report (rule REV-01). */
export function ReviewPanel({ d, p, set, author }: { d: Draft; p: Project; set: (f: (d: Draft) => Draft) => void; author: string }) {
  const r = { ...reviewOf(d), author: reviewOf(d).author || author }
  const setR = (f: (x: typeof r) => typeof r) => set((dd) => withReview(dd, f({ ...reviewOf(dd), author: reviewOf(dd).author || author })))
  const findings = useMemo(() => checkDraft(d, p), [d, p])
  const blocks = useMemo(() => signoffBlocks(withReview(d, r), p), [d, p, r])
  const medium = findings.filter((f) => f.severity === 'medium')
  const [note, setNote] = useState('')
  const [cmp, setCmp] = useState<[number, number] | null>(null)
  const signed = r.stage === 'signed off'
  const [signing, setSigning] = useState<null | 'author' | 'approve'>(null)
  const [why, setWhy] = useState('')
  const fail = (who: string, msg: string) => set((x) => logEvent(x, { user: who, action: 'sign-failed', target: 'signature', before: '', after: msg, reason: '' }))
  const va = cmp ? r.versions.find((v) => v.n === cmp[0]) : null, vb = cmp ? (cmp[1] === 0 ? { n: 0, savedUtc: '', by: '', note: 'current text', sections: d.sections, facts: d.facts } : r.versions.find((v) => v.n === cmp[1])) : null
  return (
    <section className={cn(panel, 'flex flex-col gap-3')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Review and sign-off <span className={cn('ml-2 rounded px-2 py-0.5 text-xs font-normal', signed ? 'bg-lab-cdsco-soft text-lab-cdsco' : r.stage === 'in review' ? 'bg-lab-amber-soft text-lab-amber' : 'bg-secondary')}>{r.stage}</span></h3>
        {r.signoff && <p className="text-xs">Signed off by {r.signoff.by} ({r.signoff.role}) on {r.signoff.date}, version {r.signoff.version}{r.signoff.medium ? `, with ${r.signoff.medium} medium finding${r.signoff.medium === 1 ? '' : 's'} justified` : ''}.</p>}
      </div>
      <fieldset disabled={signed} className="min-w-0 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs">Author<input className={field} value={r.author} onChange={(e) => setR((x) => ({ ...x, author: e.target.value }))} /></label>
        <label className="flex flex-col gap-1 text-xs">Reviewer (not the author)<input className={field} value={r.reviewer} onChange={(e) => setR((x) => ({ ...x, reviewer: e.target.value }))} /></label>
        <label className="flex flex-col gap-1 text-xs">Reviewer's role<select className={field} value={r.role} onChange={(e) => setR((x) => ({ ...x, role: e.target.value as Role }))}>{ROLES.map((v) => <option key={v}>{v}</option>)}</select>{isEuPsur(d) && <span className="text-muted-foreground">An EU PSUR is signed off by the EU QPPV.</span>}</label>
      </fieldset>
      {medium.length > 0 && !signed && <div className="flex flex-col gap-1 text-xs">
        <p className="font-medium">Medium findings need a reason to be signed off as they are (or fix them):</p>
        {medium.map((f) => <label key={findingKey(f)} className="flex flex-col gap-1 rounded border border-border p-2"><span><b>{f.rule}</b> {f.message}</span><input className={field} placeholder="Reason, e.g. agreed with the safety physician on 4 December" value={r.reasons[findingKey(f)] ?? ''} onChange={(e) => setR((x) => ({ ...x, reasons: { ...x.reasons, [findingKey(f)]: e.target.value } }))} /></label>)}
      </div>}
      {blocks.length > 0 && !signed && <ul className="flex flex-col gap-1 text-xs">{blocks.map((b, i) => <li key={i} className="rounded bg-lab-red-soft px-2 py-1"><b>{b.rule}</b> {b.message}</li>)}</ul>}
      <div className="flex flex-wrap items-center gap-2">
        {!signed && <>
          <input className={cn(field, 'w-56')} placeholder="Version note" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className={btn} onClick={() => { set((x) => saveVersion(withReview(x, { ...reviewOf(x), author: reviewOf(x).author || author }), r.author || 'author', note || 'Saved')); setNote('') }}>Save a version</button>
          {r.stage === 'draft' && <button className={btn} disabled={!r.author.trim()} title={r.author.trim() ? '' : 'Name the author first'} onClick={() => setSigning('author')}>Sign and send for review</button>}
          <button className={btnPrimary} disabled={blocks.length > 0} onClick={() => setSigning('approve')}>Sign off</button>
        </>}
        {signed && <>
          <input className={cn(field, 'w-64')} placeholder="Reason for reopening (required)" value={why} onChange={(e) => setWhy(e.target.value)} />
          <button className={btn} disabled={!why.trim()} onClick={() => { if (confirm('Reopen the report? The sign-off is withdrawn; versions, comments and the audit trail stay.')) { set((x) => reopen(x, r.author || 'author', why.trim())); setWhy('') } }}>Reopen</button>
        </>}
      </div>
      {signing === 'author' && <SignPanel signer={r.author} meaning="Authorship" title={d.title} cancel={() => setSigning(null)} onFailed={(m) => fail(r.author, m)}
        onSigned={(method) => { set((x) => { const y = withReview(x, { ...reviewOf(x), author: reviewOf(x).author || author }); return sendForReview(y, makeSignature(y, r.author, 'Authorship', 0, method)) }); setSigning(null) }} />}
      {signing === 'approve' && <SignPanel signer={r.reviewer} meaning="Approval" title={d.title} cancel={() => setSigning(null)} onFailed={(m) => fail(r.reviewer, m)}
        onSigned={(method) => { set((x) => { const y = withReview(x, { ...reviewOf(x), author: reviewOf(x).author || author }); return signOff(y, p, undefined, makeSignature(y, r.reviewer, 'Approval', 0, method)) }); setSigning(null) }} />}
      {r.stage === 'in review' && <label className="flex flex-col gap-1 rounded-md border border-lab-amber p-2 text-xs">
        <span><b>Reason for change.</b> The report is in review, so the text and figures are locked. To change them, give the reason first; it is recorded with every change in the audit trail until you change it.</span>
        <input className={field} placeholder="e.g. Reviewer comment on section 7: deaths recounted" value={auditOf(d).reason} onChange={(e) => set((x) => ({ ...x, audit: { ...auditOf(x), reason: e.target.value } }))} />
      </label>}
      <AuditPanel d={d} />
      <details className="text-xs">
        <summary className="cursor-pointer">Versions ({r.versions.length}) and comparison</summary>
        <ul className="mt-2 flex flex-col gap-1">{[...r.versions].reverse().map((v) => <li key={v.n} className="flex flex-wrap items-center gap-2"><b>v{v.n}</b> {v.savedUtc.slice(0, 16).replace('T', ' ')} · {v.by} · {v.note}
          <button className="underline" onClick={() => setCmp([v.n, 0])}>Compare with the current text</button>
          {v.n > 1 && <button className="underline" onClick={() => setCmp([v.n - 1, v.n])}>Compare with v{v.n - 1}</button>}</li>)}</ul>
        {va && vb && <div className="mt-2 flex flex-col gap-2">
          <p className="font-medium">v{va.n} → {vb.n ? `v${vb.n}` : 'current text'}: {changedSections(d, va, vb).length} section{changedSections(d, va, vb).length === 1 ? '' : 's'} changed <button className="ml-2 underline" onClick={() => setCmp(null)}>Close</button></p>
          {changedSections(d, va, vb).map((s) => (
            <div key={s.id} className="rounded border border-border p-2"><p className="mb-1 font-semibold">{s.title}</p>
              <p className="whitespace-pre-wrap">{diffWords(va.sections[s.id] ?? '', vb.sections[s.id] ?? '').map(([k, t], i) => <span key={i} className={k === '+' ? 'bg-lab-cdsco-soft' : k === '-' ? 'bg-lab-red-soft line-through' : ''}>{t}</span>)}</p></div>
          ))}
        </div>}
      </details>
    </section>
  )
}

/** Comments on one section. */
export function SectionComments({ d, sectionId, set, by }: { d: Draft; sectionId: string; set: (f: (d: Draft) => Draft) => void; by: string }) {
  const r = reviewOf(d)
  const list = r.comments.filter((c) => c.section === sectionId)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const upd = (id: string, f: (c: Comment) => Comment) => set((x) => withReview(x, { ...reviewOf(x), comments: reviewOf(x).comments.map((c) => (c.id === id ? f(c) : c)) }))
  const signed = r.stage === 'signed off'
  return (
    <div className="text-xs">
      {list.map((c) => (
        <div key={c.id} className={cn('mt-1 rounded border px-2 py-1', c.resolved ? 'border-border opacity-60' : 'border-lab-amber')}>
          <p><b>{c.by || 'Reviewer'}</b>: {c.text} {c.resolved && <span className="text-lab-cdsco">(resolved)</span>}</p>
          {c.reply && <p className="text-muted-foreground">Reply: {c.reply}</p>}
          {!signed && !c.resolved && <div className="mt-1 flex flex-wrap gap-2"><input className={cn(field, 'w-64 text-xs')} placeholder="Reply" value={c.reply} onChange={(e) => upd(c.id, (v) => ({ ...v, reply: e.target.value }))} /><button className="underline" onClick={() => upd(c.id, (v) => ({ ...v, resolved: true }))}>Resolve</button></div>}
        </div>
      ))}
      {!signed && (open
        ? <div className="mt-1 flex flex-wrap gap-2"><input className={cn(field, 'w-72 text-xs')} placeholder="Comment on this section" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="underline" disabled={!text.trim()} onClick={() => { set((x) => withReview(x, { ...reviewOf(x), comments: [...reviewOf(x).comments, { id: `c-${Date.now().toString(36)}`, section: sectionId, by, text: text.trim(), created: new Date().toISOString(), resolved: false, reply: '' }] })); setText(''); setOpen(false) }}>Add</button>
            <button className="underline" onClick={() => setOpen(false)}>Cancel</button></div>
        : <button className="mt-1 underline text-muted-foreground" onClick={() => setOpen(true)}>Comment</button>)}
    </div>
  )
}
export const sectionTitles = (d: Draft) => Object.fromEntries(sectionsFor(d).map((s) => [s.id, s.title]))

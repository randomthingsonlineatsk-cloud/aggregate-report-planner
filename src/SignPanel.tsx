import { useState } from 'react'
import { auditCsv, auditOf, verifyChain } from './domain/audit'
import { download } from './domain/store'
import type { Draft } from './domain/reports'
import { reviewOf } from './domain/review'
import { authenticate, isLocked, isRegistered, MEANING_TEXT, needsUserId, register, sigValid, type Meaning, type Signature } from './domain/signatures'
import { btn, btnPrimary, field } from './ui'
import { cn } from './lib/utils'

/** The signing step: printed name, meaning, and user ID plus password (Part 11 style). */
export function SignPanel({ signer, meaning, title, onSigned, onFailed, cancel }: { signer: string; meaning: Meaning; title: string; onSigned: (method: Signature['method']) => void; onFailed: (msg: string) => void; cancel: () => void }) {
  const [uid, setUid] = useState(''), [pw, setPw] = useState(''), [pw2, setPw2] = useState('')
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [, bump] = useState(0)
  const reg = isRegistered(signer), first = needsUserId(signer), locked = isLocked(signer)
  return (
    <div className="flex flex-col gap-2 rounded-md border border-primary p-3 text-xs" role="group" aria-label={`Electronic signature: ${meaning}`}>
      <p className="font-semibold">Electronic signature: {meaning}</p>
      <p>You are signing <b>{title}</b> as <b>{signer}</b>. Meaning: <b>{meaning}</b>, "{MEANING_TEXT[meaning]}" The signature will show your printed name, the date and time (UTC) and this meaning, and it is linked to this exact content: any later change makes it no longer apply.</p>
      {!reg ? <>
        <p className="text-muted-foreground">{signer} has no signing password in this browser yet. Register one (at least 8 characters). In a real validated system this is your individual account, set up and controlled by the company; here it is a training stand-in, hashed and kept in this browser only.</p>
        <div className="flex flex-wrap gap-2">
          <input aria-label="New signing password" type="password" autoComplete="new-password" className={field} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <input aria-label="Repeat the password" type="password" autoComplete="new-password" className={field} placeholder="Repeat it" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          <button className={btn} disabled={busy || !pw || pw !== pw2} onClick={async () => { setBusy(true); try { await register(signer, pw); setPw(''); setPw2(''); setErr(''); bump((n) => n + 1) } catch (e) { setErr((e as Error).message) } finally { setBusy(false) } }}>Register</button>
        </div>
        {pw2 && pw !== pw2 && <p className="text-lab-red">The two passwords differ.</p>}
      </> : locked ? <p role="alert" className="text-lab-red">Signing is locked for {signer} after repeated failures in this session. Reload the page to start a new session.</p> : <>
        <p className="text-muted-foreground">{first ? 'First signature in this session: enter your user ID (your name) and your password.' : 'You signed earlier in this session: your password is enough.'}</p>
        <div className="flex flex-wrap gap-2">
          {first && <input aria-label="User ID" autoComplete="username" className={field} placeholder="User ID (your name)" value={uid} onChange={(e) => setUid(e.target.value)} />}
          <input aria-label="Password" type="password" autoComplete="current-password" className={field} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className={btnPrimary} disabled={busy || !pw || (first && !uid)} onClick={async () => {
            setBusy(true)
            const r = await authenticate(signer, uid, pw)
            setBusy(false); setPw('')
            if (r.ok) onSigned(r.method); else { setErr(r.error); onFailed(r.error) }
          }}>Sign</button>
        </div>
      </>}
      {err && <p role="alert" className="text-lab-red">{err}</p>}
      <button className="self-start underline" onClick={cancel}>Cancel</button>
    </div>
  )
}

/** Signatures given on the report and its audit trail. */
export function AuditPanel({ d }: { d: Draft }) {
  const a = auditOf(d), chain = verifyChain(a.entries), sigs = reviewOf(d).signatures ?? []
  return (
    <details className="text-xs">
      <summary className="cursor-pointer">Audit trail ({a.entries.length} entries, {chain.ok ? 'chain intact' : `broken at entry ${chain.brokenAt}`}) and signatures ({sigs.length})</summary>
      <p className="mt-2 text-muted-foreground">Every change is recorded with who, when (UTC), the old and the new value and, once the report is in review, the reason. Entries are never overwritten (edits to the same field within two minutes are one entry, as an autosave records one save) and each entry's hash covers the one before it, so an entry changed later breaks the chain (AUD-01).</p>
      {sigs.length > 0 && <ul className="mt-2 flex flex-col gap-1">{sigs.map((s) => <li key={s.id} className={cn('rounded px-2 py-1', sigValid(d, s) ? 'bg-lab-cdsco-soft' : 'bg-secondary')}><b>{s.meaning}</b> by {s.by}, {s.utc.slice(0, 19).replace('T', ' ')} UTC, version {s.version}, {s.method}. {sigValid(d, s) ? 'Applies to the current content.' : 'No longer applies: the content changed after signing.'}</li>)}</ul>}
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[40rem]"><thead className="text-left text-muted-foreground"><tr><th>#</th><th>UTC</th><th>User</th><th>Action</th><th>What</th><th>Old → new</th><th>Reason</th></tr></thead>
          <tbody>{[...a.entries].reverse().slice(0, 200).map((e) => (
            <tr key={e.seq} className="border-t border-border align-top"><td className="pr-1">{e.seq}</td><td className="whitespace-nowrap pr-1">{e.utc.slice(0, 19).replace('T', ' ')}</td><td className="pr-1">{e.user}</td><td className="pr-1">{e.action}</td><td className="pr-1">{e.target}</td>
              <td className="max-w-[24rem] pr-1"><span className="line-clamp-3 break-words"><span className="text-lab-red">{e.before || '—'}</span> → <span className="text-lab-cdsco">{e.after || '—'}</span></span></td><td>{e.reason}</td></tr>))}</tbody></table>
      </div>
      <button className={cn(btn, 'mt-2')} onClick={() => download(`${d.title.replace(/[^A-Za-z0-9]+/g, '-')}-audit-trail.csv`, auditCsv(d), 'text/csv')}>Export the audit trail (CSV)</button>
    </details>
  )
}

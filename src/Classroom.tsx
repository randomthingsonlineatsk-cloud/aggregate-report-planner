import { useEffect, useState } from 'react'
import { api, loadSession, MISSION_LIST, saveSession, STATUS_PAGE, submissionPayload, verifySubmission, workFor, score, type Session, type Submission } from './domain/classroom'
import type { State } from './domain/store'
import { btn, btnPrimary, field, panel } from './ui'
import { cn } from './lib/utils'

interface Assignment { id: string; missionId: string; difficulty: string; dueAt: string; note: string }
interface Sub { id: string; assignmentId: string; memberId: string; submittedAt: string; score: number; verifiedScore: number | null }
interface Me {
  role: 'instructor' | 'student'; class: { name: string; code: string; instructorName: string }
  member?: { id: string; name: string }; members?: { id: string; name: string }[]
  assignments: Assignment[]; submissions: Sub[]; leaderboard: { rank: number; name: string; total: number; completed: number }[]
  comments?: { submissionId: string; authorName: string; body: string; createdAt: string }[]
}
type Who = { userId: string; classId: string | null }
const title = (id: string) => `${id} · ${MISSION_LIST.find((m) => m.id === id)?.title ?? ''}`
const utc = (s: string) => (s ? s.replace('T', ' ').slice(0, 16) : '—')
const saveText = (name: string, text: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }

/** Classroom mode, on the shared classroom server (optional). */
export function Classroom({ state, who }: { state: State; who: Who }) {
  const [s, setS] = useState<Session>(loadSession())
  const [me, setMe] = useState<Me | null>(null)
  const [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const update = (n: Session) => { setS(n); saveSession(n) }
  const refresh = async (ss = s) => { if (!ss.token) return; setBusy(true); try { setMe(await api<Me>(ss, 'GET', '/me')); setErr('') } catch (e) { setErr((e as Error).message) } finally { setBusy(false) } }
  useEffect(() => { refresh() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (fn: () => Promise<void>) => { setBusy(true); setOk(''); try { await fn(); setErr('') } catch (e) { setErr((e as Error).message) } finally { setBusy(false) } }
  return (
    <div className="flex flex-col gap-4">
      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h2 className="font-semibold">Classroom</h2>
        <p className="text-xs text-muted-foreground">Optional. An instructor creates a class and sets missions as assignments; students join with a code, do each mission and send their work. Only classroom mode talks to a server; everything else stays in this browser.</p>
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Classroom server address" className={cn(field, 'min-w-64 flex-1 font-mono text-xs')} value={s.api} onChange={(e) => update({ ...s, api: e.target.value.trim() })} />
          <button className={btn} onClick={() => run(async () => { const h = await api<{ service?: string }>(s, 'GET', '/health'); setOk(`The server answers (${h.service ?? 'ok'}).`) })}>Test</button>
          <a className="text-xs underline" href={STATUS_PAGE} target="_blank" rel="noreferrer">Server status page</a>
          {s.token && <button className={btn} onClick={() => { update({ api: s.api }); setMe(null) }}>Leave this class on this device</button>}
        </div>
        {ok && !err && <p className="text-xs text-lab-cdsco">{ok}</p>}
        {err && <p role="alert" className="text-xs text-lab-red">{err}</p>}
        {busy && <p className="text-xs text-muted-foreground">Working…</p>}
      </section>
      {!s.token && <JoinOrCreate session={s} name={state.learner?.name ?? ''} who={who} onIn={(n) => { update(n); refresh(n) }} run={run} />}
      {s.token && me?.role === 'student' && <Student s={s} me={me} state={state} who={who} refresh={refresh} run={run} />}
      {s.token && me?.role === 'instructor' && <Instructor s={s} me={me} refresh={refresh} run={run} />}
    </div>
  )
}

function JoinOrCreate({ session, name, who, onIn, run }: { session: Session; name: string; who: Who; onIn: (s: Session) => void; run: (f: () => Promise<void>) => void }) {
  const [j, setJ] = useState({ code: '', name, email: '' })
  const [c, setC] = useState({ name: '', instructorName: '', instructorEmail: '' })
  const [k, setK] = useState(''), [made, setMade] = useState(false)
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h3 className="text-sm font-semibold">Join a class (student)</h3>
        <p className="text-xs text-muted-foreground">Your instructor gives you the six-letter code. The email address is optional; it is used only for deadline reminders.</p>
        <input aria-label="Join code" className={cn(field, 'font-mono uppercase')} value={j.code} onChange={(e) => setJ({ ...j, code: e.target.value })} placeholder="Join code" />
        <input aria-label="Your name" className={field} value={j.name} onChange={(e) => setJ({ ...j, name: e.target.value })} placeholder="Your name" />
        <input aria-label="Email (optional)" className={field} value={j.email} onChange={(e) => setJ({ ...j, email: e.target.value })} placeholder="Email for reminders (optional)" />
        <button className={btnPrimary} onClick={() => run(async () => { const r = await api<{ token: string; class: { name: string } }>(session, 'POST', '/join', { code: j.code, name: j.name, email: j.email, userId: who.userId }); onIn({ api: session.api, token: r.token, role: 'student', className: r.class.name }) })}>Join</button>
      </section>
      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h3 className="text-sm font-semibold">Create a class (instructor)</h3>
        <p className="text-xs text-muted-foreground">You get a join code for students and an instructor key. The key is shown once: it downloads as a file, and it is the only way back into the class.</p>
        {!made ? <>
          <input aria-label="Class name" className={field} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="Class name, e.g. PV cohort 3" />
          <input aria-label="Instructor name" className={field} value={c.instructorName} onChange={(e) => setC({ ...c, instructorName: e.target.value })} placeholder="Your name" />
          <input aria-label="Instructor email (optional)" className={field} value={c.instructorEmail} onChange={(e) => setC({ ...c, instructorEmail: e.target.value })} placeholder="Your email (optional)" />
          <button className={btnPrimary} onClick={() => run(async () => { const r = await api<{ instructorKey: string; class: { name: string; code: string } }>(session, 'POST', '/classes', c); setMade(true); saveText(`${r.class.name}-instructor-key.txt`, `Class: ${r.class.name}\nJoin code for students: ${r.class.code}\nInstructor key (keep it private): ${r.instructorKey}\nServer: ${session.api}\n`); onIn({ api: session.api, token: r.instructorKey, role: 'instructor', className: r.class.name }) })}>Create the class</button>
        </> : <p className="text-xs text-lab-cdsco">Class created; the key file was downloaded.</p>}
        <details className="text-xs"><summary className="cursor-pointer">Already have a class key file?</summary>
          <div className="mt-2 flex gap-2"><input aria-label="Class key" autoComplete="off" spellCheck={false} className={cn(field, 'flex-1 font-mono')} value={k} onChange={(e) => setK(e.target.value)} placeholder="Paste the class key" />
            <button className={btn} onClick={() => run(async () => { const m = await api<Me>({ ...session, token: k.trim() }, 'GET', '/me'); onIn({ api: session.api, token: k.trim(), role: m.role, className: m.class.name }) })}>Open the class</button></div>
        </details>
      </section>
    </div>
  )
}

function Board({ me }: { me: Me }) {
  return (
    <section className={panel}><h3 className="mb-2 text-sm font-semibold">Leaderboard</h3>
      <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th>Rank</th><th>Student</th><th>Total</th><th>Passed at 80%+</th></tr></thead>
        <tbody>{me.leaderboard.map((x) => <tr key={x.rank + x.name} className="border-t border-border"><td>{x.rank}</td><td>{x.name}</td><td>{x.total}</td><td>{x.completed}</td></tr>)}</tbody></table>
    </section>
  )
}

function Student({ s, me, state, who, refresh, run }: { s: Session; me: Me; state: State; who: Who; refresh: () => void; run: (f: () => Promise<void>) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <section className={cn(panel, 'overflow-x-auto')}>
        <h3 className="text-sm font-semibold">{me.class.name} · instructor {me.class.instructorName}</h3>
        <p className="mb-2 text-xs text-muted-foreground">You are {me.member?.name}. Do each assigned mission on the Missions tab, then send your work here; your current score goes with it, and the instructor re-scores it.</p>
        <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th>Mission</th><th>Due (UTC)</th><th>Note</th><th>Your score now</th><th>Sent</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{me.assignments.map((a) => {
            const subs = me.submissions.filter((x) => x.assignmentId === a.id), top = subs.reduce((m, x) => Math.max(m, x.verifiedScore ?? x.score), -1)
            let now = '—'; try { now = `${score(workFor(a.missionId, state, who)).percent}%` } catch { /* not started */ }
            return <tr key={a.id} className="border-t border-border"><td className="py-1">{title(a.missionId)}</td><td>{utc(a.dueAt)}</td><td>{a.note}</td><td>{now}</td><td>{subs.length ? `${subs.length} · best ${top}` : '—'}</td>
              <td><button className={btnPrimary} onClick={() => run(async () => { const pl = await submissionPayload(a.missionId, state, who); const r = await api<{ late: boolean }>(s, 'POST', `/assignments/${a.id}/submissions`, pl); refresh(); if (r.late) throw new Error('Sent, after the due date.') })}>Send</button></td></tr>
          })}</tbody></table>
        {!me.assignments.length && <p className="text-sm text-muted-foreground">No assignments yet.</p>}
      </section>
      {(me.comments?.length ?? 0) > 0 && <section className={panel}><h3 className="mb-2 text-sm font-semibold">Comments from your instructor</h3><ul className="flex flex-col gap-1 text-sm">{me.comments!.map((c, i) => <li key={i}><span className="text-xs text-muted-foreground">{c.authorName} · {utc(c.createdAt)}</span><br />{c.body}</li>)}</ul></section>}
      <Board me={me} />
    </div>
  )
}

function Instructor({ s, me, refresh, run }: { s: Session; me: Me; refresh: () => void; run: (f: () => Promise<void>) => void }) {
  const [a, setA] = useState({ missionId: 'M1', difficulty: 'standard', dueAt: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10), note: '' })
  const [open, setOpen] = useState<string | null>(null)
  const [detail, setDetail] = useState<{ score: number; detail: string[] } | null>(null)
  const [comment, setComment] = useState('')
  const name = (id: string) => me.members?.find((m) => m.id === id)?.name ?? id
  const asg = (id: string) => me.assignments.find((x) => x.id === id)
  return (
    <div className="flex flex-col gap-4">
      <section className={panel}><h3 className="text-sm font-semibold">{me.class.name}</h3><p className="text-xs">Join code for students: <code>{me.class.code}</code> · {me.members?.length ?? 0} student(s): {me.members?.map((m) => m.name).join(', ') || 'none yet'}</p></section>
      <section className={cn(panel, 'flex flex-col gap-2 overflow-x-auto')}>
        <h3 className="text-sm font-semibold">Assignments</h3>
        <table className="w-full text-sm"><tbody>{me.assignments.map((x) => <tr key={x.id} className="border-t border-border"><td className="py-1">{title(x.missionId)}</td><td>{utc(x.dueAt)}</td><td>{x.note}</td><td>{me.submissions.filter((y) => y.assignmentId === x.id).length} sent</td><td><button className="underline" onClick={() => run(async () => { await api(s, 'DELETE', `/assignments/${x.id}`); refresh() })}>Remove</button></td></tr>)}</tbody></table>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Mission" className={field} value={a.missionId} onChange={(e) => setA({ ...a, missionId: e.target.value })}>{MISSION_LIST.map((m) => <option key={m.id} value={m.id}>{title(m.id)}</option>)}</select>
          <input aria-label="Due date" type="date" className={field} value={a.dueAt} onChange={(e) => setA({ ...a, dueAt: e.target.value })} />
          <input aria-label="Note" className={cn(field, 'min-w-48 flex-1')} value={a.note} onChange={(e) => setA({ ...a, note: e.target.value })} placeholder="Note for students (optional)" />
          <button className={btnPrimary} onClick={() => run(async () => { await api(s, 'POST', '/assignments', { ...a, dueAt: `${a.dueAt}T23:59:00Z` }); refresh() })}>Assign</button>
        </div>
      </section>
      <section className={cn(panel, 'flex flex-col gap-2 overflow-x-auto')}>
        <h3 className="text-sm font-semibold">Submissions</h3>
        <p className="text-xs text-muted-foreground">Re-score runs this app's own scoring on the submitted work in your browser and stores a verified score.</p>
        <table className="w-full text-sm"><tbody>{me.submissions.map((x) => <tr key={x.id} className="border-t border-border"><td className="py-1">{name(x.memberId)}</td><td>{title(asg(x.assignmentId)?.missionId ?? '')}</td><td>{utc(x.submittedAt)}</td><td>{x.score}</td><td>{x.verifiedScore ?? '—'}</td><td><button className="underline" onClick={() => { setOpen(x.id); setDetail(null) }}>Open</button></td></tr>)}</tbody></table>
        {open && <div className="flex flex-col gap-2 rounded border border-border p-2">
          <button className={btnPrimary} onClick={() => run(async () => { const r = await api<{ submission: { project: Submission } }>(s, 'GET', `/submissions/${open}`); const v = await verifySubmission(r.submission.project); setDetail(v); await api(s, 'POST', `/submissions/${open}/verify`, { verifiedScore: v.score }); refresh() })}>Re-score</button>
          {detail && <><p className="text-sm">Verified score <b>{detail.score}</b></p><ul className="list-disc pl-5 text-xs text-muted-foreground">{detail.detail.map((d) => <li key={d}>{d}</li>)}</ul></>}
          <textarea aria-label="Comment" className={cn(field, 'min-h-16')} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Feedback for the student" />
          <button className={btn} disabled={!comment.trim()} onClick={() => run(async () => { await api(s, 'POST', `/submissions/${open}/comments`, { body: comment }); setComment('') })}>Send comment</button>
        </div>}
      </section>
      <Board me={me} />
      <section className={panel}><button className={btn} onClick={() => run(async () => { if (!window.confirm('Delete the class, its students and submissions?')) return; await api(s, 'DELETE', '/class'); saveSession({ api: s.api }); location.reload() })}>Delete the class</button></section>
    </div>
  )
}

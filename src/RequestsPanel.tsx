import { today } from './domain/dates'
import type { Report } from './domain/calendar'
import type { Project } from './domain/project'
import { checkRequest, newRequests, RFI_RULES, statusOf, type Request } from './domain/requests'
import { TEAM } from './domain/timeline'
import { btn, btnPrimary, field, panel } from './ui'
import { cn } from './lib/utils'

const STATUS_CLS: Record<string, string> = { open: 'bg-secondary', overdue: 'bg-lab-red-soft text-lab-red', answered: 'bg-lab-cdsco-soft text-lab-cdsco', 'answered late': 'bg-lab-amber-soft text-lab-amber' }

/** Requests from regulators about submitted reports, with the replies and their checks (RFI-01 to RFI-05). */
export function RequestsPanel({ p, setP, reports }: { p: Project; setP: (f: (p: Project) => Project) => void; reports: Report[] }) {
  const now = today(), list = p.requests ?? [], team = p.team ?? TEAM
  const upd = (id: string, f: (r: Request) => Request) => setP((x) => ({ ...x, requests: (x.requests ?? []).map((r) => (r.id === id ? f(r) : r)) }))
  const onTime = list.filter((r) => statusOf(r, now) === 'answered').length, closed = list.filter((r) => r.response.sentOn).length
  return (
    <section className={cn(panel, 'flex flex-col gap-3')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="font-semibold">Requests from regulators</h2>
          <p className="text-xs text-muted-foreground">After a report goes in, a regulator may ask questions about it, with a deadline set in the letter. The letters here are fictional, about this product's submitted reports, and their answers come from the same data as the reports: each number you give is checked. A reply needs its source for each answer, an author and a different approver, and must go before the deadline.</p></div>
        <div className="flex gap-2">
          <button className={btnPrimary} onClick={() => setP((x) => ({ ...x, requests: [...(x.requests ?? []), ...newRequests(x, reports, x.requests ?? [], now)] }))}>Check for new letters</button>
          {list.length > 0 && <button className={btn} onClick={() => { if (confirm('Remove every letter and reply?')) setP((x) => ({ ...x, requests: [] })) }}>Clear</button>}
        </div>
      </div>
      {list.length > 0 && <p className="text-xs">{list.length} letter(s) · {closed} answered, {onTime} on time · {list.filter((r) => statusOf(r, now) === 'overdue').length} overdue</p>}
      {!list.length && <p className="text-sm text-muted-foreground">No letters yet. A letter can come for each kind of report once one has been submitted with data in the database.</p>}
      <details className="text-xs"><summary className="cursor-pointer">The rules</summary><ul className="mt-1">{RFI_RULES.map((r) => <li key={r.id}><b>{r.id}</b> ({r.severity}) {r.text}</li>)}</ul></details>
      {list.map((r) => {
        const fs = checkRequest(r, now), st = statusOf(r, now), sent = !!r.response.sentOn
        return (
          <details key={r.id} className="rounded-md border border-border p-2 text-xs" open={!sent}>
            <summary className="cursor-pointer"><span className={cn('mr-2 rounded px-1.5 py-0.5', STATUS_CLS[st])}>{st}</span><b>{r.authority}</b>: {r.subject} · received {r.received}, due {r.deadline}</summary>
            <p className="mt-2 rounded bg-secondary p-2 italic">Fictional letter. {r.letter}</p>
            <ol className="mt-2 flex flex-col gap-2">{r.questions.map((x) => (
              <li key={x.id} className="flex flex-col gap-1"><span><b>{x.id.toUpperCase()}.</b> {x.text}</span>
                <div className="flex flex-wrap gap-2">
                  {x.kind === 'text' ? <textarea aria-label={`Answer ${x.id}`} disabled={sent} className={cn(field, 'min-h-16 w-full')} value={x.answer} onChange={(e) => upd(r.id, (y) => ({ ...y, questions: y.questions.map((z) => (z.id === x.id ? { ...z, answer: e.target.value } : z)) }))} />
                    : <input aria-label={`Answer ${x.id}`} disabled={sent} type={x.kind === 'date' ? 'date' : 'number'} className={cn(field, 'w-40')} value={x.answer} onChange={(e) => upd(r.id, (y) => ({ ...y, questions: y.questions.map((z) => (z.id === x.id ? { ...z, answer: e.target.value } : z)) }))} />}
                  {x.kind !== 'text' && <input aria-label={`Source for ${x.id}`} disabled={sent} className={cn(field, 'min-w-48 flex-1')} placeholder="Source or method, e.g. Safety data tab, serious, received in the interval, duplicates out" value={x.note} onChange={(e) => upd(r.id, (y) => ({ ...y, questions: y.questions.map((z) => (z.id === x.id ? { ...z, note: e.target.value } : z)) }))} />}
                </div>
              </li>))}</ol>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="flex flex-col">Author<select disabled={sent} className={field} value={r.response.author} onChange={(e) => upd(r.id, (y) => ({ ...y, response: { ...y.response, author: e.target.value } }))}><option value="">Choose…</option>{team.map((t) => <option key={t.id}>{t.name}</option>)}</select></label>
              <label className="flex flex-col">Approver<select disabled={sent} className={field} value={r.response.approver} onChange={(e) => upd(r.id, (y) => ({ ...y, response: { ...y.response, approver: e.target.value } }))}><option value="">Choose…</option>{team.map((t) => <option key={t.id}>{t.name}</option>)}</select></label>
              {!sent ? <button className={btnPrimary} onClick={() => { if (fs.some((f) => f.severity === 'high' && f.rule !== 'RFI-01') && !confirm('The reply still has high findings. Send it anyway?')) return; upd(r.id, (y) => ({ ...y, response: { ...y.response, sentOn: now } })) }}>Send the reply</button>
                : <span>Sent {r.response.sentOn} <button className="underline" onClick={() => upd(r.id, (y) => ({ ...y, response: { ...y.response, sentOn: '' } }))}>Withdraw (practice)</button></span>}
              <label className="flex flex-col">Practice: received on<input type="date" className={field} value={r.received} onChange={(e) => e.target.value && upd(r.id, (y) => { const d = Math.round((Date.parse(y.deadline) - Date.parse(y.received)) / 864e5); const nd = new Date(Date.parse(e.target.value) + d * 864e5).toISOString().slice(0, 10); return { ...y, received: e.target.value, deadline: nd } })} /></label>
            </div>
            {fs.length ? <ul className="mt-2 flex flex-col gap-1">{fs.map((f, i) => <li key={i} className={cn('rounded px-2 py-1', f.severity === 'high' ? 'bg-lab-red-soft' : 'bg-lab-amber-soft')}><b>{f.rule}</b> {f.message}</li>)}</ul> : <p className="mt-2 text-lab-cdsco">The reply is complete and every figure matches the data.</p>}
          </details>)
      })}
    </section>
  )
}

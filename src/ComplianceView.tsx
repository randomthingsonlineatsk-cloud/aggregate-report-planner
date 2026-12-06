import { useMemo, useState } from 'react'
import { addDays, today } from './domain/dates'
import { TYPE_LABEL, type Report } from './domain/calendar'
import type { Project } from './domain/project'
import { CAUSES, checkCompliance, CMP_RULES, dashboard, daysLate, emptyCompliance, emptyLate, outcome, practiceHistory, type Cause, type LateRecord } from './domain/compliance'
import { TEAM } from './domain/timeline'
import { RequestsPanel } from './RequestsPanel'
import { btn, field, panel } from './ui'
import { cn } from './lib/utils'

const sevCls = (s: string) => (s === 'high' ? 'bg-lab-red-soft' : s === 'medium' ? 'bg-lab-amber-soft' : 'bg-secondary')
const REGION: Record<string, string> = { US: 'United States', EU: 'European Union', IN: 'India' }

/** Compliance with reporting timelines: on-time rate, missed reports, root causes and CAPAs. */
export function ComplianceView({ p, setP, reports }: { p: Project; setP: (f: (p: Project) => Project) => void; reports: Report[] }) {
  const now = today()
  const [from, setFrom] = useState(addDays(now, -365)), [to, setTo] = useState(now)
  const c = p.compliance ?? emptyCompliance()
  const setC = (f: (x: typeof c) => typeof c) => setP((x) => ({ ...x, compliance: f(x.compliance ?? emptyCompliance()) }))
  const d = useMemo(() => dashboard(reports, from, to, now), [reports, from, to, now])
  const findings = useMemo(() => checkCompliance(reports, c, from, to, now), [reports, c, from, to, now])
  const setLate = (id: string, f: (l: LateRecord) => LateRecord) => setC((x) => ({ ...x, late: { ...x.late, [id]: f(x.late[id] ?? emptyLate()) } }))
  const team = p.team ?? TEAM
  const tile = (label: string, v: string | number, cls = '') => <div className={cn('rounded-md border border-border p-2', cls)}><p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p><p className="text-xl font-semibold">{v}</p></div>
  const bar = (pct: number | null) => <div className="h-2 w-full rounded bg-secondary"><div className={cn('h-2 rounded', pct !== null && pct >= c.target ? 'bg-lab-cdsco' : 'bg-lab-red')} style={{ width: `${pct ?? 0}%` }} /></div>
  return (
    <div className="flex flex-col gap-4">
      <section className={cn(panel, 'flex flex-col gap-3')}>
        <div><h2 className="font-semibold">Compliance with reporting timelines</h2>
          <p className="text-xs text-muted-foreground">What an inspector and the QPPV look at: how many reports went in on time, which did not, why, and what was done so it does not happen again. A report counts as submitted on time unless the calendar records a later date (Calendar tab, or the dates below). Each late or overdue report needs a root cause and a CAPA with an owner, a due date and, when it is closed, an effectiveness check.</p></div>
        <div className="flex flex-wrap items-end gap-2 text-xs">
          <label className="flex flex-col">Due from<input type="date" className={field} value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
          <label className="flex flex-col">to<input type="date" className={field} value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></label>
          <label className="flex flex-col">On-time target (%)<input type="number" min={50} max={100} className={cn(field, 'w-20')} value={c.target} onChange={(e) => setC((x) => ({ ...x, target: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }))} /></label>
          <button className={btn} onClick={() => setP((x) => ({ ...x, overrides: { ...x.overrides, ...Object.fromEntries(Object.entries(practiceHistory(reports, now)).map(([k, v]) => [k, { ...x.overrides[k], ...v }])) } }))}>Load a practice history</button>
          <button className={btn} onClick={() => setP((x) => ({ ...x, overrides: Object.fromEntries(Object.entries(x.overrides).map(([k, v]) => { const { submittedOn: _s, notSubmitted: _n, ...rest } = v; void _s; void _n; return [k, rest] })), compliance: { ...(x.compliance ?? emptyCompliance()), late: {} } }))}>Clear submission dates</button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {tile('Reports due', d.all.due)}{tile('On time', d.all.onTime)}{tile('Late', d.all.late, d.all.late ? 'border-lab-amber' : '')}{tile('Overdue', d.all.overdue, d.all.overdue ? 'border-lab-red' : '')}
          {tile('On-time rate', d.all.percent === null ? '—' : `${d.all.percent}%`, d.all.percent !== null && d.all.percent < c.target ? 'border-lab-red' : 'border-lab-cdsco')}
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[['By region', d.byRegion.map((x) => ({ ...x, key: REGION[x.key] ?? x.key }))], ['By report type', d.byType]].map(([title, rows]) => (
            <div key={title as string} className="overflow-x-auto"><h3 className="mb-1 text-sm font-semibold">{title as string}</h3>
              <table className="w-full text-xs"><thead className="text-left text-muted-foreground"><tr><th>Group</th><th>Due</th><th>On time</th><th>Late</th><th>Overdue</th><th className="w-28">Rate</th></tr></thead>
                <tbody>{(rows as typeof d.byType).map((x) => <tr key={x.key} className="border-t border-border"><td className="py-1 pr-2">{x.key}</td><td>{x.due}</td><td>{x.onTime}</td><td>{x.late}</td><td>{x.overdue}</td><td><div className="flex items-center gap-1">{bar(x.percent)}<span>{x.percent ?? '—'}%</span></div></td></tr>)}</tbody></table></div>))}
        </div>
        <details className="text-xs"><summary className="cursor-pointer">The rules</summary><ul className="mt-1">{CMP_RULES.map((r) => <li key={r.id}><b>{r.id}</b> ({r.severity}) {r.text}</li>)}</ul></details>
        {findings.length ? <ul className="flex flex-col gap-1 text-xs">{findings.map((f, i) => <li key={i} className={cn('rounded px-2 py-1', sevCls(f.severity))}><b>{f.rule}</b> {f.message}</li>)}</ul> : <p className="text-sm text-lab-cdsco">{d.all.due ? 'Every report in the period was on time, or every miss has its root cause and CAPA.' : 'No reports were due in this period.'}</p>}
      </section>

      <RequestsPanel p={p} setP={setP} reports={reports} />
      {d.missed.map((r) => {
        const l = c.late[r.id] ?? emptyLate(), o = outcome(r, now)
        return (
          <section key={r.id} className={cn(panel, 'flex flex-col gap-2 text-xs', o === 'overdue' ? 'border-lab-red' : 'border-lab-amber')}>
            <h3 className="text-sm font-semibold">{TYPE_LABEL[r.type]} · DLP {r.dlp} · due {r.due} · <span className={o === 'overdue' ? 'text-lab-red' : 'text-lab-amber'}>{o} by {daysLate(r, now)} days</span></h3>
            <label className="flex flex-wrap items-center gap-2">Submitted on<input type="date" className={field} value={r.submittedOn ?? ''} onChange={(e) => setP((x) => ({ ...x, overrides: { ...x.overrides, [r.id]: { ...x.overrides[r.id], submittedOn: e.target.value || null, notSubmitted: !e.target.value } } }))} /><span className="text-muted-foreground">(empty means not yet submitted)</span></label>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <label className="flex flex-col gap-1">Root cause<select className={field} value={l.cause} onChange={(e) => setLate(r.id, (x) => ({ ...x, cause: e.target.value as Cause }))}><option value="">Choose…</option>{CAUSES.map((x) => <option key={x}>{x}</option>)}</select></label>
              <label className="flex flex-col gap-1">What happened<input className={field} value={l.detail} placeholder="e.g. 14 cases received in the last week before the DLP were processed late" onChange={(e) => setLate(r.id, (x) => ({ ...x, detail: e.target.value }))} /></label>
              <label className="flex flex-col gap-1 md:col-span-2">CAPA: corrective and preventive action<input className={field} value={l.capa.action} placeholder="e.g. Add a 5-day buffer before publishing to every plan; a second publisher trained" onChange={(e) => setLate(r.id, (x) => ({ ...x, capa: { ...x.capa, action: e.target.value } }))} /></label>
              <label className="flex flex-col gap-1">CAPA owner<select className={field} value={l.capa.owner} onChange={(e) => setLate(r.id, (x) => ({ ...x, capa: { ...x.capa, owner: e.target.value } }))}><option value="">Choose…</option>{team.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}</select></label>
              <label className="flex flex-col gap-1">CAPA due<input type="date" className={field} value={l.capa.due} onChange={(e) => setLate(r.id, (x) => ({ ...x, capa: { ...x.capa, due: e.target.value } }))} /></label>
              <label className="flex flex-col gap-1">Status<select className={field} value={l.capa.status} onChange={(e) => setLate(r.id, (x) => ({ ...x, capa: { ...x.capa, status: e.target.value as 'open' | 'closed' } }))}><option value="open">Open</option><option value="closed">Closed</option></select></label>
              <label className="flex flex-col gap-1">Effectiveness check<input className={field} value={l.capa.effectiveness} placeholder="e.g. The next four reports of this type went in on time" onChange={(e) => setLate(r.id, (x) => ({ ...x, capa: { ...x.capa, effectiveness: e.target.value } }))} /></label>
            </div>
          </section>)
      })}
    </div>
  )
}

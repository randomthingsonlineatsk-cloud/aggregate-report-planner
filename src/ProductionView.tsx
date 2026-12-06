import { useMemo, useState } from 'react'
import { addDays, addMonths, daysBetween, today } from './domain/dates'
import { TYPE_LABEL, type Report } from './domain/calendar'
import type { Project } from './domain/project'
import { checkPlans, producedReports, planFor, ROLE_LABEL, roleFor, STEPS, stepDef, TEAM, TL_RULES, workload, type Person, type Plan, type Role, type Step } from './domain/timeline'
import { btn, field, panel } from './ui'
import { cn } from './lib/utils'

const sevCls = (s: string) => (s === 'high' ? 'bg-lab-red-soft' : s === 'medium' ? 'bg-lab-amber-soft' : 'bg-secondary')
const ROLES = Object.keys(ROLE_LABEL) as Role[]

/** The production timeline: each report planned backwards from its due date, with owners and checks. */
export function ProductionView({ p, setP, reports }: { p: Project; setP: (f: (p: Project) => Project) => void; reports: Report[] }) {
  const [from, setFrom] = useState(today())
  const to = addMonths(from, 12)
  const team = p.team ?? TEAM
  const live = useMemo(() => producedReports(reports).filter((r) => !r.removed && r.due >= from && r.dlp <= to).sort((a, b) => a.due.localeCompare(b.due)), [reports, from, to])
  const findings = useMemo(() => checkPlans(live, p.plans, team), [live, p.plans, team])
  const [sel, setSel] = useState<string | null>(null)
  const cur = live.find((r) => r.id === sel) ?? live[0]
  const setPlan = (pl: Plan) => setP((x) => ({ ...x, plans: { ...x.plans, [pl.reportId]: { ...pl, edited: new Date().toISOString() } } }))
  const setTeam = (f: (t: Person[]) => Person[]) => setP((x) => ({ ...x, team: f(x.team ?? TEAM) }))
  const count = (id: string) => findings.filter((f) => f.report === id).length
  return (
    <div className="flex flex-col gap-4">
      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h2 className="font-semibold">Production timeline</h2>
        <p className="text-xs text-muted-foreground">A safety team plans each report backwards from its due date: data extraction after the data lock point, database outputs, other inputs, a first draft, medical review, revision, QC of every number, sign-off, publishing and submission. Each step has an owner from the team. The checks (TL-01 to TL-09) find late submissions, steps out of order, reviewers checking their own work, the wrong signatory, people on leave and people with too much at once. The team is fictional.</p>
        <div className="flex flex-wrap items-end gap-2 text-xs">
          <label className="flex flex-col">Plan 12 months from<input type="date" className={field} value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
          <span className="pb-1 text-muted-foreground">{live.length} report(s) due {from} to {to} · {findings.filter((f) => f.severity === 'high').length} high, {findings.filter((f) => f.severity === 'medium').length} medium, {findings.filter((f) => f.severity === 'low').length} low</span>
          <button className={btn} onClick={() => { if (window.confirm('Reset every plan and the team to the defaults?')) setP((x) => ({ ...x, plans: {}, team: undefined })) }}>Reset plans and team</button>
        </div>
        <details className="text-xs"><summary className="cursor-pointer">The rules</summary><ul className="mt-1 flex flex-col gap-0.5">{TL_RULES.map((r) => <li key={r.id}><b>{r.id}</b> ({r.severity}) {r.text}</li>)}</ul></details>
        {findings.length ? <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto text-xs">{findings.map((f, i) => <li key={i}><button className={cn('w-full rounded px-2 py-1 text-left', sevCls(f.severity))} onClick={() => f.report && setSel(f.report)}><b>{f.rule}</b> {f.message}</button></li>)}</ul> : <p className="text-sm text-lab-cdsco">No problems in this plan.</p>}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <section className={cn(panel, 'flex flex-col gap-1')}>
          <h3 className="text-sm font-semibold">Reports in the plan</h3>
          <ul className="flex max-h-[28rem] flex-col gap-1 overflow-y-auto text-xs">{live.map((r) => (
            <li key={r.id}><button onClick={() => setSel(r.id)} className={cn('w-full rounded border px-2 py-1 text-left', cur?.id === r.id ? 'border-primary' : 'border-border')}>
              <b>{TYPE_LABEL[r.type]}</b><br />DLP {r.dlp} · due {r.due} ({daysBetween(r.dlp, r.due)} days){count(r.id) ? <span className="ml-1 rounded bg-lab-amber-soft px-1">{count(r.id)} issue(s)</span> : null}{p.plans?.[r.id] ? <span className="ml-1 text-muted-foreground">· edited</span> : null}
            </button></li>))}
          </ul>
          {!live.length && <p className="text-sm text-muted-foreground">No reports are due in these 12 months.</p>}
        </section>
        {cur && <Gantt r={cur} plan={planFor(cur, p.plans, team)} team={team} setPlan={setPlan} reset={() => setP((x) => { const { [cur.id]: _x, ...rest } = x.plans ?? {}; void _x; return { ...x, plans: rest } })} />}
      </div>

      <Workload live={live} plans={p.plans} team={team} from={from} to={to} />
      <TeamEditor team={team} setTeam={setTeam} />
    </div>
  )
}

function Gantt({ r, plan, team, setPlan, reset }: { r: Report; plan: Plan; team: Person[]; setPlan: (p: Plan) => void; reset: () => void }) {
  const end = addDays(r.due, 3), total = daysBetween(r.dlp, end)
  const x = (d: string) => `${(100 * Math.min(Math.max(daysBetween(r.dlp, d), 0), total)) / total}%`
  const w = (s: Step) => `${(100 * Math.max(daysBetween(s.start, s.end) + 1, 1)) / total}%`
  const name = (id: string) => team.find((t) => t.id === id)?.name ?? '—'
  const set = (id: string, patch: Partial<Step>) => setPlan({ ...plan, steps: plan.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) })
  return (
    <section className={cn(panel, 'flex min-w-0 flex-col gap-3')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h3 className="text-sm font-semibold">{TYPE_LABEL[r.type]}</h3><p className="text-xs text-muted-foreground">Period {r.start} to {r.dlp} · due {r.due} · {daysBetween(r.dlp, r.due)} days from the DLP · sign-off by the {ROLE_LABEL[roleFor(r, 'signoff')]}{r.type === 'DSUR' ? ' · the same document goes to CTIS as the EU annual safety report' : ''}</p></div>
        <button className={btn} onClick={reset}>Reset this plan</button>
      </div>
      <div className="overflow-x-auto" tabIndex={0}>
        <div className="relative min-w-[36rem]">
          <div className="mb-1 flex justify-between text-[10px] text-muted-foreground"><span>DLP {r.dlp}</span><span>due {r.due}</span></div>
          <div className="absolute bottom-0 top-4 w-px bg-lab-red" style={{ left: x(r.due) }} aria-hidden />
          {plan.steps.map((s) => (
            <div key={s.id} className="relative mb-1 h-6 rounded bg-secondary/40">
              <div className={cn('absolute top-0 h-6 overflow-hidden whitespace-nowrap rounded px-1 text-[10px] leading-6 text-primary-foreground', s.end > r.due ? 'bg-lab-red' : 'bg-primary')} style={{ left: x(s.start), width: w(s) }} title={`${stepDef(s.id).label}: ${s.start} to ${s.end}, ${name(s.owner)}`}>{stepDef(s.id).label} · {name(s.owner)}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto" tabIndex={0}>
        <table className="w-full min-w-[34rem] text-xs">
          <thead className="text-left text-muted-foreground"><tr><th>Step</th><th>Start</th><th>End</th><th>Owner</th></tr></thead>
          <tbody>{plan.steps.map((s) => {
            const need = roleFor(r, s.id)
            const ppl = [...team].sort((a, b) => Number(b.roles.includes(need)) - Number(a.roles.includes(need)))
            return (
              <tr key={s.id} className="border-t border-border">
                <td className="py-1 pr-2">{stepDef(s.id).label}<br /><span className="text-muted-foreground">{ROLE_LABEL[need]}</span></td>
                <td><input aria-label={`${stepDef(s.id).label} start`} type="date" className={field} value={s.start} onChange={(e) => e.target.value && set(s.id, { start: e.target.value })} /></td>
                <td><input aria-label={`${stepDef(s.id).label} end`} type="date" className={field} value={s.end} onChange={(e) => e.target.value && set(s.id, { end: e.target.value })} /></td>
                <td><select aria-label={`${stepDef(s.id).label} owner`} className={field} value={s.owner} onChange={(e) => set(s.id, { owner: e.target.value })}>
                  <option value="">—</option>{ppl.map((t) => <option key={t.id} value={t.id}>{t.name}{t.roles.includes(need) ? '' : ` (${t.roles.map((x) => ROLE_LABEL[x]).join(', ')})`}</option>)}</select></td>
              </tr>)
          })}</tbody>
        </table>
      </div>
    </section>
  )
}

function Workload({ live, plans, team, from, to }: { live: Report[]; plans: Project['plans']; team: Person[]; from: string; to: string }) {
  const load = useMemo(() => workload(live, plans, team), [live, plans, team])
  const weeks: string[] = []; for (let d = from; d <= to; d = addDays(d, 7)) weeks.push(d)
  const peak = (pid: string, wk: string) => { let m = 0; for (let i = 0; i < 7; i++) m = Math.max(m, load.get(pid)?.get(addDays(wk, i)) ?? 0); return m }
  const onLeave = (p: Person, wk: string) => p.leave.some((l) => wk <= l.to && addDays(wk, 6) >= l.from)
  return (
    <section className={cn(panel, 'flex flex-col gap-2')}>
      <h3 className="text-sm font-semibold">Workload by week</h3>
      <p className="text-xs text-muted-foreground">The most steps each person holds on one day in each week. Red means more than two at once (TL-07); a striped cell is leave.</p>
      <div className="overflow-x-auto" tabIndex={0}>
        <table className="text-[10px]"><tbody>{team.map((p) => (
          <tr key={p.id}><td className="whitespace-nowrap pr-2">{p.name}</td>
            {weeks.map((wk) => { const n = peak(p.id, wk); return <td key={wk} title={`${p.name}, week of ${wk}: ${n} step(s) at most${onLeave(p, wk) ? '; on leave' : ''}`} className={cn('h-4 w-2 min-w-2 border border-background', n > 2 ? 'bg-lab-red' : n === 2 ? 'bg-lab-amber' : n === 1 ? 'bg-primary/50' : 'bg-secondary', onLeave(p, wk) && 'bg-[repeating-linear-gradient(45deg,transparent_0_2px,currentColor_2px_3px)] text-muted-foreground')} /> })}</tr>))}
        </tbody></table>
      </div>
    </section>
  )
}

function TeamEditor({ team, setTeam }: { team: Person[]; setTeam: (f: (t: Person[]) => Person[]) => void }) {
  const [n, setN] = useState({ name: '', role: 'writer' as Role })
  const [lv, setLv] = useState<Record<string, { from: string; to: string }>>({})
  const upd = (id: string, f: (p: Person) => Person) => setTeam((t) => t.map((p) => (p.id === id ? f(p) : p)))
  return (
    <section className={cn(panel, 'flex flex-col gap-2')}>
      <h3 className="text-sm font-semibold">The team</h3>
      <p className="text-xs text-muted-foreground">Fictional people. Add leave to see which plans it breaks; give someone a second role to cover a gap.</p>
      <div className="overflow-x-auto" tabIndex={0}>
        <table className="w-full min-w-[36rem] text-xs"><thead className="text-left text-muted-foreground"><tr><th>Name</th><th>Roles</th><th>Leave</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{team.map((p) => (
            <tr key={p.id} className="border-t border-border align-top">
              <td className="py-1 pr-2">{p.name}</td>
              <td className="pr-2">{p.roles.map((r) => <span key={r} className="mr-1 inline-flex items-center gap-1 rounded bg-secondary px-1">{ROLE_LABEL[r]}{p.roles.length > 1 && <button aria-label={`Remove role ${ROLE_LABEL[r]}`} onClick={() => upd(p.id, (x) => ({ ...x, roles: x.roles.filter((y) => y !== r) }))}>×</button>}</span>)}
                <select aria-label={`Add a role for ${p.name}`} className={cn(field, 'mt-1 text-xs')} value="" onChange={(e) => e.target.value && upd(p.id, (x) => ({ ...x, roles: [...new Set([...x.roles, e.target.value as Role])] }))}><option value="">+ role</option>{ROLES.filter((r) => !p.roles.includes(r)).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></td>
              <td className="pr-2">{p.leave.map((l, i) => <div key={i}>{l.from} to {l.to} <button className="underline" onClick={() => upd(p.id, (x) => ({ ...x, leave: x.leave.filter((_, j) => j !== i) }))}>remove</button></div>)}
                <div className="mt-1 flex flex-wrap gap-1"><input aria-label={`Leave from for ${p.name}`} type="date" className={field} value={lv[p.id]?.from ?? ''} onChange={(e) => setLv({ ...lv, [p.id]: { from: e.target.value, to: lv[p.id]?.to ?? '' } })} /><input aria-label={`Leave to for ${p.name}`} type="date" className={field} value={lv[p.id]?.to ?? ''} onChange={(e) => setLv({ ...lv, [p.id]: { from: lv[p.id]?.from ?? '', to: e.target.value } })} />
                  <button className={btn} disabled={!lv[p.id]?.from || !lv[p.id]?.to || lv[p.id].to < lv[p.id].from} onClick={() => { upd(p.id, (x) => ({ ...x, leave: [...x.leave, lv[p.id]] })); setLv({ ...lv, [p.id]: { from: '', to: '' } }) }}>Add leave</button></div></td>
              <td><button className="underline" onClick={() => setTeam((t) => t.filter((x) => x.id !== p.id))}>Remove</button></td>
            </tr>))}</tbody></table>
      </div>
      <div className="flex flex-wrap gap-2">
        <input aria-label="New person's name" className={field} value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} placeholder="Name (fictional)" />
        <select aria-label="New person's role" className={field} value={n.role} onChange={(e) => setN({ ...n, role: e.target.value as Role })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
        <button className={btn} disabled={!n.name.trim()} onClick={() => { setTeam((t) => [...t, { id: `p${Date.now().toString(36)}`, name: n.name.trim(), roles: [n.role], leave: [] }]); setN({ ...n, name: '' }) }}>Add person</button>
      </div>
      <p className="text-[10px] text-muted-foreground">Steps: {STEPS.map((s) => s.label).join(' → ')}.</p>
    </section>
  )
}

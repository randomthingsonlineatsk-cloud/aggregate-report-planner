import type { Project, Region } from './domain/project'
import type { Draft } from './domain/reports'
import type { DsurPart } from './domain/dsur'
import { rsiAt } from './domain/dsur'
import { field, panel } from './ui'
import { cn } from './lib/utils'

/** The DSUR's own inputs: the RSI used in each region, and the snapshots the checks compare (exposure, deaths, dropouts). */
export function DsurPanel({ d, p, set, locked }: { d: Draft; p: Project; set: (f: (d: Draft) => Draft) => void; locked: boolean }) {
  const x = d.ds!
  const setX = (f: (x: DsurPart) => DsurPart) => set((dd) => ({ ...dd, ds: f(dd.ds!) }))
  const rsi = p.refs.filter((r) => r.kind === 'RSI').map((r) => r.version)
  const n = (v: number, f: (n: number) => void) => <input type="number" className={cn(field, 'w-20 px-1 py-0.5 text-xs')} value={v} onChange={(e) => f(Number(e.target.value))} />
  return (
    <fieldset disabled={locked} className="min-w-0 flex flex-col gap-4">
      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h3 className="text-sm font-semibold">Reference safety information by region</h3>
        <p className="text-xs text-muted-foreground">Expectedness in the DSUR is judged against the RSI in effect at the start of the period ({d.start}) in each region. An IB edition takes effect region by region, so the US and the EU can differ.</p>
        <div className="flex flex-wrap gap-3">
          {(['US', 'EU'] as Region[]).map((g) => (
            <label key={g} className="flex flex-col gap-1 text-xs">{g} RSI used
              <select className={field} value={x.rsi[g] ?? ''} onChange={(e) => setX((v) => ({ ...v, rsi: { ...v.rsi, [g]: e.target.value || null } }))}><option value="">—</option>{rsi.map((r) => <option key={r}>{r}</option>)}</select>
              <span className="text-muted-foreground">In effect on {d.start}: {rsiAt(p, g, d.start)?.version ?? 'none'}{rsiAt(p, g, d.start)?.terms?.length ? ` (${rsiAt(p, g, d.start)!.terms!.join(', ')})` : ''}</span>
            </label>
          ))}
        </div>
      </section>
      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h3 className="text-sm font-semibold">Snapshots: exposure, deaths and dropouts</h3>
        <div className="overflow-x-auto" tabIndex={0}><table className="text-xs">
          <thead className="text-left text-muted-foreground"><tr><th className="pr-3">Study</th><th className="pr-3">Status</th><th className="pr-3">On the drug</th><th className="pr-3">Comparator</th><th>Enrolled</th></tr></thead>
          <tbody>{x.inventory.map((t, i) => (
            <tr key={t.id}><td className="pr-3">{t.id}</td><td className="pr-3">{t.status}{t.blindedNow ? ', blinded' : ''}</td>
              <td className="pr-3">{n(t.drug, (v) => setX((s) => ({ ...s, inventory: s.inventory.map((y, j) => (j === i ? { ...y, drug: v } : y)) })))}</td>
              <td className="pr-3">{n(t.comparator, (v) => setX((s) => ({ ...s, inventory: s.inventory.map((y, j) => (j === i ? { ...y, comparator: v } : y)) })))}</td>
              <td>{n(t.enrolled, (v) => setX((s) => ({ ...s, inventory: s.inventory.map((y, j) => (j === i ? { ...y, enrolled: v } : y)) })))}</td></tr>
          ))}</tbody>
        </table></div>
        <label className="flex flex-col gap-1 text-xs">Deaths in the period (case IDs, one per line)<textarea className={cn(field, 'min-h-12 font-mono text-xs')} value={x.deaths.join('\n')} onChange={(e) => setX((s) => ({ ...s, deaths: e.target.value.split(/\s+/).filter(Boolean) }))} /></label>
        <div className="text-xs">
          <p className="mb-1">Dropouts for adverse events ({x.dropouts.length})</p>
          <ul className="flex flex-col gap-1">{x.dropouts.map((v, i) => <li key={i} className="flex items-center justify-between gap-2 rounded border border-border px-2 py-1"><span>{v.subject} · {v.pt} · {v.date}</span><button type="button" className="underline" onClick={() => setX((s) => ({ ...s, dropouts: s.dropouts.filter((_, j) => j !== i) }))}>Remove</button></li>)}</ul>
        </div>
      </section>
    </fieldset>
  )
}

import { useMemo, useState } from 'react'
import type { Project, Region } from './domain/project'
import { dataEnd, FROZEN_END, DDD_MG, DICTIONARY, exposure, isAlert, listed, ostreviaCases, sales, socTotals, tabulate, type Special } from './domain/safety'
import { exposureHtml, tabHtml } from './domain/reports'
import { btn, field, L, panel } from './ui'
import { cn } from './lib/utils'

const SPECIALS: Special[] = ['pregnancy', 'overdose', 'medication error', 'lack of effect', 'off-label use']

export function DataView({ p }: { p: Project }) {
  const [from, setFrom] = useState('2025-12-14')
  const [to, setTo] = useState('2026-03-13')
  const [region, setRegion] = useState<'' | Region | 'Other'>('')
  const [serious, setSerious] = useState(false)
  const [source, setSource] = useState('')
  const [sp, setSp] = useState<'' | Special>('')
  const [view, setView] = useState<'cases' | 'tab' | 'special' | 'exposure'>('cases')
  const cases = useMemo(() => ostreviaCases().filter((c) => c.received >= from && c.received <= to && (!region || c.country === region) && (!serious || c.serious) && (!source || c.source === source) && (!sp || c.special.includes(sp))), [from, to, region, serious, source, sp])
  const tab = useMemo(() => tabulate(from, to, p.dates.ibd, region && region !== 'Other' ? { region } : {}), [from, to, region, p.dates.ibd])
  return (
    <div className="flex flex-col gap-4">
      <section className={panel}>
        <h2 className="mb-1 font-semibold">Ostrevia safety database</h2>
        <p className="mb-3 text-xs text-muted-foreground">{ostreviaCases().length} fictional cases received from {p.dates.ibd} to {dataEnd()}: the post-marketing cases the Signal Detection Lab screens (same IDs) and the HRP-301 serious adverse events. Coded with {DICTIONARY}. The cases up to {FROZEN_END} are fixed (the missions use them); after that the database extends itself to the end of the last full month, one seeded quarter at a time, so the same date always gives the same cases. Listedness and 15-day Alert status are judged against the reference documents in Set-up.</p>
        <div className="flex flex-wrap items-end gap-3">
          <L label="Received from"><input type="date" className={field} value={from} onChange={(e) => setFrom(e.target.value)} /></L>
          <L label="to"><input type="date" className={field} value={to} onChange={(e) => setTo(e.target.value)} /></L>
          <L label="Country"><select className={field} value={region} onChange={(e) => setRegion(e.target.value as Region)}><option value="">All</option>{['US', 'EU', 'IN', 'Other'].map((r) => <option key={r}>{r}</option>)}</select></L>
          <L label="Source"><select className={field} value={source} onChange={(e) => setSource(e.target.value)}><option value="">All</option>{['spontaneous', 'solicited', 'literature', 'study'].map((r) => <option key={r}>{r}</option>)}</select></L>
          <L label="Special situation"><select className={field} value={sp} onChange={(e) => setSp(e.target.value as Special)}><option value="">Any</option>{SPECIALS.map((r) => <option key={r}>{r}</option>)}</select></L>
          <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={serious} onChange={(e) => setSerious(e.target.checked)} /> Serious only</label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {([['cases', `Cases (${cases.length})`], ['tab', 'Tabulation'], ['special', 'Special situations'], ['exposure', 'Exposure']] as const).map(([k, l]) => <button key={k} className={cn(btn, view === k && 'border-primary')} onClick={() => setView(k)}>{l}</button>)}
        </div>
      </section>
      {view === 'cases' && <section tabIndex={0} aria-label="Scrollable table" className={cn(panel, 'overflow-x-auto')}>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr>{['Case', 'Received', 'Country', 'Source', 'PT', 'SOC', 'Serious', 'Outcome', 'Listed (US label)', '15-day Alert', 'Special'].map((h) => <th key={h} className="py-1 pr-2">{h}</th>)}</tr></thead>
          <tbody>{cases.slice(0, 250).map((c) => {
            const alert = isAlert(p.refs, c)
            return (
              <tr key={c.id} className={cn('border-t border-border', c.dupOf && 'opacity-50')}>
                <td className="py-1 pr-2 font-mono text-xs">{c.id}{c.dupOf && <div className="text-[10px]">duplicate of {c.dupOf}</div>}</td><td className="pr-2">{c.received}</td><td className="pr-2">{c.country}</td><td className="pr-2">{c.source}</td>
                <td className="pr-2">{c.pt}</td><td className="pr-2 text-xs">{c.soc}</td><td className="pr-2">{c.serious ? 'Yes' : 'No'}</td><td className={cn('pr-2', c.outcome === 'fatal' && 'text-lab-red')}>{c.outcome}</td>
                <td className="pr-2">{listed(p.refs, 'US label', 'US', c.received, c.pt) ? 'Yes' : 'No'}</td><td className="pr-2">{alert ? 'Yes' : ''}</td><td className="text-xs">{c.special.join(', ')}</td>
              </tr>
            )
          })}</tbody>
        </table>
        {cases.length > 250 && <p className="mt-2 text-xs text-muted-foreground">Showing 250 of {cases.length}. Narrow the dates to see the rest.</p>}
      </section>}
      {view === 'tab' && <section tabIndex={0} aria-label="Scrollable table" className={cn(panel, 'report overflow-x-auto')}>
        <div dangerouslySetInnerHTML={{ __html: tabHtml(tab) }} />
        <p className="mt-2 text-xs text-muted-foreground">{socTotals(tab).size} SOCs. Duplicates are removed; study cases are tabulated separately (PBRER 6.2, phase 3).</p>
      </section>}
      {view === 'special' && <section className={panel}>
        <table className="text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="pr-4">Special situation</th><th className="pr-4">In the period</th><th>Cumulative</th></tr></thead>
          <tbody>{SPECIALS.map((s) => <tr key={s} className="border-t border-border"><td className="py-1 pr-4">{s}</td><td className="pr-4">{ostreviaCases().filter((c) => c.special.includes(s) && c.received >= from && c.received <= to).length}</td><td>{ostreviaCases().filter((c) => c.special.includes(s) && c.received <= to).length}</td></tr>)}</tbody></table>
        <p className="mt-2 text-xs text-muted-foreground">Pregnancy, overdose, medication error, lack of effect and off-label use are reported even without an adverse reaction (E2C(R2) 9.3; GVP VI).</p>
      </section>}
      {view === 'exposure' && <ExposureCalc from={from} to={to} />}
    </div>
  )
}

function ExposureCalc({ from, to }: { from: string; to: string }) {
  const [regions, setRegions] = useState<Region[]>(['US', 'EU', 'IN'])
  const [ddd, setDdd] = useState(DDD_MG)
  const e = useMemo(() => exposure(from, to, regions, ddd || DDD_MG), [from, to, regions, ddd])
  const quarters = [...new Set(sales().map((s) => s.quarter))]
  return (
    <section className={cn(panel, 'flex flex-col gap-3')}>
      <h2 className="font-semibold">Exposure calculator</h2>
      <p className="text-xs text-muted-foreground">Patient-days = units sold × strength ÷ defined daily dose (DDD); patient-years = patient-days ÷ 365.25. A quarter partly inside the period counts pro rata by days.</p>
      <div className="flex flex-wrap items-end gap-3">
        {(['US', 'EU', 'IN'] as Region[]).map((g) => <label key={g} className="flex items-center gap-1 text-sm"><input type="checkbox" checked={regions.includes(g)} onChange={(ev) => setRegions((x) => (ev.target.checked ? [...x, g] : x.filter((y) => y !== g)))} />{g}</label>)}
        <L label="DDD (mg)" hint={`The recorded assumption is ${DDD_MG} mg.`}><input type="number" min={1} className={cn(field, 'w-24')} value={ddd} onChange={(ev) => setDdd(Number(ev.target.value))} /></L>
      </div>
      <div tabIndex={0} aria-label="Exposure table" className="report overflow-x-auto" dangerouslySetInnerHTML={{ __html: exposureHtml(e) }} />
      <details className="text-xs"><summary className="cursor-pointer text-muted-foreground">Quarterly sales (units)</summary>
        <div className="overflow-x-auto" tabIndex={0}><table className="mt-2"><thead><tr><th className="pr-3 text-left">Quarter</th>{(['US', 'EU', 'IN'] as Region[]).flatMap((r) => ['10', '25'].map((f) => <th key={r + f} className="pr-3 text-left">{r} {f} mg</th>))}</tr></thead>
          <tbody>{quarters.map((q) => <tr key={q}><td className="pr-3">{q}</td>{(['US', 'EU', 'IN'] as Region[]).flatMap((r) => ['10', '25'].map((f) => <td key={r + f} className="pr-3">{(sales().find((s) => s.quarter === q && s.region === r && s.formulation === f)?.units ?? 0).toLocaleString('en-GB')}</td>))}</tr>)}</tbody></table></div>
      </details>
    </section>
  )
}

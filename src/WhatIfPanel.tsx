import { useMemo, useState } from 'react'
import { addDays, addMonths, today } from './domain/dates'
import { TYPE_LABEL } from './domain/calendar'
import { EURD, eurdById } from './domain/eurd'
import type { GapOption, Project } from './domain/project'
import { whatIf } from './domain/whatif'
import { btn, btnPrimary, field, L, panel } from './ui'
import { cn } from './lib/utils'

const KIND_CLS = { moved: 'bg-lab-amber-soft text-lab-amber', added: 'bg-lab-cdsco-soft text-lab-cdsco', removed: 'bg-lab-red-soft text-lab-red' }

/** Try a change on a copy of the project and see what it does to the calendar. */
export function WhatIfPanel({ p, setP }: { p: Project; setP: (f: (p: Project) => Project) => void }) {
  const [sb, setSb] = useState<Project | null>(null)
  const res = useMemo(() => (sb ? whatIf(p, sb, today()) : null), [p, sb])
  const e = sb ? sb.eurdCustom ?? eurdById(sb.eurdId) : null
  const date = (k: keyof Project['dates'], label: string) => sb && <L label={label}><input type="date" className={field} value={sb.dates[k]} onChange={(ev) => setSb({ ...sb, dates: { ...sb.dates, [k]: ev.target.value } })} /></L>
  const setEurd = (patch: Partial<NonNullable<typeof e>>) => sb && e && setSb({ ...sb, eurdCustom: { ...e, ...patch } })
  return (
    <section className={cn(panel, 'flex flex-col gap-3')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="font-semibold">What if…?</h2>
          <p className="text-xs text-muted-foreground">Try a change on a copy of the project (a later EU approval, a different EURD frequency, a waiver, a new region) and see every report that moves, appears or disappears in the planning window, and which checks change, before you apply it. Your manual edits to the calendar are left out of the copy.</p></div>
        {!sb ? <button className={btnPrimary} onClick={() => setSb(structuredClone(p))}>Start a what-if</button>
          : <div className="flex gap-2"><button className={btnPrimary} onClick={() => { if (confirm('Apply these changes to the project? Manual calendar edits stay.')) { setP((x) => ({ ...sb, overrides: x.overrides, plans: x.plans, compliance: x.compliance, requests: x.requests, inspection: x.inspection, xr: x.xr })); setSb(null) } }}>Apply to the project</button><button className={btn} onClick={() => setSb(null)}>Discard</button></div>}
      </div>
      {sb && <>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {date('ibd', 'International birth date')}{date('usApproval', 'US approval')}{date('euApproval', 'EU approval')}{date('indiaApproval', 'India approval')}
          <L label="EURD entry"><select className={field} value={sb.eurdCustom ? 'custom' : sb.eurdId} onChange={(ev) => setSb(ev.target.value === 'custom' ? { ...sb, eurdCustom: e ?? undefined } : { ...sb, eurdId: ev.target.value, eurdCustom: undefined })}>{EURD.map((x) => <option key={x.id} value={x.id}>{x.substance}</option>)}<option value="custom">Edit this entry…</option></select></L>
          {sb.eurdCustom && e && <>
            <L label="EURD: every (months)"><select className={field} value={e.frequencyMonths} onChange={(ev) => setEurd({ frequencyMonths: Number(ev.target.value) })}>{[6, 12, 24, 36, 60].map((n) => <option key={n} value={n}>{n}</option>)}</select></L>
            <L label="EURD: amendment published"><input type="date" className={field} value={e.amendment?.published ?? ''} onChange={(ev) => setEurd({ amendment: ev.target.value ? { published: ev.target.value, frequencyMonths: e.amendment?.frequencyMonths ?? 36, note: 'What-if amendment.' } : null })} /></L>
            {e.amendment && <L label="EURD: new frequency (months)"><select className={field} value={e.amendment.frequencyMonths} onChange={(ev) => setEurd({ amendment: { ...e.amendment!, frequencyMonths: Number(ev.target.value) } })}>{[6, 12, 24, 36, 60].map((n) => <option key={n} value={n}>{n}</option>)}</select></L>}
          </>}
          <L label="US waiver (PBRER)"><select className={field} value={sb.us.waiver ? sb.us.waiver.gap : 'none'} onChange={(ev) => setSb({ ...sb, us: { ...sb.us, waiver: ev.target.value === 'none' ? null : { granted: sb.us.waiver?.granted ?? today(), firstDlp: sb.us.waiver?.firstDlp ?? addDays(addMonths(sb.dates.usApproval || today(), 48), -1), months: sb.us.waiver?.months ?? 12, gap: ev.target.value as GapOption } } })}><option value="none">No waiver</option><option value="overlap">Waiver, gap: overlap</option><option value="one-time PADER">Waiver, gap: one-time PADER</option><option value="extend">Waiver, gap: extend the first PBRER</option></select></L>
          {sb.us.waiver && <L label="Waiver: first PBRER DLP"><input type="date" className={field} value={sb.us.waiver.firstDlp} onChange={(ev) => setSb({ ...sb, us: { ...sb.us, waiver: { ...sb.us.waiver!, firstDlp: ev.target.value } } })} /></L>}
          <fieldset className="flex min-w-0 flex-wrap items-center gap-3 text-sm sm:col-span-2"><legend className="text-xs">Regions</legend>
            {([['jp', 'Japan', { approval: addMonths(sb.dates.ibd || today(), 12), reexamYears: 8, anchor: sb.dates.ibd }], ['ca', 'Canada', { firstSale: addMonths(sb.dates.ibd || today(), 6), anchor: sb.dates.ibd }], ['br', 'Brazil', { approval: addMonths(sb.dates.ibd || today(), 10), months: 12, firstDlp: addDays(addMonths(sb.dates.ibd || today(), 12), -1) }]] as const).map(([k, label, def]) =>
              <label key={k} className="flex items-center gap-1"><input type="checkbox" checked={!!sb.more?.[k]} onChange={(ev) => setSb({ ...sb, more: { ...sb.more, [k]: ev.target.checked ? def : undefined } })} />{label}</label>)}
          </fieldset>
        </div>
        {res && <div className="flex flex-col gap-2 text-sm">
          <p>Reports in the window: {res.before} now, {res.after} after the change. {res.changes.filter((c) => c.kind === 'moved').length} move, {res.changes.filter((c) => c.kind === 'added').length} appear, {res.changes.filter((c) => c.kind === 'removed').length} disappear.</p>
          {res.newFindings.length > 0 && <ul className="flex flex-col gap-1 text-xs">{res.newFindings.map((f, i) => <li key={i} className={cn('rounded px-2 py-1', f.severity === 'high' ? 'bg-lab-red-soft' : f.severity === 'medium' ? 'bg-lab-amber-soft' : 'bg-secondary')}>New: <b>{f.rule}</b> {f.message}</li>)}</ul>}
          {res.gone.length > 0 && <p className="text-xs text-lab-cdsco">{res.gone.length} current finding(s) would go away.</p>}
          {res.changes.length ? <div className="overflow-x-auto" tabIndex={0}><table className="w-full min-w-[36rem] text-xs"><thead className="text-left text-muted-foreground"><tr><th>Change</th><th>Report</th><th>Now: DLP → due</th><th>After: DLP → due</th></tr></thead>
            <tbody>{res.changes.map((c, i) => <tr key={i} className="border-t border-border"><td className="py-1 pr-2"><span className={cn('rounded px-1.5', KIND_CLS[c.kind])}>{c.kind}</span></td><td className="pr-2">{TYPE_LABEL[c.type]}</td><td className="pr-2">{c.before ? `${c.before.dlp} → ${c.before.due}` : '—'}</td><td>{c.after ? `${c.after.dlp} → ${c.after.due}` : '—'}</td></tr>)}</tbody></table></div>
            : <p className="text-xs text-muted-foreground">No report in the window changes.</p>}
        </div>}
      </>}
    </section>
  )
}

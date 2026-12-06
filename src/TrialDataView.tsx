import { useMemo, useState } from 'react'
import type { Project } from './domain/project'
import { devCases, devProductOf, dropouts, trials } from './domain/devdata'
import { dataEnd } from './domain/safety'
import { rsiAt } from './domain/dsur'
import { btn, field, L, panel } from './ui'
import { cn } from './lib/utils'

/** The development data of an investigational product: trials, adverse events, deaths and dropouts. */
export function TrialDataView({ p }: { p: Project }) {
  const product = devProductOf(p.product.code)
  const [upTo, setUpTo] = useState(dataEnd() < '2026-10-31' ? dataEnd() : '2026-10-31')
  const [serious, setSerious] = useState(true)
  const [view, setView] = useState<'cases' | 'trials' | 'disposition'>('cases')
  const cases = useMemo(() => devCases(product, upTo).filter((c) => !serious || c.serious), [product, upTo, serious])
  return (
    <div className="flex flex-col gap-4">
      <section className={panel}>
        <h2 className="mb-1 font-semibold">{p.product.brand} development data</h2>
        <p className="mb-3 text-xs text-muted-foreground">GLV-12-301 subjects, adverse events and disposition from the CSR &amp; Narrative Studio's SDTM data (the same cases the CSR, TLF and SDTM apps hold); GLV-12-201 and phase 1 summarised from the Protocol Builder's IB. GLV-12-301 stays blinded until its database lock, so its arm is shown as "Blinded". Fictional.</p>
        <div className="flex flex-wrap items-end gap-3">
          <L label="Data up to"><input type="date" className={field} value={upTo} onChange={(e) => setUpTo(e.target.value || upTo)} /></L>
          <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={serious} onChange={(e) => setSerious(e.target.checked)} /> Serious only</label>
          {([['cases', `Adverse events (${cases.length})`], ['trials', 'Trials and exposure'], ['disposition', 'Deaths and dropouts']] as const).map(([k, l]) => <button key={k} className={cn(btn, view === k && 'border-primary')} onClick={() => setView(k)}>{l}</button>)}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">RSI in effect on {upTo}: US {rsiAt(p, 'US', upTo)?.version ?? '—'}, EU {rsiAt(p, 'EU', upTo)?.version ?? '—'}.</p>
      </section>
      {view === 'cases' && <section tabIndex={0} aria-label="Scrollable table" className={cn(panel, 'overflow-x-auto')}>
        <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr>{['Event', 'Study', 'Subject', 'Arm', 'PT', 'SOC', 'Onset', 'Serious', 'Related', 'Outcome'].map((h) => <th key={h} className="py-1 pr-2">{h}</th>)}</tr></thead>
          <tbody>{cases.map((c) => <tr key={c.id} className="border-t border-border"><td className="py-1 pr-2 font-mono text-xs">{c.id}</td><td className="pr-2">{c.study}</td><td className="pr-2 font-mono text-xs">{c.subject}</td><td className="pr-2">{c.arm}</td><td className="pr-2">{c.pt}</td><td className="pr-2 text-xs">{c.soc}</td><td className="pr-2">{c.onset}</td><td className="pr-2">{c.serious ? 'Yes' : 'No'}</td><td className="pr-2">{c.related ? 'Yes' : 'No'}</td><td className={cn('pr-2', c.death && 'text-lab-red')}>{c.outcome}</td></tr>)}</tbody></table>
      </section>}
      {view === 'trials' && <section tabIndex={0} aria-label="Scrollable table" className={cn(panel, 'overflow-x-auto')}>
        <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr>{['Study', 'Phase', 'Population', 'Started', 'Status', 'On the drug', 'Comparator', 'Enrolled'].map((h) => <th key={h} className="py-1 pr-2">{h}</th>)}</tr></thead>
          <tbody>{trials(product, upTo).map((t) => <tr key={t.id} className="border-t border-border"><td className="py-1 pr-2">{t.id}</td><td className="pr-2">{t.phase}</td><td className="pr-2">{t.population}</td><td className="pr-2">{t.start}</td><td className="pr-2">{t.status}{t.blindedNow ? ', blinded' : ''}</td><td className="pr-2">{t.blindedNow ? '—' : t.drug}</td><td className="pr-2">{t.blindedNow ? '—' : t.comparator}</td><td>{t.enrolled}</td></tr>)}</tbody></table>
      </section>}
      {view === 'disposition' && <section className={cn(panel, 'flex flex-col gap-2 text-sm')}>
        <h3 className="font-semibold">Deaths</h3>
        <ul>{devCases(product, upTo).filter((c) => c.death).map((c) => <li key={c.id}>{c.subject} ({c.study}, {c.arm}): {c.pt}, {c.onset}, {c.related ? 'related' : 'not related'}</li>)}</ul>
        <h3 className="font-semibold">Dropouts for adverse events</h3>
        <ul>{dropouts(product, '2000-01-01', upTo).map((d) => <li key={d.subject}>{d.subject} ({d.study}, {d.arm}): {d.pt}, {d.date}</li>)}</ul>
      </section>}
    </div>
  )
}

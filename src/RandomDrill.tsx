import { useMemo, useState } from 'react'
import { addDays, addMonths } from './domain/dates'
import { TYPE_LABEL, type ReportType } from './domain/calendar'
import type { Row } from './domain/missions'
import { gradeScenario, keyOf, scenario } from './domain/randomProduct'
import type { State } from './domain/store'
import { btn, btnPrimary, field, L, panel } from './ui'
import { cn } from './lib/utils'

/** The calendar drill on a new fictional product each time. */
export function RandomDrill({ state, setState }: { state: State; setState: (f: (s: State) => State) => void }) {
  const d = state.drill
  const s = useMemo(() => (d ? scenario(d.seed) : null), [d])
  const [type, setType] = useState<ReportType | ''>(''), [dlp, setDlp] = useState(''), [due, setDue] = useState('')
  const [graded, setGraded] = useState(false)
  const setD = (f: (x: NonNullable<State['drill']>) => NonNullable<State['drill']>) => setState((st) => (st.drill ? { ...st, drill: f(st.drill) } : st))
  const rows = d?.rows ?? []
  const add = (r: Omit<Row, 'id'>) => setD((x) => ({ ...x, rows: [...x.rows, { ...r, id: `r-${Date.now().toString(36)}-${x.rows.length}` }] }))
  const repeat = (t: ReportType) => { const rs = rows.filter((r) => r.type === t).sort((a, b) => a.dlp.localeCompare(b.dlp)); if (rs.length < 2) return; const [a, b] = rs.slice(-2); const months = Math.round((Date.parse(b.dlp) - Date.parse(a.dlp)) / (30.44 * 864e5)); const n = addDays(addMonths(addDays(b.dlp, 1), months), -1); add({ type: t, dlp: n, due: addDays(n, Math.round((Date.parse(b.due) - Date.parse(b.dlp)) / 864e5)) }) }
  const res = s && graded ? gradeScenario(s, rows) : null
  const t0 = (type || s?.types[0] || 'PADER') as ReportType
  return (
    <section className={cn(panel, 'flex flex-col gap-3')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="font-semibold">Practice: a new product every time</h2>
          <p className="text-xs text-muted-foreground">Mission M1 again, on a product invented for you: random birth dates and regions, its own EURD entry, and one or two surprises (a US waiver, an EURD frequency change, an India extension, Japan, Canada or Brazil). The planner's own calendar is the answer key. Practice only: it does not count towards the certificate.</p></div>
        <button className={btnPrimary} onClick={() => { setGraded(false); setType(''); setState((st) => ({ ...st, drill: { seed: Math.floor(Math.random() * 2 ** 31), rows: [], revealed: false } })) }}>{d ? 'Another product' : 'Make me a product'}</button>
      </div>
      {s && d && <>
        <ul className="list-disc pl-5 text-sm">{s.brief.map((b) => <li key={b}>{b}</li>)}</ul>
        <div className="flex flex-wrap items-end gap-2">
          <L label="Report"><select className={field} value={t0} onChange={(e) => setType(e.target.value as ReportType)}>{s.types.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</select></L>
          <L label="DLP"><input type="date" className={field} value={dlp} onChange={(e) => setDlp(e.target.value)} /></L>
          <L label="Due"><input type="date" className={field} value={due} onChange={(e) => setDue(e.target.value)} /></L>
          <button className={btnPrimary} disabled={!dlp || !due || d.revealed} onClick={() => { add({ type: t0, dlp, due }); setDlp(''); setDue('') }}>Add</button>
          <button className={btn} disabled={rows.filter((r) => r.type === t0).length < 2 || d.revealed} onClick={() => repeat(t0)}>Repeat</button>
        </div>
        <div className="overflow-x-auto" tabIndex={0}><table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th>Report</th><th>DLP</th><th>Due</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{[...rows].sort((a, b) => a.type.localeCompare(b.type) || a.dlp.localeCompare(b.dlp)).map((r) => <tr key={r.id} className="border-t border-border"><td className="py-1 pr-2">{TYPE_LABEL[r.type]}</td><td className="pr-2">{r.dlp}</td><td className="pr-2">{r.due}</td><td>{!d.revealed && <button className="text-xs underline" onClick={() => setD((x) => ({ ...x, rows: x.rows.filter((y) => y.id !== r.id) }))}>Remove</button>}</td></tr>)}</tbody></table></div>
        <div className="flex flex-wrap gap-2">
          <button className={btnPrimary} disabled={!rows.length} onClick={() => setGraded(true)}>Check</button>
          <button className={btn} onClick={() => { setGraded(true); setD((x) => ({ ...x, revealed: true })) }}>Show the answer</button>
        </div>
        {res && <div className="flex flex-col gap-1 text-sm"><p className={res.passed ? 'text-lab-cdsco' : 'text-lab-amber'}>{res.percent}% ({res.score} of {res.max} points){res.passed ? ': passed.' : '.'}</p>
          <ul className="text-xs">{res.checks.map((c) => <li key={c.label} className={c.ok ? 'text-lab-cdsco' : 'text-lab-red'}>{c.ok ? '✓' : '✗'} {c.label}</li>)}</ul>
          {res.hints.length > 0 && <ul className="list-disc pl-5 text-xs">{res.hints.map((h) => <li key={h}>{h}</li>)}</ul>}</div>}
        {d.revealed && <div className="overflow-x-auto" tabIndex={0}><h3 className="text-sm font-semibold">The answer</h3><table className="w-full text-xs"><thead className="text-left text-muted-foreground"><tr><th>Report</th><th>Interval</th><th>DLP</th><th>Due</th><th>Why</th></tr></thead>
          <tbody>{keyOf(s).map((r) => <tr key={r.id} className="border-t border-border align-top"><td className="py-1 pr-2">{TYPE_LABEL[r.type]}</td><td className="pr-2">{r.start}</td><td className="pr-2">{r.dlp}</td><td className="pr-2">{r.due}</td><td>{r.basis}</td></tr>)}</tbody></table></div>}
      </>}
    </section>
  )
}

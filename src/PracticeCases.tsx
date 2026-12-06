import { useRef, useState } from 'react'
import { CRITERIA, explain, fromFile, keyClock, keyListing, parsePractice, SAMPLES, scorePractice, tabulate, type Clock, type Practice } from './domain/practice'
import { btn, btnPrimary, field, panel } from './ui'
import { cn } from './lib/utils'

const CLOCKS: Clock[] = ['not a SUSAR', '7 days', '15 days']
type Who = { userId: string; classId: string | null }

/** Free practice on trial safety cases from Pharmacovigilance Detective and the other apps. */
export function PracticeCases({ practice, setPractice, who }: { practice: Practice | null; setPractice: (p: Practice | null) => void; who: Who }) {
  const ref = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const load = async (f: File) => { try { setPractice(parsePractice(await f.text(), who)); setMsg('') } catch (e) { setMsg((e as Error).message) } }
  const p = practice
  const set = (f: (p: Practice) => Practice) => p && setPractice(f(p))
  const s = p ? scorePractice(p) : null
  return (
    <section className={cn(panel, 'flex flex-col gap-3')}>
      <div>
        <h2 className="font-semibold">Practice: trial safety cases from the other apps</h2>
        <p className="text-xs text-muted-foreground">Free practice, not a mission: it does not count towards the certificate. Load a safety cases file (format <code>csr-studio/safety-cases</code>). Pharmacovigilance Detective exports one from its Trial cases tab ("Export the cases for the CSR"), and the PV Intake &amp; Triage Console and the CSR &amp; Narrative Studio use the same format. For each serious case, decide whether it goes in the DSUR's interval line listing of serious adverse reactions, and which expedited clock would apply if it were unexpected against the RSI.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {SAMPLES.map((x) => <button key={x.id} className={btn} onClick={() => { setPractice(fromFile(x.file, who)); setMsg('') }}>{x.label}</button>)}
        <button className={btn} onClick={() => ref.current?.click()}>Load a file…</button>
        <input ref={ref} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = '' }} />
        {p && <button className={btn} onClick={() => setPractice(null)}>Clear</button>}
      </div>
      {msg && <p role="alert" className="text-xs text-lab-red">{msg}</p>}
      {p && <>
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <p className="w-full min-w-0 sm:w-auto sm:flex-1"><b>{p.study}</b> · {p.cases.length} serious case(s){p.source && <span className="block text-xs text-muted-foreground">{p.source}</span>}</p>
          <label className="flex flex-col text-xs">DSUR period start<input type="date" className={field} value={p.start} onChange={(e) => set((q) => ({ ...q, start: e.target.value, checked: false }))} /></label>
          <label className="flex flex-col text-xs">Data lock point<input type="date" className={field} value={p.dlp} onChange={(e) => set((q) => ({ ...q, dlp: e.target.value, checked: false }))} /></label>
        </div>
        <p className="text-xs text-muted-foreground">Rules used: a case is a serious adverse reaction when the investigator or the sponsor finds a reasonable possibility that the drug caused it (in the EU the sponsor may not downgrade the investigator's assessment; this app counts "unlikely related" as not related, as many sponsors' mapping does). The interval is by the date the sponsor received the case. A SUSAR that is fatal or life-threatening is due in 7 days, any other in 15 days (21 CFR 312.32; Regulation (EU) 536/2014, Article 42).</p>
        <ol className="flex flex-col gap-2">
          {p.cases.map((c) => {
            const a = p.answers[c.caseId] ?? {}, e = explain(c, p)
            const okL = a.listing === keyListing(c, p), okC = a.clock === keyClock(c)
            const ans = (patch: Partial<typeof a>) => set((q) => ({ ...q, checked: false, answers: { ...q.answers, [c.caseId]: { ...a, ...patch } } }))
            return (
              <li key={c.caseId} className="min-w-0 rounded-md border border-border p-2 text-sm">
                <p><b>{c.caseId}</b> · subject {c.subj} · <b>{c.term}</b></p>
                <p className="text-xs text-muted-foreground">Onset {c.onset}{c.end ? `, ended ${c.end}` : ''} · received {c.received} · serious: {c.criteria.map((x) => CRITERIA[x] ?? x).join(', ') || '—'} · outcome {c.outcome.toLowerCase()} · causality: investigator {c.causality.toLowerCase()}{c.sponsorCausality ? `, sponsor ${c.sponsorCausality.toLowerCase()}` : ''}{c.action ? ` · ${c.action.toLowerCase()}` : ''}</p>
                {c.narrative && <details className="text-xs"><summary className="cursor-pointer">Narrative</summary><p className="mt-1 whitespace-pre-wrap">{c.narrative}</p></details>}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs">
                  <fieldset className="flex min-w-0 flex-wrap items-center gap-2"><legend className="sr-only">Line listing</legend><span>In the interval line listing?</span>
                    {[true, false].map((v) => <label key={String(v)} className="flex items-center gap-1"><input type="radio" name={`l-${c.caseId}`} checked={a.listing === v} onChange={() => ans({ listing: v })} />{v ? 'Yes' : 'No'}</label>)}</fieldset>
                  <fieldset className="flex min-w-0 flex-wrap items-center gap-2"><legend className="sr-only">Clock</legend><span>If unexpected:</span>
                    {CLOCKS.map((v) => <label key={v} className="flex items-center gap-1"><input type="radio" name={`c-${c.caseId}`} checked={a.clock === v} onChange={() => ans({ clock: v })} />{v}</label>)}</fieldset>
                </div>
                {p.checked && <ul className="mt-2 flex flex-col gap-1 text-xs">
                  <li className={okL ? 'text-lab-cdsco' : 'text-lab-red'}>{okL ? 'Right.' : 'Not quite.'} {e.listing}</li>
                  <li className={okC ? 'text-lab-cdsco' : 'text-lab-red'}>{okC ? 'Right.' : 'Not quite.'} {e.clock}</li>
                </ul>}
              </li>
            )
          })}
        </ol>
        <div className="flex flex-wrap items-center gap-3">
          <button className={btnPrimary} onClick={() => set((q) => ({ ...q, checked: true }))}>Check my answers</button>
          {p.checked && s && <span className="text-sm">{s.right} of {s.total} right ({s.percent}%)</span>}
        </div>
        <div className="overflow-x-auto" tabIndex={0}>
          <h3 className="mb-1 text-sm font-semibold">Cases by term</h3>
          <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th>Term</th><th>Serious cases</th><th>Related (SARs)</th><th>Received in period</th><th>Fatal</th></tr></thead>
            <tbody>{tabulate(p).map((r) => <tr key={r.term} className="border-t border-border"><td>{r.term}</td><td>{r.cases}</td><td>{r.sar}</td><td>{r.interval}</td><td>{r.fatal}</td></tr>)}</tbody></table>
        </div>
      </>}
    </section>
  )
}

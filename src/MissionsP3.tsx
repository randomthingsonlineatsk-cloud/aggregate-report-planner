import { useState } from 'react'
import type { Project } from './domain/project'
import { B1, B2, B2_DATES, B2_IMPLEMENT, B2_OUTCOMES, b2Requests, calFor, emptyB2, gradeB1, gradeB2, type Result } from './domain/missions'
import type { State } from './domain/store'
import { generate } from './domain/calendar'
import { btn, btnPrimary, field, panel } from './ui'
import { cn } from './lib/utils'

/** A fixed shuffle per question, so the right answer is not always first. */
const order = (id: string, n: number) => { const idx = [...Array(n).keys()]; let h = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); for (let i = n - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]] } return idx }

function Score({ r, pass }: { r: Result; pass: number }) {
  return (
    <div>
      <p className={cn('text-sm font-semibold', r.passed ? 'text-lab-cdsco' : 'text-lab-amber')}>{r.percent}% ({r.score} of {r.max}). {r.passed ? 'Passed.' : `Pass mark ${pass}%.`}</p>
      <ul className="mt-1 flex flex-col gap-0.5 text-xs">{r.checks.map((c) => <li key={c.label} className={c.ok ? 'text-lab-cdsco' : 'text-muted-foreground'}>{c.ok ? '✓' : '○'} {c.label}</li>)}</ul>
    </div>
  )
}

export function MissionsP3({ p, state, setState, goReports }: { p: Project; state: State; setState: (f: (s: State) => State) => void; goReports: () => void }) {
  const [r1, setR1] = useState<Result | null>(null)
  const [r2, setR2] = useState<Result | null>(null)
  const pass = (id: string) => setState((s) => ({ ...s, missionsPassed: [...new Set([...s.missionsPassed, id])] }))
  const cal = generate(p).find((r) => r.type === 'PSUR' && r.dlp === B1.dlp)
  const a = state.b2 ?? emptyB2()
  const setA = (f: (x: typeof a) => typeof a) => setState((s) => ({ ...s, b2: f(s.b2 ?? emptyB2()) }))
  const Head = ({ m }: { m: { id: string; title: string } }) => <div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{m.id}. {m.title}</h2>{state.missionsPassed.includes(m.id) && <span className="rounded bg-lab-cdsco-soft px-2 text-xs text-lab-cdsco">Passed</span>}</div>
  void calFor
  return (
    <>
      <section className={cn(panel, 'flex flex-col gap-3')}>
        <Head m={B1} />
        <ul className="list-disc pl-5 text-sm">{B1.brief.map((b) => <li key={b}>{b}</li>)}</ul>
        {!cal && <p className="text-sm text-lab-amber">This PSUR is not in the calendar: reset the project to Ostrevia in Set-up.</p>}
        <div className="flex gap-2">
          <button className={btn} onClick={goReports}>Go to Reports</button>
          <button className={btnPrimary} disabled={!cal} onClick={() => { const g = gradeB1(cal ? state.drafts[cal.id] : undefined, p); setR1(g); if (g.passed) pass('B1') }}>Check my benefit-risk section</button>
        </div>
        {r1 && <Score r={r1} pass={B1.pass} />}
      </section>
      <section className={cn(panel, 'flex flex-col gap-3')}>
        <Head m={B2} />
        <ul className="list-disc pl-5 text-sm">{B2.brief.map((b) => <li key={b}>{b}</li>)}</ul>
        <h3 className="text-sm font-semibold">1. The timetable (Day 0 = {B2.start})</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {B2_DATES.map((d) => <label key={d.key} className="flex flex-col gap-1 text-xs">{d.label}<input type="date" className={field} value={a.dates[d.key] ?? ''} onChange={(e) => setA((x) => ({ ...x, dates: { ...x.dates, [d.key]: e.target.value } }))} /></label>)}
        </div>
        <h3 className="text-sm font-semibold">2. The rapporteur's requests</h3>
        {b2Requests(p).map((q) => (
          <div key={q.id} className="text-sm">
            <p className="mb-1"><b>{q.id}.</b> {q.text}</p>
            <div className="flex flex-col gap-1">{order(q.id, q.options.length).map((i) => <label key={i} className="flex items-start gap-2 text-xs"><input type="radio" name={`b2-${q.id}`} checked={a.answers[q.id] === i} onChange={() => setA((x) => ({ ...x, answers: { ...x.answers, [q.id]: i } }))} />{q.options[i]}</label>)}</div>
          </div>
        ))}
        <h3 className="text-sm font-semibold">3. The outcome</h3>
        <div className="flex flex-col gap-1">{order('outcome', B2_OUTCOMES.length).map((i) => <label key={i} className="flex items-start gap-2 text-xs"><input type="radio" name="b2-outcome" checked={a.outcome === i} onChange={() => setA((x) => ({ ...x, outcome: i }))} />{B2_OUTCOMES[i]}</label>)}</div>
        <p className="text-xs font-medium">How does it take effect for Ostrevia?</p>
        <div className="flex flex-col gap-1">{order('implement', B2_IMPLEMENT.length).map((i) => <label key={i} className="flex items-start gap-2 text-xs"><input type="radio" name="b2-impl" checked={a.implement === i} onChange={() => setA((x) => ({ ...x, implement: i }))} />{B2_IMPLEMENT[i]}</label>)}</div>
        <label className="flex max-w-xs flex-col gap-1 text-xs">Data lock point of the next EU PSUR (see the EURD list tab)<input type="date" className={field} value={a.nextDlp} onChange={(e) => setA((x) => ({ ...x, nextDlp: e.target.value }))} /></label>
        <div className="flex gap-2">
          <button className={btnPrimary} onClick={() => { const g = gradeB2(a, p); setR2(g); if (g.passed) pass('B2') }}>Check my response</button>
          <button className={btn} onClick={() => { if (confirm('Clear your answers?')) { setA(() => emptyB2()); setR2(null) } }}>Clear</button>
        </div>
        {r2 && <Score r={r2} pass={B2.pass} />}
      </section>
    </>
  )
}

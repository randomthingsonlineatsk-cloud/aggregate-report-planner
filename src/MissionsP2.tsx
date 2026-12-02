import { useState } from 'react'
import type { Project } from './domain/project'
import { calFor, gradeP1, gradeP2, P1, P2, p2Draft, type Result } from './domain/missions'
import type { State } from './domain/store'
import { DraftEditor } from './ReportsView'
import { btn, btnPrimary, panel } from './ui'
import { cn } from './lib/utils'

type Who = { userId: string; classId: string | null }

function Score({ r, pass }: { r: Result; pass: number }) {
  return (
    <div>
      <p className={cn('text-sm font-semibold', r.passed ? 'text-lab-cdsco' : 'text-lab-amber')}>{r.percent}% ({r.score} of {r.max}). {r.passed ? 'Passed.' : `Pass mark ${pass}%.`}</p>
      <ul className="mt-1 flex flex-col gap-0.5 text-xs">{r.checks.map((c) => <li key={c.label} className={c.ok ? 'text-lab-cdsco' : 'text-muted-foreground'}>{c.ok ? '✓' : '○'} {c.label}</li>)}</ul>
    </div>
  )
}

export function MissionsP2({ p, state, setState, who, goReports }: { p: Project; state: State; setState: (f: (s: State) => State) => void; who: Who; goReports: () => void }) {
  const [r1, setR1] = useState<Result | null>(null)
  const [r2, setR2] = useState<Result | null>(null)
  const pass = (id: string) => setState((s) => ({ ...s, missionsPassed: [...new Set([...s.missionsPassed, id])] }))
  const cal = calFor(p, 'PADER', P1.dlp)
  const Head = ({ m }: { m: { id: string; title: string } }) => <div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{m.id}. {m.title}</h2>{state.missionsPassed.includes(m.id) && <span className="rounded bg-lab-cdsco-soft px-2 text-xs text-lab-cdsco">Passed</span>}</div>
  return (
    <>
      <section className={cn(panel, 'flex flex-col gap-3')}>
        <Head m={P1} />
        <ul className="list-disc pl-5 text-sm">{P1.brief.map((b) => <li key={b}>{b}</li>)}</ul>
        {!cal && <p className="text-sm text-lab-amber">This PADER is not in the calendar: reset the project to Ostrevia in Set-up.</p>}
        <div className="flex gap-2">
          <button className={btn} onClick={goReports}>Go to Reports</button>
          <button className={btnPrimary} disabled={!cal} onClick={() => { const g = gradeP1(cal ? state.drafts[cal.id] : undefined, p); setR1(g); if (g.passed) pass('P1') }}>Check my PADER</button>
        </div>
        {r1 && <Score r={r1} pass={P1.pass} />}
      </section>
      <section className={cn(panel, 'flex flex-col gap-3')}>
        <Head m={P2} />
        <ul className="list-disc pl-5 text-sm">{P2.brief.map((b) => <li key={b}>{b}</li>)}</ul>
        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={() => { if (!state.p2 || confirm('Load a fresh copy of the draft? Your fixes are lost.')) { setState((s) => ({ ...s, p2: p2Draft(p, who) })); setR2(null) } }}>{state.p2 ? 'Start again' : 'Load the draft'}</button>
          <button className={btnPrimary} disabled={!state.p2} onClick={() => { const g = gradeP2(state.p2 ?? undefined, p); setR2(g); if (g.passed) pass('P2') }}>Check my fixes</button>
        </div>
        {r2 && <Score r={r2} pass={P2.pass} />}
      </section>
      {state.p2 && <DraftEditor d={state.p2} p={p} hideFill set={(f) => setState((s) => ({ ...s, p2: s.p2 ? f(s.p2) : s.p2 }))} />}
    </>
  )
}

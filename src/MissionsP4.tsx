import { useState } from 'react'
import type { Project } from './domain/project'
import { D1, d1Draft, gradeD1, type Result } from './domain/missions'
import type { State } from './domain/store'
import { DraftEditor } from './ReportsView'
import { btn, btnPrimary, panel } from './ui'
import { cn } from './lib/utils'

export function MissionsP4({ p, state, setState, who }: { p: Project; state: State; setState: (f: (s: State) => State) => void; who: { userId: string; classId: string | null } }) {
  const [r, setR] = useState<Result | null>(null)
  return (
    <>
      <section className={cn(panel, 'flex flex-col gap-3')}>
        <div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{D1.id}. {D1.title}</h2>{state.missionsPassed.includes('D1') && <span className="rounded bg-lab-cdsco-soft px-2 text-xs text-lab-cdsco">Passed</span>}</div>
        <ul className="list-disc pl-5 text-sm">{D1.brief.map((b) => <li key={b}>{b}</li>)}</ul>
        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={() => { if (!state.d1 || confirm('Load a fresh copy of the draft? Your fixes are lost.')) { setState((s) => ({ ...s, d1: d1Draft(p, who) })); setR(null) } }}>{state.d1 ? 'Start again' : 'Load the draft'}</button>
          <button className={btnPrimary} disabled={!state.d1} onClick={() => { const g = gradeD1(state.d1, p); setR(g); if (g.passed) setState((s) => ({ ...s, missionsPassed: [...new Set([...s.missionsPassed, 'D1'])] })) }}>Check my fixes</button>
        </div>
        {r && <div>
          <p className={cn('text-sm font-semibold', r.passed ? 'text-lab-cdsco' : 'text-lab-amber')}>{r.score} of {r.max} mismatches fixed ({r.percent}%). {r.passed ? 'Passed.' : `Pass mark ${D1.pass}%.`}</p>
          <ul className="mt-1 flex flex-col gap-0.5 text-xs">{r.checks.map((c) => <li key={c.label} className={c.ok ? 'text-lab-cdsco' : 'text-muted-foreground'}>{c.ok ? '✓' : '○'} {c.label}</li>)}</ul>
        </div>}
      </section>
      {state.d1 && <DraftEditor d={state.d1} p={p} hideFill set={(f) => setState((s) => ({ ...s, d1: s.d1 ? f(s.d1) : s.d1 }))} />}
    </>
  )
}

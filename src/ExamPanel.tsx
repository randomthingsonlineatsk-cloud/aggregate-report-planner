import { useEffect, useState } from 'react'
import { deadlineOf, EXAMS, scoreExam, secondsLeft, startExam, type Exam } from './domain/exam'
import type { Project } from './domain/project'
import type { State } from './domain/store'
import { DraftEditor } from './ReportsView'
import { btn, btnPrimary, panel } from './ui'
import { cn } from './lib/utils'

const mmss = (s: number) => `${s < 0 ? '−' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, '0')}`

/** A report written against the clock. */
export function ExamPanel({ p, state, setState, who }: { p: Project; state: State; setState: (f: (s: State) => State) => void; who: { userId: string; classId: string | null } }) {
  const x = state.exam ?? null
  const setX = (f: (e: Exam | null) => Exam | null) => setState((s) => ({ ...s, exam: f(s.exam ?? null) }))
  const [, tick] = useState(0), [err, setErr] = useState('')
  useEffect(() => { if (!x || x.submittedUtc) return; const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, [x])
  const left = x ? secondsLeft(x) : 0
  const res = x?.submittedUtc ? scoreExam(x, p) : null
  return (
    <section className={cn(panel, 'flex flex-col gap-3')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="font-semibold">Timed exam: a report against the clock</h2>
          <p className="text-xs text-muted-foreground">Write the report before the time runs out, the way a real deadline works. The key figures start empty and "Fill from the data" is off: find each one in the Safety data tab. Score: key figures 60, sections written 30, no high number findings 10; a late submission is halved, because a late report is a compliance deviation. Practice only, for {p.product.brand}.</p></div>
        {!x && <div className="flex flex-wrap gap-2">{EXAMS.map((e) => <button key={e.id} className={btnPrimary} onClick={() => { try { setX(() => startExam(e.id, p, who)); setErr('') } catch (er) { setErr((er as Error).message) } }}>{e.label} ({e.minutes} min)</button>)}</div>}
        {x && <button className={btn} onClick={() => { if (confirm('End this exam and start again?')) setX(() => null) }}>New exam</button>}
      </div>
      {err && <p role="alert" className="text-xs text-lab-red">{err}</p>}
      {x && <>
        <div className={cn('sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm', x.submittedUtc ? 'border-border bg-card' : left < 0 ? 'border-lab-red bg-lab-red-soft' : left < 300 ? 'border-lab-amber bg-lab-amber-soft' : 'border-border bg-card')} role="timer" aria-live="off">
          <span>Deadline {deadlineOf(x).toLocaleTimeString()} · {x.submittedUtc ? `submitted at ${new Date(x.submittedUtc).toLocaleTimeString()}` : left >= 0 ? `${mmss(left)} left` : `${mmss(left)} late`}</span>
          {!x.submittedUtc && <button className={btnPrimary} onClick={() => setX((e) => (e ? { ...e, submittedUtc: new Date().toISOString() } : e))}>Submit</button>}
        </div>
        {res && <div className="flex flex-col gap-1 text-sm">
          <p className={res.late ? 'text-lab-red' : res.score >= 80 ? 'text-lab-cdsco' : 'text-lab-amber'}><b>{res.score}%</b>{res.late ? ` (accuracy ${res.accuracy}%, halved: ${res.minutesLate} minute(s) late)` : ' (on time)'}.</p>
          <ul className="text-xs">{res.facts.map((f) => <li key={f.label} className={f.ok ? 'text-lab-cdsco' : 'text-lab-red'}>{f.ok ? '✓' : '✗'} {f.label}: {f.given ?? '—'}{f.ok ? '' : ` (the data give ${f.want})`}</li>)}</ul>
          <p className="text-xs">Sections written: {res.sections.written} of {res.sections.required}{res.sections.missing.length ? ` (missing: ${res.sections.missing.join('; ')})` : ''}.</p>
          {res.numHigh.length > 0 && <ul className="list-disc pl-5 text-xs text-lab-red">{res.numHigh.map((m) => <li key={m}>{m}</li>)}</ul>}
        </div>}
        <fieldset disabled={!!x.submittedUtc} className="min-w-0"><DraftEditor d={x.draft} p={p} hideFill set={(f) => setX((e) => (e ? { ...e, draft: f(e.draft) } : e))} /></fieldset>
      </>}
    </section>
  )
}

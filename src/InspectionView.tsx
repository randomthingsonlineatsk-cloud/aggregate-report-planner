import { useMemo } from 'react'
import { today } from './domain/dates'
import type { Report } from './domain/calendar'
import { buildInspection, GRADE_TEXT, inspectionResult, type Grade } from './domain/inspection'
import type { Project } from './domain/project'
import type { Draft } from './domain/reports'
import { download } from './domain/store'
import { btn, btnPrimary, panel } from './ui'
import { cn } from './lib/utils'

const GRADE_CLS: Record<Grade, string> = { critical: 'bg-lab-red-soft text-lab-red', major: 'bg-lab-amber-soft text-lab-amber', minor: 'bg-secondary' }
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** A fictional inspector asks for evidence; the learner points to the record. */
export function InspectionView({ p, setP, reports, drafts }: { p: Project; setP: (f: (p: Project) => Project) => void; reports: Report[]; drafts: Draft[] }) {
  const now = today()
  const asks = useMemo(() => buildInspection(p, reports, drafts, now), [p, reports, drafts, now])
  const ins = p.inspection
  const set = (f: (i: NonNullable<Project['inspection']>) => NonNullable<Project['inspection']>) => setP((x) => ({ ...x, inspection: f(x.inspection ?? { picks: {}, closed: false, started: now }) }))
  const res = inspectionResult(asks, ins?.picks ?? {})
  const reportHtml = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Inspection report (training)</title><style>body{font-family:system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem}li{margin:.3rem 0}.n{color:#555;font-size:.85rem}</style></head><body>
<p class="n">Training only. A fictional inspection of a fictional company's periodic reporting for ${esc(p.product.brand)}. Made with the Aggregate Report Planner by Khan Gulrez Shagufa Fazal Ahmed.</p>
<h1>Inspection report: periodic safety reporting</h1><p>Opened ${esc(ins?.started ?? now)}, closed ${esc(now)}. Evidence requests answered correctly: ${res.right} of ${res.total}.</p>
<h2>Findings</h2>${res.findings.length ? `<ol>${res.findings.map((f) => `<li><b>${f.grade}</b>: ${esc(f.text)}</li>`).join('')}</ol>` : '<p>No findings.</p>'}
<h2>Evidence requests</h2><ol>${asks.map((a) => `<li><b>${esc(a.topic)}</b>: ${esc(a.question)}<br><span class="n">${esc(a.why)}</span></li>`).join('')}</ol>
<p class="n">Grades: critical, ${esc(GRADE_TEXT.critical)} Major, ${esc(GRADE_TEXT.major)} Minor, ${esc(GRADE_TEXT.minor)}</p></body></html>`
  return (
    <div className="flex flex-col gap-4">
      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h2 className="font-semibold">Inspection simulation</h2>
        <p className="text-xs text-muted-foreground">A fictional inspector reviews how {p.product.brand}'s periodic reports are run. For each evidence request, point to the record in this app. The questions come from your own work: the reports you signed off, their audit trails, the compliance dashboard, the production plan and the letters from regulators. At the closing meeting you see which records you found and the findings, graded as EU pharmacovigilance inspections grade them. Do more work in the other tabs and the inspection changes with it.</p>
        <div className="flex flex-wrap gap-2">
          {!ins ? <button className={btnPrimary} onClick={() => set((i) => i)}>Open the inspection</button> : <>
            {!ins.closed && <button className={btnPrimary} onClick={() => set((i) => ({ ...i, closed: true }))}>Closing meeting</button>}
            {ins.closed && <button className={btn} onClick={() => download(`inspection-report-${now}.html`, reportHtml(), 'text/html')}>Download the inspection report</button>}
            <button className={btn} onClick={() => setP((x) => ({ ...x, inspection: undefined }))}>Start again</button>
          </>}
        </div>
        <details className="text-xs"><summary className="cursor-pointer">How findings are graded</summary><ul className="mt-1">{(Object.keys(GRADE_TEXT) as Grade[]).map((g) => <li key={g}><b>{g}</b>: {GRADE_TEXT[g]}</li>)}</ul></details>
      </section>
      {ins && <>
        {ins.closed && <section className={cn(panel, 'flex flex-col gap-2')}>
          <h3 className="text-sm font-semibold">Closing meeting</h3>
          <p className="text-sm">You found the right record for {res.right} of {res.total} requests. Findings: {res.critical} critical, {res.major} major, {res.minor} minor.</p>
          {res.findings.length ? <ul className="flex flex-col gap-1 text-xs">{res.findings.map((f, i) => <li key={i} className={cn('rounded px-2 py-1', GRADE_CLS[f.grade])}><b>{f.grade}</b> {f.text}</li>)}</ul> : <p className="text-sm text-lab-cdsco">No findings: the records support every answer.</p>}
        </section>}
        <ol className="flex flex-col gap-3">{asks.map((a, n) => {
          const pick = ins.picks[a.id], ok = a.correct.includes(pick ?? '')
          return (
            <li key={a.id} className={cn(panel, 'flex flex-col gap-2 text-sm')}>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Request {n + 1} · {a.topic}</p>
              <p className="font-medium">{a.question}</p>
              <fieldset disabled={ins.closed} className="flex min-w-0 flex-col gap-1 text-xs"><legend className="sr-only">Evidence</legend>
                {a.options.map((o) => <label key={o.id} className={cn('flex items-start gap-2 rounded px-1 py-0.5', ins.closed && a.correct.includes(o.id) && 'bg-lab-cdsco-soft')}><input type="radio" className="mt-0.5" name={a.id} checked={pick === o.id} onChange={() => set((i) => ({ ...i, picks: { ...i.picks, [a.id]: o.id } }))} /><span>{o.label}</span></label>)}
              </fieldset>
              {ins.closed && <p className={cn('text-xs', ok ? 'text-lab-cdsco' : 'text-lab-red')}>{ok ? 'You found it.' : pick ? 'Not that record.' : 'No answer.'} {a.why}</p>}
            </li>)
        })}</ol>
      </>}
    </div>
  )
}

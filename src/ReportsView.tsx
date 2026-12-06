import { crossCheck, openCross, XR_RULES } from './domain/crossreport'
import { auditOf, needsReason, record } from './domain/audit'
import { useMemo, useState } from 'react'
import { TYPE_LABEL, type Report } from './domain/calendar'
import type { Project } from './domain/project'
import { buildDraft, checkDraft, draftKey, NIL_OK, documentHtml, FACTS, fillFacts, NUM_RULES, promptsLeft, rebuild, sectionHtml, sectionsFor, type Draft } from './domain/reports'
import { PBRER_RULES } from './domain/pbrer'
import { PbrerPanels } from './PbrerPanels'
import { ReviewPanel, SectionComments } from './ReviewPanel'
import { reviewOf } from './domain/review'
import { reportFile } from './domain/certificate'
import { DsurPanel } from './DsurPanel'
import { DSUR_RULES } from './domain/dsur'
import { dataEnd } from './domain/safety'
import { download } from './domain/store'
import { btn, btnPrimary, field, panel } from './ui'
import { cn } from './lib/utils'

type Who = { userId: string; classId: string | null }

export function ReportsView({ p, setP, expected, drafts, setDrafts, who, author = '' }: { author?: string; p: Project; setP?: (f: (p: Project) => Project) => void; expected: Report[]; drafts: Record<string, Draft>; setDrafts: (f: (d: Record<string, Draft>) => Record<string, Draft>) => void; who: Who }) {
  const list = expected.filter((r) => ['PADER', 'PADER-1x', 'IN-PSUR', 'PBRER', 'PSUR', 'DSUR', 'INDAR'].includes(r.type) || (r.type === 'ASR' && !expected.some((x) => x.type === 'DSUR' && x.dlp === r.dlp))).sort((a, b) => b.dlp.localeCompare(a.dlp))
  const [open, setOpen] = useState<string | null>(null)
  const d = open ? drafts[open] : null
  if (d) return <DraftEditor d={d} p={p} setP={setP} who={who} author={author} set={(f) => setDrafts((x) => ({ ...x, [d.calId]: f(x[d.calId]) }))} close={() => setOpen(null)} remove={() => { if (confirm('Delete this draft?')) { setDrafts((x) => { const y = { ...x }; delete y[d.calId]; return y }); setOpen(null) } }} />
  return (
    <div className="flex flex-col gap-4">
    <section className={panel}>
      <h2 className="mb-1 font-semibold">Reports: {p.product.brand}</h2>
      <p className="mb-3 text-xs text-muted-foreground">From the calendar. The database runs to {dataEnd()} and grows by itself: each time the app opens it adds the cases received up to the end of the last full month, so a report becomes writable once its data lock point has passed and that month has ended. One DSUR serves both the US IND annual report and the EU annual safety report.</p>
      <div className="overflow-x-auto" tabIndex={0}>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1 pr-2">Report</th><th className="pr-2">Interval</th><th className="pr-2">Due</th><th className="pr-2">Draft</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{list.map((r) => {
            const k = draftKey(p, r), dr = drafts[k]
            return (
              <tr key={k} className="border-t border-border">
                <td className="py-1 pr-2">{r.type === 'DSUR' && expected.some((x) => x.type === 'ASR' && x.dlp === r.dlp) ? 'DSUR (US IND annual report and EU annual safety report)' : TYPE_LABEL[r.type]}</td><td className="pr-2 whitespace-nowrap">{r.start} to {r.dlp}</td><td className="pr-2">{r.due}</td>
                <td className="pr-2 text-xs">{dr ? `${reviewOf(dr).stage}${reviewOf(dr).signoff ? ` by ${reviewOf(dr).signoff!.by}` : `, ${checkDraft(dr, p).filter((f) => f.severity === 'high').length} high findings`}` : '—'}</td>
                <td>{r.dlp > dataEnd() ? <span className="text-xs text-muted-foreground">Data not yet available</span> : dr ? <button className={btn} onClick={() => setOpen(k)}>Open</button> : <button className={btnPrimary} onClick={() => { setDrafts((x) => ({ ...x, [k]: record(undefined, buildDraft(r, p, who), author || 'author') })); setOpen(k) }}>Start</button>}</td>
              </tr>
            )
          })}</tbody>
        </table>
      </div>
    </section>
      <CrossPanel p={p} setP={setP} drafts={list.map((r) => drafts[draftKey(p, r)]).filter(Boolean)} />
    </div>
  )
}

export function DraftEditor({ d, p, set: setRaw, close, remove, hideFill, setP, who, author = '' }: { d: Draft; p: Project; set: (f: (d: Draft) => Draft) => void; close?: () => void; remove?: () => void; hideFill?: boolean; setP?: (f: (p: Project) => Project) => void; who?: Who; author?: string }) {
  const findings = useMemo(() => checkDraft(d, p), [d, p])
  const [editTables, setEditTables] = useState(false)
  const [preview, setPreview] = useState<Record<string, boolean>>({})
  const fieldKeys = ['product', 'holder', 'start', 'dlp', 'dictionary', ...FACTS[d.type].map((f) => f.key), ...(d.type === 'IN-PSUR' ? ['usApproval', 'euApproval', 'indiaApproval', 'insertVersion'] : []), ...(d.type === 'DSUR' ? ['dibd', 'indication', 'approvalStatus', 'rsiAtStart', 'rsiChanges', 'rsiEu', 'marketingExposure', 'marketingFindings'] : []), ...(d.type === 'PBRER' ? ['ibd', 'formulations', 'indication', 'refVersion', 'refChanges', 'brMethod', 'literatureScreened', 'literatureIncluded', 'usIcsrs', 'usLabelChanges', 'usLabelAtDlp', 'usApproval', 'euApproval', 'indiaApproval'] : [])]
  const tablesFor = d.type === 'DSUR' ? ['inventory', 'devExposure', 'sars', 'tabulation', 'deaths', 'dropouts', 'usStudyInfo', 'euSars'] : d.type === 'PADER' ? ['tabulation', 'alerts', 'index'] : d.type === 'PBRER' ? ['tabulation', 'exposure', 'studyExposure', 'studySaes', 'signals', 'risks', 'rmp', 'literature', 'benefits', 'effects', 'usIcsrs'] : ['tabulation', 'exposure', 'listing']
  const print = () => { const w = window.open('', '_blank'); if (!w) return; w.document.write(documentHtml(d, p)); w.document.close(); w.focus(); setTimeout(() => w.print(), 300) }
  const editor = reviewOf(d).author || author || 'author'
  const set = (f: (d: Draft) => Draft) => setRaw((x) => record(x, f(x), editor))
  const needWhy = needsReason(d) && !auditOf(d).reason.trim()
  const locked = d.status === 'final' || needWhy
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-4">
        <section className={cn(panel, 'flex flex-col gap-3')}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h2 className="font-semibold">{d.title}</h2><p className="text-xs text-muted-foreground">{d.status === 'final' ? 'Final: unlock to edit.' : 'Draft.'} Live fields: {fieldKeys.map((k) => `{{${k}}}`).join(' ')}; tables: {tablesFor.map((k) => `{{table:${k}}}`).join(' ')} (on a line of their own).</p></div>
            <div className="flex flex-wrap gap-2">
              {close && <button className={btn} onClick={close}>Back to the list</button>}
              <button className={btn} onClick={() => download(`${d.title.replace(/[^A-Za-z0-9]+/g, '-')}.doc`, documentHtml(d, p), 'application/msword')}>Word</button>
              <button className={btn} onClick={print}>Print or PDF</button>
              <button className={btn} title="For the eCTD Dossier Builder (Sequences, Import aggregate report) and the pharmolecule journey" onClick={() => download(`${d.title.replace(/[^A-Za-z0-9]+/g, '-')}.report.json`, JSON.stringify(reportFile(d, p), null, 2))}>Report file</button>
              {d.status === 'final' && <span className="self-center text-xs text-lab-cdsco">Signed off: reopen it in Review and sign-off to edit.</span>}{needWhy && <span className="self-center text-xs text-lab-amber">In review: give a reason for change in Review and sign-off to edit.</span>}
              {remove && <button className={btn} onClick={remove}>Delete</button>}
            </div>
          </div>
          {!locked && promptsLeft(d).length > 0 && <p className="rounded-md bg-lab-amber-soft px-3 py-2 text-xs">{promptsLeft(d).length} section{promptsLeft(d).length === 1 ? '' : 's'} still hold{promptsLeft(d).length === 1 ? 's' : ''} a prompt in [square brackets] ({promptsLeft(d).map((x) => x.title.split('. ')[0]).join(', ')}). Replace each with your own text; the report cannot be signed off until you do.</p>}
          <fieldset disabled={locked} className="min-w-0 flex flex-col gap-3">
            <div>
              <div className="mb-1 flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold">Key figures</h3>{!hideFill && <button className={btn} onClick={() => set((x) => fillFacts(x, p))}>Fill from the data</button>}</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {FACTS[d.type].map((f) => <label key={f.key} className="flex flex-col gap-1 text-xs">{f.label} <span className="font-mono text-[10px] text-muted-foreground">{`{{${f.key}}}`}</span><input type="number" className={field} value={d.facts[f.key] ?? ''} onChange={(e) => set((x) => ({ ...x, facts: { ...x.facts, [f.key]: e.target.value === '' ? null : Number(e.target.value) } }))} /></label>)}
              </div>
            </div>
            <label className="flex max-w-xs flex-col gap-1 text-xs">Dictionary stated in the report<input className={field} value={d.dictionary} onChange={(e) => set((x) => ({ ...x, dictionary: e.target.value }))} /></label>
          </fieldset>
        </section>
        <ReviewPanel d={d} p={p} set={set} author={author} />
        {d.ds && <DsurPanel d={d} p={p} set={set} locked={locked} />}
        {d.pb && <PbrerPanels d={d} p={p} set={set} setP={setP} who={who ?? { userId: d.userId, classId: d.classId }} locked={locked} />}
        {sectionsFor(d).map((s) => {
          const fs = findings.filter((f) => f.section === s.id)
          return (
            <section key={s.id} className={cn(panel, 'flex flex-col gap-2', fs.some((f) => f.severity === 'high') && 'border-lab-red')}>
              <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{s.title}{/\[[A-Z][^\]]{10,}\]/.test(d.sections[s.id] ?? '') && <span className="ml-2 rounded bg-lab-amber-soft px-1.5 py-0.5 text-[10px] font-normal text-lab-amber">prompt to replace</span>}{NIL_OK[d.type].includes(s.id) && <span className="ml-2 text-[10px] font-normal text-muted-foreground">"None." is an answer here</span>}</h3><button className="text-xs underline" onClick={() => setPreview((x) => ({ ...x, [s.id]: !x[s.id] }))}>{preview[s.id] ? 'Edit' : 'Preview'}</button></div>
              {preview[s.id] || locked
                ? <div className="report text-sm" dangerouslySetInnerHTML={{ __html: sectionHtml(d, p, d.sections[s.id] ?? '') }} />
                : <textarea className={cn(field, 'min-h-28 font-mono text-xs')} value={d.sections[s.id] ?? ''} onChange={(e) => set((x) => ({ ...x, sections: { ...x.sections, [s.id]: e.target.value } }))} />}
              {fs.map((f, i) => <p key={i} className="rounded bg-lab-red-soft px-2 py-1 text-xs"><b>{f.rule}</b> {f.message}</p>)}
              <SectionComments d={d} sectionId={s.id} set={set} by={reviewOf(d).reviewer || 'Reviewer'} />
            </section>
          )
        })}
        <section className={cn(panel, 'flex flex-col gap-2')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Table snapshots</h3>
            <div className="flex gap-2"><button className={btn} disabled={locked} onClick={() => set((x) => rebuild(x, p))}>Rebuild from the data</button><button className={btn} disabled={locked} onClick={() => setEditTables((v) => !v)}>{editTables ? 'Done editing' : 'Edit the snapshots'}</button></div>
          </div>
          <p className="text-xs text-muted-foreground">Tables are frozen when the report is built, with their query, so the report keeps the numbers it was written from. The checks re-run each query.</p>
          {editTables && !locked && <SnapshotEditor d={d} set={set} />}
        </section>
      </div>
      <aside className="flex min-w-0 flex-col gap-4">
        <section className={cn(panel, 'lg:sticky lg:top-4')}>
          <h3 className="mb-2 text-sm font-semibold">Checks ({findings.length})</h3>
          {findings.length ? <ul className="flex flex-col gap-1 text-xs">{findings.map((f, i) => <li key={i} className={cn('rounded px-2 py-1', f.severity === 'high' ? 'bg-lab-red-soft' : 'bg-lab-amber-soft')}><b>{f.rule}</b>{f.section ? ` (${sectionsFor(d).find((s) => s.id === f.section)?.title.split('. ')[0]})` : f.source ? ` (${f.source})` : ''} {f.message}</li>)}</ul> : <p className="text-sm text-muted-foreground">No problems found.</p>}
          <details className="mt-3 text-xs text-muted-foreground"><summary className="cursor-pointer">The rules</summary><ul className="mt-1 flex flex-col gap-1">{[...NUM_RULES, ...(d.pb ? PBRER_RULES : []), ...(d.ds ? DSUR_RULES : [])].map((x) => <li key={x.id}><b>{x.id}</b> ({x.severity}) {x.text}. <i>{x.source}</i></li>)}</ul></details>
        </section>
      </aside>
    </div>
  )
}

function SnapshotEditor({ d, set }: { d: Draft; set: (f: (d: Draft) => Draft) => void }) {
  const cell = (i: number, k: 'intS' | 'intN' | 'cumS' | 'cumN', v: number) => set((x) => ({ ...x, tab: { ...x.tab, rows: x.tab.rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)) } }))
  const tot = (k: 'intS' | 'intN' | 'cumS' | 'cumN', v: number) => set((x) => ({ ...x, tab: { ...x.tab, total: { ...x.tab.total, [k]: v } } }))
  const n = (v: number, f: (n: number) => void) => <input type="number" className={cn(field, 'w-16 px-1 py-0.5 text-xs')} value={v} onChange={(e) => f(Number(e.target.value))} />
  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto" tabIndex={0}>
        <table className="text-xs"><thead className="text-left text-muted-foreground"><tr><th className="pr-2">PT</th><th className="pr-2">Int. serious</th><th className="pr-2">Int. non-serious</th><th className="pr-2">Cum. serious</th><th>Cum. non-serious</th></tr></thead>
          <tbody>{d.tab.rows.map((r, i) => <tr key={r.pt}><td className="pr-2">{r.pt}</td><td className="pr-2">{n(r.intS, (v) => cell(i, 'intS', v))}</td><td className="pr-2">{n(r.intN, (v) => cell(i, 'intN', v))}</td><td className="pr-2">{n(r.cumS, (v) => cell(i, 'cumS', v))}</td><td>{n(r.cumN, (v) => cell(i, 'cumN', v))}</td></tr>)}
            <tr className="font-semibold"><td className="pr-2">Total</td><td className="pr-2">{n(d.tab.total.intS, (v) => tot('intS', v))}</td><td className="pr-2">{n(d.tab.total.intN, (v) => tot('intN', v))}</td><td className="pr-2">{n(d.tab.total.cumS, (v) => tot('cumS', v))}</td><td>{n(d.tab.total.cumN, (v) => tot('cumN', v))}</td></tr></tbody></table>
      </div>
      {d.type !== 'DSUR' && <div className="flex flex-wrap items-end gap-3 text-xs">
        <label className="flex flex-col gap-1">Exposure: DDD (mg){n(d.exposure.ddd, (v) => set((x) => ({ ...x, exposure: { ...x.exposure, ddd: v } })))}</label>
        <label className="flex flex-col gap-1">Patient-years stated{n(d.exposure.patientYears, (v) => set((x) => ({ ...x, exposure: { ...x.exposure, patientYears: v } })))}</label>
        <button className={btn} onClick={() => set((x) => { const e = x.exposure; const pd = e.lines.reduce((s, l) => s + (l.units * l.strengthMg) / e.ddd, 0); return { ...x, exposure: { ...e, patientDays: Math.round(pd), patientYears: Math.round(pd / 365.25) } } })}>Recalculate patient-years</button>
      </div>}
      {d.type === 'PADER' && <label className="flex flex-col gap-1 text-xs">Index case IDs (one per line)<textarea className={cn(field, 'min-h-24 font-mono text-xs')} value={d.index.join('\n')} onChange={(e) => set((x) => ({ ...x, index: e.target.value.split(/\s+/).filter(Boolean) }))} /></label>}
    </div>
  )
}

/** Cross-report consistency between PBRERs and DSURs that overlap (rules XR-01 to XR-04). */
function CrossPanel({ p, setP, drafts }: { p: Project; setP?: (f: (p: Project) => Project) => void; drafts: Draft[] }) {
  const fs = crossCheck(drafts, p), open = openCross(fs, p.xr)
  if (!drafts.some((d) => d.type === 'PBRER') || !drafts.some((d) => d.type === 'DSUR')) return null
  return (
    <section className={cn(panel, 'flex flex-col gap-2')}>
      <h2 className="font-semibold">Cross-report check: PBRER and DSUR</h2>
      <p className="text-xs text-muted-foreground">A company QC step, not a regulatory requirement. When a PBRER and a DSUR share a data lock point (ICH E2F 2.2 lets the DSUR follow the IBD so the two are synchronised), the same trial exposure, the same serious adverse events from trials and the same important risks should appear in both, or the difference should be explained. Each report must still stand alone (E2F 1.4).</p>
      <details className="text-xs"><summary className="cursor-pointer">The rules</summary><ul className="mt-1">{XR_RULES.map((r) => <li key={r.id}><b>{r.id}</b> ({r.severity}) {r.text}</li>)}</ul></details>
      {!fs.length ? <p className="text-sm text-lab-cdsco">The drafted PBRERs and DSURs agree, or do not overlap.</p> : <>
        <p className="text-xs">{open.length} of {fs.length} difference(s) not yet explained.</p>
        <ul className="flex flex-col gap-2 text-xs">{fs.map((f) => (
          <li key={f.key} className={cn('flex flex-col gap-1 rounded border p-2', (p.xr?.[f.key] ?? '').trim() ? 'border-border opacity-80' : f.severity === 'low' ? 'border-border' : 'border-lab-amber')}>
            <span><b>{f.rule}</b> {f.message} <span className="text-muted-foreground">({f.pbrer} · {f.dsur})</span></span>
            <input className={field} disabled={!setP} placeholder="Explanation, or what was changed to align them" value={p.xr?.[f.key] ?? ''} onChange={(e) => setP?.((x) => ({ ...x, xr: { ...x.xr, [f.key]: e.target.value } }))} />
          </li>))}</ul>
      </>}
    </section>
  )
}

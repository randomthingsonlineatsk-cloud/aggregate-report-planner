import { useEffect, useMemo, useRef, useState } from 'react'
import { applyOverrides, check, CHAIN, generate, inWindow, RULES, TYPE_LABEL, type Finding, type Report, type ReportType } from './domain/calendar'
import { addDays, addMonths, long, monthLabel, today } from './domain/dates'
import { EURD, EURD_PUBLISHED, eurdById, freqLabel } from './domain/eurd'
import { ics } from './domain/ics'
import { LESSONS, QUESTIONS } from './domain/learn'
import { gradeM1, M1, type Row } from './domain/missions'
import { type GapOption, type Override, type Project, type RefDoc, type RefKind, type Region } from './domain/project'
import { download, emptyState, exportFile, load, parseFile, PRODUCTS, projectOf, resetProject, save, switchProduct, who, type State } from './domain/store'
import { cn } from './lib/utils'
import { btn, btnPrimary, field, L, panel } from './ui'
import { DataView } from './DataView'
import { ReportsView } from './ReportsView'
import { MissionsP2 } from './MissionsP2'
import { MissionsP3 } from './MissionsP3'
import { MissionsP4 } from './MissionsP4'
import { Progress } from './Progress'
import { Classroom } from './Classroom'
import { ProductionView } from './ProductionView'
import { ComplianceView } from './ComplianceView'
import { BridgePanel } from './BridgePanel'
import { InspectionView } from './InspectionView'
import { RandomDrill } from './RandomDrill'
import { WhatIfPanel } from './WhatIfPanel'
import { ExamPanel } from './ExamPanel'
import { draftKey } from './domain/reports'
import { PracticeCases } from './PracticeCases'
import { TrialDataView } from './TrialDataView'

type Tab = 'setup' | 'eurd' | 'calendar' | 'data' | 'reports' | 'learn' | 'timeline' | 'compliance' | 'inspection' | 'missions' | 'classroom'
const TABS: [Tab, string][] = [['setup', 'Set-up'], ['eurd', 'EURD list'], ['calendar', 'Calendar'], ['timeline', 'Production'], ['compliance', 'Compliance'], ['inspection', 'Inspection'], ['data', 'Safety data'], ['reports', 'Reports'], ['learn', 'Learn'], ['missions', 'Missions'], ['classroom', 'Classroom']]
const REGION_NAME: Record<Region, string> = { US: 'United States', EU: 'European Union', IN: 'India', JP: 'Japan', CA: 'Canada', BR: 'Brazil' }
const REGION_COLOR: Record<Region, string> = { US: 'fill-lab-fda', EU: 'fill-lab-ema', IN: 'fill-lab-cdsco', JP: 'fill-lab-red', CA: 'fill-lab-amber', BR: 'fill-lab-text-muted' }
const REGION_TEXT: Record<Region, string> = { US: 'text-lab-fda', EU: 'text-lab-ema', IN: 'text-lab-cdsco', JP: 'text-lab-red', CA: 'text-lab-amber', BR: 'text-lab-text-muted' }

export default function App() {
  const me = useMemo(who, [])
  const [state, setState] = useState<State>(() => emptyState(me))
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<Tab>('calendar')
  const [msg, setMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => { load(me).then((s) => { setState(s); setReady(true) }) }, [me])
  useEffect(() => { if (ready) save(state) }, [state, ready])

  const p = state.project
  const setP = (f: (p: Project) => Project) => setState((s) => ({ ...s, project: f(s.project) }))
  const expected = useMemo(() => generate(p), [p])
  const actual = useMemo(() => applyOverrides(p, expected), [p, expected])
  const findings = useMemo(() => check(p, expected, actual), [p, expected, actual])

  async function importFile(f: File) {
    try { const s = parseFile(await f.text(), me); setState(s); setMsg(`Imported ${s.project.product.brand}.`) } catch (e) { setMsg((e as Error).message) }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-4 px-4 py-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Aggregate Report Planner</h1>
          <p className="text-sm text-muted-foreground">Plan every periodic safety report a product owes in the US, the EU and India (and, optionally, Japan, Canada and Brazil). Fictional products and dates.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select className={field} aria-label="Product" value={p.product.code} onChange={(e) => setState((s) => switchProduct(s, e.target.value, me))}>{PRODUCTS.map((x) => <option key={x.code} value={x.code}>{x.label}</option>)}</select>
          <button className={btn} onClick={() => download(`aggregate-planner-${p.product.brand.toLowerCase()}-${today()}.json`, JSON.stringify(exportFile(state), null, 2))}>Export project</button>
          <button className={btn} onClick={() => fileRef.current?.click()}>Import project</button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = '' }} />
        </div>
      </header>
      {msg && <div className="rounded-md border border-border bg-secondary px-3 py-2 text-sm" role="status">{msg} <button className="ml-2 underline" onClick={() => setMsg('')}>Dismiss</button></div>}
      <nav className="flex flex-wrap gap-1 border-b border-border" aria-label="Sections">
        {TABS.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined} className={cn('-mb-px border-b-2 px-3 py-2 text-sm', tab === id ? 'border-primary font-medium' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            {label}{id === 'calendar' && findings.filter((f) => f.severity === 'high').length ? ` (${findings.filter((f) => f.severity === 'high').length})` : ''}
          </button>
        ))}
      </nav>
      <main className="min-w-0 flex-1">
        {tab === 'setup' && <Setup p={p} setP={setP} reset={() => setP(() => resetProject(p.product.code, me))} />}
        {tab === 'eurd' && <EurdList p={p} setP={setP} />}
        {tab === 'calendar' && <div className="flex flex-col gap-4"><Calendar p={p} setP={setP} actual={actual} expected={expected} findings={findings} /><WhatIfPanel p={p} setP={setP} /><BridgePanel reports={actual.filter((r) => inWindow(r, p.window))} /></div>}
        {tab === 'data' && <div className="flex flex-col gap-4">{p.product.code === 'GLV-12' ? <TrialDataView p={p} /> : <DataView p={p} />}<PracticeCases practice={state.practice ?? null} setPractice={(x) => setState((s) => ({ ...s, practice: x }))} who={me} /></div>}
        {tab === 'reports' && <ReportsView author={state.learner?.name ?? ''} p={p} setP={setP} expected={expected} drafts={state.drafts} setDrafts={(f) => setState((s) => ({ ...s, drafts: f(s.drafts) }))} who={me} />}
        {tab === 'learn' && <Learn quiz={state.quiz} setAnswer={(q, a) => setState((s) => ({ ...s, quiz: { ...s.quiz, [q]: a } }))} />}
        {tab === 'missions' && <div className="flex flex-col gap-4">
          <Progress state={state} setState={setState} who={me} />
          <Missions rows={state.m1} setRows={(f) => setState((s) => ({ ...s, m1: f(s.m1) }))} passed={state.missionsPassed} pass={(id) => setState((s) => ({ ...s, missionsPassed: [...new Set([...s.missionsPassed, id])] }))} />
          <MissionsP2 p={projectOf(state, 'HRP-4417', me)} state={state} setState={setState} who={me} goReports={() => setTab('reports')} />
          <MissionsP3 p={projectOf(state, 'HRP-4417', me)} state={state} setState={setState} goReports={() => setTab('reports')} />
          <MissionsP4 p={projectOf(state, 'GLV-12', me)} state={state} setState={setState} who={me} />
          <RandomDrill state={state} setState={setState} />
          <ExamPanel p={projectOf(state, 'HRP-4417', me)} state={state} setState={setState} who={me} />
        </div>}
        {tab === 'timeline' && <ProductionView p={p} setP={setP} reports={actual} />}
        {tab === 'compliance' && <ComplianceView p={p} setP={setP} reports={actual} />}
        {tab === 'inspection' && <InspectionView p={p} setP={setP} reports={actual} drafts={[...new Set(actual.map((r) => draftKey(p, r)))].map((k) => state.drafts[k]).filter(Boolean)} />}
        {tab === 'classroom' && <Classroom state={state} who={me} />}
      </main>
      <footer className="border-t border-border pt-3 text-xs text-muted-foreground">
        Training only. Every product, company, list entry and date is fictional; regulation and guideline names are real. Not a validated system and not regulatory advice. Saved in this browser only (user {me.userId}{me.classId ? `, class ${me.classId}` : ''}). Apache-2.0.
        <div className="mt-1">Built by Khan Gulrez Shagufa Fazal Ahmed</div>
      </footer>
    </div>
  )
}

// ---- set-up -----------------------------------------------------------------------------------


function Setup({ p, setP, reset }: { p: Project; setP: (f: (p: Project) => Project) => void; reset: () => void }) {
  const set = <K extends keyof Project>(k: K, v: Partial<Project[K]>) => setP((x) => ({ ...x, [k]: { ...(x[k] as object), ...v } }))
  const date = (k: keyof Project['dates'], label: string, hint?: string) => <L label={label} hint={hint}><input type="date" className={field} value={p.dates[k]} onChange={(e) => set('dates', { [k]: e.target.value })} /></L>
  const w = p.us.waiver
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className={panel}>
        <div className="mb-3 flex items-center justify-between gap-2"><h2 className="font-semibold">Product</h2><button className={btn} onClick={() => { if (confirm(`Reset ${p.product.brand} to the worked example? Your edits are lost.`)) reset() }}>Reset to the example</button></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(['brand', 'inn', 'code', 'holder', 'formulations', 'indication'] as const).map((k) => <L key={k} label={{ brand: 'Brand', inn: 'INN', code: 'Code', holder: 'Holder', formulations: 'Formulations', indication: 'Indication' }[k]}><input className={field} value={p.product[k]} onChange={(e) => set('product', { [k]: e.target.value })} /></L>)}
          <L label="Product type"><select className={field} value={p.product.type} onChange={(e) => set('product', { type: e.target.value as Project['product']['type'] })}>{['small molecule', 'biological', 'generic', 'fixed combination'].map((t) => <option key={t}>{t}</option>)}</select></L>
          <L label="US application"><select className={field} value={p.us.application} onChange={(e) => set('us', { application: e.target.value as 'NDA' | 'BLA' })}><option value="NDA">NDA (PADER, 21 CFR 314.80)</option><option value="BLA">BLA (PAER, 21 CFR 600.80)</option></select></L>
        </div>
      </section>
      <section className={panel}>
        <h2 className="mb-3 font-semibold">Birth dates</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {date('ibd', 'International birth date (IBD)', 'First approval anywhere.')}
          {date('usApproval', 'US approval')}
          {date('euApproval', 'EU approval')}
          {date('indiaApproval', 'India approval')}
          {date('dibd', 'Development international birth date (DIBD)', 'First authorisation of a trial anywhere.')}
          {date('indDate', 'IND in effect')}
          {date('trialsEnd', 'Trials expected to end')}
        </div>
        {p.dates.dibd && p.dates.ibd && p.dates.dibd > p.dates.ibd && <p className="mt-2 rounded bg-lab-amber-soft px-2 py-1 text-xs">The DIBD is after the IBD: a product is tested in trials before it is approved, so the first trial authorisation should come first.</p>}
        {p.dates.ibd && [p.dates.usApproval, p.dates.euApproval, p.dates.indiaApproval].some((d) => d && d < p.dates.ibd) && <p className="mt-2 rounded bg-lab-amber-soft px-2 py-1 text-xs">An approval is earlier than the IBD; the IBD is the first approval anywhere.</p>}
      </section>
      <MoreRegions p={p} setP={setP} />
      <section className={panel}>
        <h2 className="mb-3 font-semibold">Regions and routes</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <L label="Planning window from"><input type="date" className={field} value={p.window.from} onChange={(e) => set('window', { from: e.target.value })} /></L>
          <L label="to"><input type="date" className={field} value={p.window.to} onChange={(e) => set('window', { to: e.target.value })} /></L>
          <L label="EURD list entry" hint="See the EURD list tab."><select className={field} value={p.eurdId} onChange={(e) => setP((x) => ({ ...x, eurdId: e.target.value, eurdCustom: undefined }))}>{EURD.map((e) => <option key={e.id} value={e.id}>{e.substance} ({e.procedure})</option>)}</select>{p.eurdCustom && <span className="text-xs text-lab-amber">An edited entry from a what-if is in use ({p.eurdCustom.substance}, every {p.eurdCustom.frequencyMonths} months); choosing here replaces it.</span>}</L>
          <L label="India PSUR extended to (optional)" hint="The licensing authority may extend the total duration."><input type="date" className={field} value={p.india.psurExtendedTo ?? ''} onChange={(e) => set('india', { psurExtendedTo: e.target.value || null })} /></L>
        </div>
        <h3 className="mt-4 mb-2 text-sm font-semibold">US: PBRER in place of the PADER</h3>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!w} onChange={(e) => set('us', { waiver: e.target.checked ? { granted: today(), firstDlp: addDays(addMonths(p.dates.usApproval || today(), 48), -1), months: 12, gap: 'overlap' } : null })} /> A waiver is granted (FDA guidance, November 2016)</label>
        {w && <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <L label="Waiver granted"><input type="date" className={field} value={w.granted} onChange={(e) => set('us', { waiver: { ...w, granted: e.target.value } })} /></L>
          <L label="First PBRER DLP"><input type="date" className={field} value={w.firstDlp} onChange={(e) => set('us', { waiver: { ...w, firstDlp: e.target.value } })} /></L>
          <L label="Frequency"><select className={field} value={w.months} onChange={(e) => set('us', { waiver: { ...w, months: Number(e.target.value) } })}>{[6, 12, 36].map((m) => <option key={m} value={m}>{freqLabel(m)}</option>)}</select></L>
          <L label="If the move opens a gap" hint="No gap is allowed when the DLP moves."><select className={field} value={w.gap} onChange={(e) => set('us', { waiver: { ...w, gap: e.target.value as GapOption } })}>
            <option value="overlap">Overlap: keep PADERs until the PBRER starts</option><option value="one-time PADER">One-time PADER for the gap</option><option value="extend">Extend the first PBRER back (up to 3 months)</option>
          </select></L>
          <div className="sm:col-span-2"><button className={btn} onClick={() => set('us', { waiver: { ...w, firstDlp: '2027-06-30', months: 12 } })}>Practise a DLP move (30 June)</button> <span className="text-xs text-muted-foreground">Moves the US PBRER to a 30 June DLP; try each gap option and watch the calendar and the checks.</span></div>
        </div>}
      </section>
      <section className={panel}>
        <h2 className="mb-3 font-semibold">Development reports</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <L label="DSUR data lock point follows"><select className={field} value={p.dsur.basis} onChange={(e) => set('dsur', { basis: e.target.value as 'DIBD' | 'IBD' })}><option value="DIBD">The DIBD</option><option value="IBD">The IBD (authorised product, E2F)</option></select></L>
          <L label="India trial status reports every"><select className={field} value={p.india.tsrMonths} onChange={(e) => set('india', { tsrMonths: Number(e.target.value) })}>{[0, 3, 6, 12].map((m) => <option key={m} value={m}>{m ? `${m} months` : 'No trials in India'}</option>)}</select></L>
          <L label="India trial permission date"><input type="date" className={field} value={p.india.tsrStart ?? ''} onChange={(e) => set('india', { tsrStart: e.target.value || null })} /></L>
          <L label="Trial status report due (days after the period)" hint="Set by the permission; the Rules give none."><input type="number" min={1} className={field} value={p.india.tsrDueDays} onChange={(e) => set('india', { tsrDueDays: Number(e.target.value) || 30 })} /></L>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={p.dsur.replacesIndAnnualReport} onChange={(e) => set('dsur', { replacesIndAnnualReport: e.target.checked })} /> The DSUR replaces the US IND annual report (21 CFR 312.33)</label>
        <label className="mt-1 flex items-center gap-2 text-sm"><input type="checkbox" checked={p.dsur.euTrials} onChange={(e) => set('dsur', { euTrials: e.target.checked })} /> Trials in the EU (annual safety report through CTIS)</label>
      </section>
      <RefDocs p={p} setP={setP} />
    </div>
  )
}

function RefDocs({ p, setP }: { p: Project; setP: (f: (p: Project) => Project) => void }) {
  const upd = (id: string, f: (r: RefDoc) => RefDoc) => setP((x) => ({ ...x, refs: x.refs.map((r) => (r.id === id ? f(r) : r)) }))
  const kinds: RefKind[] = ['CCDS', 'RSI', 'SmPC', 'US label', 'India insert']
  const [kind, setKind] = useState<RefKind>('CCDS')
  return (
    <section className={cn(panel, 'lg:col-span-2')}>
      <h2 className="mb-1 font-semibold">Reference documents</h2>
      <p className="mb-3 text-xs text-muted-foreground">The PBRER uses the CCDS in force at the start of its interval; the DSUR uses the RSI in effect at the start of its period in each region. A CCDS takes effect everywhere at once; an RSI edition takes effect region by region.</p>
      <div className="overflow-x-auto" tabIndex={0}>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1 pr-2">Kind</th><th className="pr-2">Version</th><th className="pr-2">All regions</th><th className="pr-2">US</th><th className="pr-2">EU</th><th className="pr-2">India</th><th className="pr-2">Note</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {[...p.refs].sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind)).map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="py-1 pr-2">{r.kind}</td>
                <td className="pr-2"><input aria-label={`${r.kind} version`} className={cn(field, 'w-28')} value={r.version} onChange={(e) => upd(r.id, (x) => ({ ...x, version: e.target.value }))} /></td>
                {(['ALL', 'US', 'EU', 'IN'] as const).map((k) => <td key={k} className="pr-2"><input aria-label={`${r.kind} ${r.version}: in effect from (${k === 'ALL' ? 'all regions' : k === 'IN' ? 'India' : k})`} type="date" className={field} value={r.effective[k] ?? ''} onChange={(e) => upd(r.id, (x) => ({ ...x, effective: { ...x.effective, [k]: e.target.value || undefined } }))} /></td>)}
                <td className="pr-2 text-xs text-muted-foreground">{r.note}</td>
                <td><button className="text-xs underline" onClick={() => setP((x) => ({ ...x, refs: x.refs.filter((y) => y.id !== r.id) }))}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select aria-label="Kind of reference document to add" className={field} value={kind} onChange={(e) => setKind(e.target.value as RefKind)}>{kinds.map((k) => <option key={k}>{k}</option>)}</select>
        <button className={btn} onClick={() => setP((x) => ({ ...x, refs: [...x.refs, { id: `ref-${Date.now().toString(36)}`, kind, version: 'new', effective: kind === 'CCDS' ? { ALL: today() } : {}, note: 'Added by you.' }] }))}>Add a version</button>
      </div>
    </section>
  )
}

// ---- EURD list --------------------------------------------------------------------------------

function EurdList({ p, setP }: { p: Project; setP: (f: (p: Project) => Project) => void }) {
  return (
    <section className={panel}>
      <h2 className="font-semibold">EURD list (fictional), as published {long(EURD_PUBLISHED)}</h2>
      <p className="mb-3 text-xs text-muted-foreground">In the columns of the real list. The real list is legally binding, updated monthly, and an amendment applies 6 months after publication. Pick an entry to use it for the product.</p>
      <div className="overflow-x-auto" tabIndex={0}>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1 pr-2">Active substance</th><th className="pr-2">Products</th><th className="pr-2">Procedure number</th><th className="pr-2">EU reference date</th><th className="pr-2">Frequency of PSUR submission</th><th className="pr-2">Amendment</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {EURD.map((e) => (
              <tr key={e.id} className={cn('border-t border-border align-top', p.eurdId === e.id && 'bg-secondary')}>
                <td className="py-1 pr-2 font-medium">{e.substance}</td><td className="pr-2">{e.products}</td><td className="pr-2 font-mono text-xs">{e.procedure}</td>
                <td className="pr-2">{e.referenceDate}</td><td className="pr-2">{freqLabel(e.frequencyMonths)}</td>
                <td className="pr-2 text-xs">{e.amendment ? <>Published {e.amendment.published}: {freqLabel(e.amendment.frequencyMonths)}, applies from {addMonths(e.amendment.published, 6)}. {e.amendment.note}</> : '—'}{e.note && <div className="text-muted-foreground">{e.note}</div>}</td>
                <td>{p.eurdId === e.id ? <span className="text-xs">In use</span> : <button className="text-xs underline" onClick={() => setP((x) => ({ ...x, eurdId: e.id }))}>Use</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// ---- calendar ---------------------------------------------------------------------------------

function Calendar({ p, setP, actual, expected, findings }: { p: Project; setP: (f: (p: Project) => Project) => void; actual: Report[]; expected: Report[]; findings: Finding[] }) {
  const [view, setView] = useState<'timeline' | 'months'>('timeline')
  const [sel, setSel] = useState<string | null>(null)
  const [regions, setRegions] = useState<Region[]>(['US', 'EU', 'IN', 'JP', 'CA', 'BR'])
  const shown = actual.filter((r) => inWindow(r, p.window) && regions.includes(r.region))
  const r = actual.find((x) => x.id === sel) ?? null
  const ov = (id: string, o: Override | null) => setP((x) => { const all = { ...x.overrides }; if (o) all[id] = { ...(all[id] ?? {}), ...o }; else delete all[id]; return { ...x, overrides: all } })
  const e = eurdById(p.eurdId)
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className={cn(panel, 'flex flex-col gap-3')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">{p.product.brand} ({p.product.inn}): {long(p.window.from)} to {long(p.window.to)}</h2>
            <p className="text-xs text-muted-foreground">{shown.filter((x) => !x.removed).length} reports. IBD {p.dates.ibd}{e ? ` · EURD ${e.procedure}` : ''}{p.us.waiver ? ` · US waiver from ${p.us.waiver.granted}` : ''}</p>
            {e?.amendment && <p className="text-xs text-lab-ema">EU: the EURD list of {e.amendment.published} changes the frequency to {freqLabel(e.amendment.frequencyMonths)} from {addMonths(e.amendment.published, 6)}; the next EU PSUR DLP after that is {expected.find((x) => x.type === 'PSUR' && x.dlp > addMonths(e.amendment!.published, 6))?.dlp ?? 'outside the plan'}.</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {([...new Set<Region>(['US', 'EU', 'IN', ...actual.map((r) => r.region)])]).map((g) => <label key={g} className={cn('flex items-center gap-1 text-sm', REGION_TEXT[g])}><input type="checkbox" checked={regions.includes(g)} onChange={(ev) => setRegions((x) => (ev.target.checked ? [...x, g] : x.filter((y) => y !== g)))} />{g}</label>)}
            <button className={cn(btn, view === 'timeline' && 'border-primary')} onClick={() => setView('timeline')}>Timeline</button>
            <button className={cn(btn, view === 'months' && 'border-primary')} onClick={() => setView('months')}>Month list</button>
            <button className={btn} onClick={() => download(`${p.product.brand.toLowerCase()}-safety-reports.ics`, ics(shown.filter((x) => !x.removed), p.product.brand), 'text/calendar')}>Export .ics</button>
          </div>
        </div>
        {view === 'timeline' ? <Timeline p={p} reports={shown} sel={sel} setSel={setSel} /> : <Months reports={shown} sel={sel} setSel={setSel} />}
        <ReportTable reports={shown} sel={sel} setSel={setSel} findings={findings} />
      </section>
      <aside className="flex min-w-0 flex-col gap-4">
        {r && <ReportEditor r={r} e={expected.find((x) => x.id === r.id)!} p={p} ov={ov} />}
        <section className={panel}>
          <h2 className="mb-2 text-sm font-semibold">Checks ({findings.length})</h2>
          {findings.length ? <ul className="flex flex-col gap-1 text-xs">{findings.map((f, i) => (
            <li key={i}><button onClick={() => f.report && setSel(f.report)} className={cn('w-full rounded px-2 py-1 text-left', f.severity === 'high' ? 'bg-lab-red-soft' : f.severity === 'medium' ? 'bg-lab-amber-soft' : 'bg-secondary')}><b>{f.rule}</b> {f.message}</button></li>
          ))}</ul> : <p className="text-sm text-muted-foreground">No problems found.</p>}
          <details className="mt-3 text-xs text-muted-foreground"><summary className="cursor-pointer">The rules</summary><ul className="mt-1 flex flex-col gap-1">{RULES.map((x) => <li key={x.id}><b>{x.id}</b> ({x.severity}) {x.text}. <i>{x.source}</i></li>)}</ul></details>
        </section>
      </aside>
    </div>
  )
}

function Timeline({ p, reports, sel, setSel }: { p: Project; reports: Report[]; sel: string | null; setSel: (s: string) => void }) {
  const lanes = (['US', 'EU', 'IN', 'JP', 'CA', 'BR'] as Region[]).flatMap((g) => [...new Set(reports.filter((r) => r.region === g).map((r) => CHAIN[r.type]))].map((c) => ({ g, c })))
  const W = 900, left = 150, top = 22, lane = 30, H = top + lanes.length * lane + 10
  const t0 = Date.parse(p.window.from), t1 = Date.parse(addDays(p.window.to, 1))
  const x = (d: string) => left + Math.max(0, Math.min(1, (Date.parse(d) - t0) / (t1 - t0))) * (W - left - 10)
  const years: string[] = []; for (let y = Number(p.window.from.slice(0, 4)); y <= Number(p.window.to.slice(0, 4)); y++) years.push(`${y}-01-01`)
  return (
    <div className="overflow-x-auto" tabIndex={0}>
      <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px] w-full" role="img" aria-label="Timeline of report intervals and due dates by region">
        {years.map((d) => d >= p.window.from && <g key={d}><line x1={x(d)} x2={x(d)} y1={top - 6} y2={H - 6} className="stroke-lab-grid" /><text x={x(d) + 3} y={12} className="fill-lab-text-muted text-[10px]">{d.slice(0, 4)}</text></g>)}
        {lanes.map((l, i) => {
          const y = top + i * lane
          return (
            <g key={`${l.g}-${l.c}`}>
              <text x={4} y={y + 18} className={cn('text-[10px]', l.g === 'US' ? 'fill-lab-fda' : l.g === 'EU' ? 'fill-lab-ema' : 'fill-lab-cdsco')}>{l.c}</text>
              {reports.filter((r) => r.region === l.g && CHAIN[r.type] === l.c).map((r) => {
                const a = x(r.start < p.window.from ? p.window.from : r.start), b = x(r.dlp)
                return (
                  <g key={r.id} onClick={() => setSel(r.id)} className="cursor-pointer">
                    <rect x={a} y={y + 6} width={Math.max(2, b - a)} height={14} rx={3} className={cn(REGION_COLOR[r.region], r.removed ? 'opacity-20' : 'opacity-60', sel === r.id && 'opacity-100')} stroke={sel === r.id ? 'white' : 'none'}><title>{`${TYPE_LABEL[r.type]}: ${r.start} to ${r.dlp}, due ${r.due}`}</title></rect>
                    <path d={`M${x(r.due)} ${y + 4} l4 6 l-4 6 l-4 -6z`} className="fill-lab-amber"><title>{`Due ${r.due}`}</title></path>
                  </g>
                )
              })}
            </g>
          )
        })}
      </svg>
      <p className="text-xs text-muted-foreground">Bars: the interval up to the DLP. Diamonds: the due date. Click a bar to open the report.</p>
    </div>
  )
}

function Months({ reports, sel, setSel }: { reports: Report[]; sel: string | null; setSel: (s: string) => void }) {
  const by = new Map<string, Report[]>()
  for (const r of [...reports].sort((a, b) => a.due.localeCompare(b.due))) by.set(r.due.slice(0, 7), [...(by.get(r.due.slice(0, 7)) ?? []), r])
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {[...by].map(([m, rs]) => (
        <div key={m} className="rounded-md border border-border p-2">
          <div className="mb-1 text-xs font-semibold">{monthLabel(m)}</div>
          {rs.map((r) => <button key={r.id} onClick={() => setSel(r.id)} className={cn('block w-full rounded px-1 text-left text-xs hover:bg-secondary', sel === r.id && 'bg-secondary', r.removed && 'line-through opacity-50')}><span className={REGION_TEXT[r.region]}>{r.region}</span> {r.due.slice(8)}: {TYPE_LABEL[r.type]}</button>)}
        </div>
      ))}
    </div>
  )
}

function ReportTable({ reports, sel, setSel, findings }: { reports: Report[]; sel: string | null; setSel: (s: string) => void; findings: Finding[] }) {
  const flagged = new Set(findings.filter((f) => f.severity !== 'low').map((f) => f.report))
  return (
    <div className="overflow-x-auto" tabIndex={0}>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1 pr-2">Report</th><th className="pr-2">Region</th><th className="pr-2">Interval</th><th className="pr-2">DLP</th><th className="pr-2">Due</th><th className="pr-2">Reference</th><th>Status</th></tr></thead>
        <tbody>
          {reports.map((r) => (
            <tr key={r.id} onClick={() => setSel(r.id)} className={cn('cursor-pointer border-t border-border hover:bg-secondary', sel === r.id && 'bg-secondary', r.removed && 'opacity-50 line-through')}>
              <td className="py-1 pr-2">{flagged.has(r.id) && <span className="mr-1 text-lab-red" aria-label="has a finding">●</span>}{TYPE_LABEL[r.type]}</td>
              <td className={cn('pr-2', REGION_TEXT[r.region])}>{r.region}</td>
              <td className="pr-2 whitespace-nowrap text-xs">{r.start} → {r.months} mo</td>
              <td className="pr-2 whitespace-nowrap">{r.dlp}</td><td className="pr-2 whitespace-nowrap">{r.due}</td>
              <td className="pr-2 text-xs">{r.reference ? `${r.reference.kind} ${r.reference.version ?? '—'}` : '—'}</td>
              <td className="text-xs">{r.submittedOn ? `${r.type === 'CA-ASR' ? 'Prepared' : 'Submitted'} ${r.submittedOn}` : r.due < today() ? (r.type === 'CA-ASR' ? 'Not prepared' : 'Not submitted') : 'Planned'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ReportEditor({ r, e, p, ov }: { r: Report; e: Report; p: Project; ov: (id: string, o: Override | null) => void }) {
  const o = p.overrides[r.id] ?? {}
  const versions = r.reference ? p.refs.filter((x) => x.kind === r.reference!.kind).map((x) => x.version) : []
  return (
    <section className={cn(panel, 'flex flex-col gap-2 text-sm')}>
      <h2 className="font-semibold">{TYPE_LABEL[r.type]}</h2>
      <p className="text-xs text-muted-foreground">{REGION_NAME[r.region]} · {r.basis}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted-foreground">Interval</dt><dd>{long(r.start)} to {long(r.dlp)} ({r.months} months)</dd>
        <dt className="text-muted-foreground">Due</dt><dd>{long(r.due)}</dd>
        {r.reference && <><dt className="text-muted-foreground">Reference</dt><dd>{r.reference.kind} {r.reference.version ?? 'none in force'} (in force at the start: {e.reference?.version ?? 'none'})</dd></>}
      </dl>
      <p className="text-xs text-muted-foreground">Edit to see what the checks catch:</p>
      <div className="grid grid-cols-2 gap-2">
        <L label="DLP"><input type="date" className={field} value={r.dlp} onChange={(ev) => ov(r.id, { dlp: ev.target.value || undefined })} /></L>
        <L label="Due date"><input type="date" className={field} value={r.due} onChange={(ev) => ov(r.id, { due: ev.target.value || undefined })} /></L>
        <L label="Submitted on"><input type="date" className={field} value={r.submittedOn ?? ''} onChange={(ev) => ov(r.id, { submittedOn: ev.target.value || null, notSubmitted: !ev.target.value })} /></L>
        {r.reference && <L label={`${r.reference.kind} used`}><select className={field} value={r.reference.version ?? ''} onChange={(ev) => ov(r.id, { refVersion: ev.target.value })}>{!r.reference.version && <option value="">—</option>}{versions.map((v) => <option key={v}>{v}</option>)}</select></L>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={btn} onClick={() => ov(r.id, { removed: !o.removed })}>{o.removed ? 'Put it back' : 'Remove from the calendar'}</button>
        {Object.keys(o).length > 0 && <button className={btn} onClick={() => ov(r.id, null)}>Undo my edits</button>}
      </div>
    </section>
  )
}

// ---- learn ------------------------------------------------------------------------------------

function Learn({ quiz, setAnswer }: { quiz: Record<string, number>; setAnswer: (q: string, a: number) => void }) {
  const [lid, setLid] = useState(LESSONS[0].id)
  const L1 = LESSONS.find((l) => l.id === lid)!
  const right = QUESTIONS.filter((q) => quiz[q.id] === q.answer).length
  return (
    <article className={cn(panel, 'prose prose-invert prose-sm max-w-3xl')}>
      <div className="not-prose mb-3 flex flex-wrap gap-2">{LESSONS.map((l) => <button key={l.id} className={cn(btn, l.id === lid && 'border-primary')} onClick={() => setLid(l.id)}>{l.title}</button>)}</div>
      <h2>{L1.title}</h2>
      <p className="text-xs">{L1.minutes} minutes · quiz {right} of {QUESTIONS.length} right</p>
      {L1.sections.map((s) => <section key={s.heading}><h3>{s.heading}</h3>{s.paras.map((x, i) => <p key={i}>{x}</p>)}</section>)}
      <h3>Check yourself</h3>
      {QUESTIONS.filter((q) => (q.lesson ?? 'L1') === lid).map((q) => {
        const a = quiz[q.id]
        return (
          <div key={q.id} className="not-prose mb-4">
            <p className="mb-1 text-sm font-medium">{q.q}</p>
            <div className="flex flex-col gap-1">{q.options.map((o, i) => <button key={i} onClick={() => setAnswer(q.id, i)} className={cn('rounded-md border border-border px-2 py-1 text-left text-sm hover:bg-secondary', a === i && (i === q.answer ? 'border-lab-cdsco bg-lab-cdsco-soft' : 'border-lab-red bg-lab-red-soft'))}>{o}</button>)}</div>
            {a !== undefined && <p className="mt-1 text-xs text-muted-foreground">{a === q.answer ? 'Right. ' : 'Not quite. '}{q.why}</p>}
          </div>
        )
      })}
    </article>
  )
}

// ---- missions ---------------------------------------------------------------------------------

function Missions({ rows, setRows, passed, pass }: { rows: Row[]; setRows: (f: (r: Row[]) => Row[]) => void; passed: string[]; pass: (id: string) => void }) {
  const [type, setType] = useState<ReportType>('PADER')
  const [dlp, setDlp] = useState('')
  const [due, setDue] = useState('')
  const [result, setResult] = useState<ReturnType<typeof gradeM1> | null>(null)
  const add = (r: Omit<Row, 'id'>) => setRows((x) => [...x, { ...r, id: `r-${Date.now().toString(36)}-${x.length}` }])
  function next(t: ReportType) {
    const rs = rows.filter((r) => r.type === t).sort((a, b) => a.dlp.localeCompare(b.dlp))
    if (rs.length < 2) return
    const [a, b] = rs.slice(-2)
    const months = Math.round((Date.parse(b.dlp) - Date.parse(a.dlp)) / (30.44 * 864e5))
    const ndlp = addDays(addMonths(addDays(b.dlp, 1), months), -1)
    add({ type: t, dlp: ndlp, due: addDays(ndlp, Math.round((Date.parse(b.due) - Date.parse(b.dlp)) / 864e5)) })
  }
  const sorted = [...rows].sort((a, b) => a.type.localeCompare(b.type) || a.dlp.localeCompare(b.dlp))
  return (
    <section className={cn(panel, 'flex flex-col gap-3')}>
      <div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{M1.id}. {M1.title}</h2>{passed.includes('M1') && <span className="rounded bg-lab-cdsco-soft px-2 text-xs text-lab-cdsco">Passed</span>}</div>
      <ul className="list-disc pl-5 text-sm">{M1.brief.map((b) => <li key={b}>{b}</li>)}</ul>
      <p className="text-xs text-muted-foreground">Add each report by hand. "Repeat" adds the next one of that kind on the same cycle; change it where the cycle or the deadline changes. The planner's own calendar is the answer key, so work it out before you look at Set-up.</p>
      <div className="flex flex-wrap items-end gap-2">
        <L label="Report"><select className={field} value={type} onChange={(e) => setType(e.target.value as ReportType)}>{M1.types.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</select></L>
        <L label="DLP"><input type="date" className={field} value={dlp} onChange={(e) => setDlp(e.target.value)} /></L>
        <L label="Due"><input type="date" className={field} value={due} onChange={(e) => setDue(e.target.value)} /></L>
        <button className={btnPrimary} disabled={!dlp || !due} onClick={() => { add({ type, dlp, due }); setDlp(''); setDue('') }}>Add</button>
        {M1.types.map((t) => <button key={t} className={btn} disabled={rows.filter((r) => r.type === t).length < 2} onClick={() => next(t)}>Repeat {TYPE_LABEL[t].split(' (')[0]}</button>)}
      </div>
      <div className="overflow-x-auto" tabIndex={0}>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1 pr-2">Report</th><th className="pr-2">DLP</th><th className="pr-2">Due</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="py-1 pr-2">{TYPE_LABEL[r.type]}</td>
                <td className="pr-2"><input type="date" className={field} value={r.dlp} onChange={(e) => setRows((x) => x.map((y) => (y.id === r.id ? { ...y, dlp: e.target.value } : y)))} /></td>
                <td className="pr-2"><input type="date" className={field} value={r.due} onChange={(e) => setRows((x) => x.map((y) => (y.id === r.id ? { ...y, due: e.target.value } : y)))} /></td>
                <td><button className="text-xs underline" onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))}>Remove</button></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={4} className="py-2 text-muted-foreground">No reports yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        <button className={btnPrimary} onClick={() => { const g = gradeM1(rows); setResult(g); if (g.passed) pass('M1') }}>Check my calendar</button>
        {rows.length > 0 && <button className={btn} onClick={() => { if (confirm('Clear every row?')) { setRows(() => []); setResult(null) } }}>Clear</button>}
      </div>
      {result && <div>
        <p className={cn('text-sm font-semibold', result.passed ? 'text-lab-cdsco' : 'text-lab-amber')}>{result.percent}% ({result.score} of {result.max}). {result.passed ? 'Passed.' : `Pass mark ${M1.pass}%.`}</p>
        <ul className="mt-1 flex flex-col gap-0.5 text-xs">{result.checks.map((c) => <li key={c.label} className={c.ok ? 'text-lab-cdsco' : 'text-muted-foreground'}>{c.ok ? '✓' : '○'} {c.label}</li>)}</ul>
        {result.hints.length > 0 && <ul className="mt-2 flex flex-col gap-0.5 text-xs">{result.hints.map((h) => <li key={h} className="rounded bg-lab-amber-soft px-2 py-1">{h}</li>)}</ul>}
      </div>}
    </section>
  )
}

/** Japan, Canada and Brazil: optional, off until switched on. */
function MoreRegions({ p, setP }: { p: Project; setP: (f: (p: Project) => Project) => void }) {
  const m = p.more ?? {}, ibd = p.dates.ibd
  const put = (k: 'jp' | 'ca' | 'br', v: unknown) => setP((x) => ({ ...x, more: { ...(x.more ?? {}), [k]: v } }))
  const dlpBefore = (a: string) => (a ? addDays(a, -1) : '')
  return (
    <section className={panel}>
      <h2 className="mb-1 font-semibold">More regions</h2>
      <p className="mb-3 text-xs text-muted-foreground">Optional. Each adds its reports to the calendar, the production plan and the compliance dashboard (they are planned, not written, in this app). Dates are fictional.</p>
      <div className="flex flex-col gap-3 text-sm">
        <div>
          <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={!!m.jp} onChange={(e) => put('jp', e.target.checked ? { approval: '2024-06-24', reexamYears: 8, anchor: ibd } : undefined)} />Japan: periodic safety reports during re-examination</label>
          <p className="text-xs text-muted-foreground">Every 6 months for 2 years, then annually, until the re-examination period ends; due within 70 days (3 months when the survey materials are not in Japanese); a PBRER may be attached (PMD Act Enforcement Regulations Article 63(3); MHLW notice of 17 May 2013). DLPs fall on a designated date, generally the IBD.</p>
          {m.jp && <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <L label="Japanese approval"><input type="date" className={field} value={m.jp.approval} onChange={(e) => put('jp', { ...m.jp, approval: e.target.value })} /></L>
            <L label="Re-examination (years)"><input type="number" min={4} max={10} className={field} value={m.jp.reexamYears} onChange={(e) => put('jp', { ...m.jp, reexamYears: Math.min(10, Math.max(1, Number(e.target.value) || 8)) })} /></L>
            <L label="Designated date for DLPs"><input type="date" className={field} value={m.jp.anchor} onChange={(e) => put('jp', { ...m.jp, anchor: e.target.value })} /></L>
            <label className="flex items-start gap-2 text-xs sm:col-span-3"><input type="checkbox" className="mt-0.5" checked={!!m.jp.foreignData} onChange={(e) => put('jp', { ...m.jp, foreignData: e.target.checked })} /><span>The materials from the survey are not in Japanese (for example the attached PBRER is in English): the report is due within 3 months instead of 70 days. The notice says "the materials obtained from the survey"; confirm with PMDA which materials count.</span></label>
          </div>}
        </div>
        <div>
          <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={!!m.ca} onChange={(e) => put('ca', e.target.checked ? { firstSale: '2023-09-01', anchor: ibd } : undefined)} />Canada: annual summary reports</label>
          <p className="text-xs text-muted-foreground">Prepared every year from the first sale in Canada, covering the previous 12 months, and sent to Health Canada only when it asks, within the time its letter sets (Food and Drug Regulations C.01.018). Health Canada prefers DLPs on the IBD and calls completion within 70 days common practice; the PBRER format is encouraged.</p>
          {m.ca && <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <L label="First sale in Canada"><input type="date" className={field} value={m.ca.firstSale} onChange={(e) => put('ca', { ...m.ca, firstSale: e.target.value })} /></L>
            <L label="DLP anniversary from"><input type="date" className={field} value={m.ca.anchor} onChange={(e) => put('ca', { ...m.ca, anchor: e.target.value })} /></L>
          </div>}
        </div>
        <div>
          <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={!!m.br} onChange={(e) => put('br', e.target.checked ? { approval: '2024-02-01', months: 12, firstDlp: dlpBefore(ibd ? addMonths(ibd, 12) : '2024-03-14') } : undefined)} />Brazil: RPBR (PBRER format)</label>
          <p className="text-xs text-muted-foreground">On the periodicity and dates ANVISA publishes for each active substance, in ICH E2C format; due 70 days after the DLP for periods up to 12 months, 90 days for longer ones (RDC 406/2020; IN 63/2020 Articles 16 to 20). The list entry here is fictional.</p>
          {m.br && <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <L label="Brazilian approval"><input type="date" className={field} value={m.br.approval} onChange={(e) => put('br', { ...m.br, approval: e.target.value })} /></L>
            <L label="ANVISA list: every (months)"><select className={field} value={m.br.months} onChange={(e) => put('br', { ...m.br, months: Number(e.target.value) })}>{[6, 12, 36].map((n) => <option key={n} value={n}>{n}</option>)}</select></L>
            <L label="ANVISA list: a DLP"><input type="date" className={field} value={m.br.firstDlp} onChange={(e) => put('br', { ...m.br, firstDlp: e.target.value })} /></L>
          </div>}
        </div>
      </div>
    </section>
  )
}

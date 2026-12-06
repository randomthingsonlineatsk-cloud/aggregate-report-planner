import { useRef, useState } from 'react'
import type { Project } from './domain/project'
import type { Draft } from './domain/reports'
import {
  categoryAt, EVIDENCE, labellingSignalFile, safetyVariationFile, literatureIn, METHODS, newImportant, OSTREVIA_SIGNALS, parseSignalsFile, REGULATOR_ACTIONS, rsiChangeFile, signalsIn, signalStatus,
  type EffectRow, type Method, type PbrerPart, type RmpItem,
} from './domain/pbrer'
import { download } from './domain/store'
import { btn, field, panel } from './ui'
import { cn } from './lib/utils'

type Who = { userId: string; classId: string | null }

export function PbrerPanels({ d, p, set, setP, who, locked }: { d: Draft; p: Project; set: (f: (d: Draft) => Draft) => void; setP?: (f: (p: Project) => Project) => void; who: Who; locked: boolean }) {
  const x = d.pb!
  const setX = (f: (x: PbrerPart) => PbrerPart) => set((dd) => ({ ...dd, pb: f(dd.pb!) }))
  const [msg, setMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const ccds = p.refs.filter((r) => r.kind === 'CCDS').map((r) => r.version)
  const lit = literatureIn(d.start, d.dlp)
  const risksNeeding = [...new Set([...newImportant(x.risks, d.start, d.dlp), ...x.risks.filter((r) => x.signals.some((s) => s.id === r.signalId && s.closedOn && s.closedOn <= d.dlp))])]
  async function importSignals(f: File) {
    try {
      const { signals, warnings } = parseSignalsFile(await f.text(), p)
      const reg = [...(p.signals ?? OSTREVIA_SIGNALS).filter((s) => !signals.some((n) => n.id === s.id || n.term.toLowerCase() === s.term.toLowerCase())), ...signals]
      setP?.((pp) => ({ ...pp, signals: reg }))
      setX((xx) => ({ ...xx, signals: signalsIn(reg, d.start, d.dlp) }))
      const inside = signalsIn(signals, d.start, d.dlp).length
      setMsg(`Imported ${signals.length} signal${signals.length === 1 ? '' : 's'}; ${inside} fall in this interval (the others were detected after the DLP or closed before it). ${warnings.join(' ')}`)
    } catch (e) { setMsg((e as Error).message) }
  }
  const effect = (i: number, f: (e: EffectRow) => EffectRow) => setX((xx) => ({ ...xx, br: { ...xx.br, effects: xx.br.effects.map((e, j) => (j === i ? f(e) : e)) } }))
  const rmp = (id: string, f: (r: RmpItem) => RmpItem) => setX((xx) => ({ ...xx, rmp: { ...xx.rmp, [id]: f(xx.rmp[id] ?? { safetySpec: false, pvPlan: false, measures: '', regulatorAction: '' }) } }))
  const [wording, setWording] = useState('Venous thromboembolism, including pulmonary embolism and deep vein thrombosis, has been reported in patients treated with lumiravostat. Use with caution in patients with risk factors for venous thromboembolism. If clinical features of venous thromboembolism occur, stop treatment and evaluate promptly.')
  return (
    <fieldset disabled={locked} className="min-w-0 flex flex-col gap-4">
      {msg && <p className="rounded-md border border-border bg-secondary px-3 py-2 text-sm" role="status">{msg}</p>}
      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h3 className="text-sm font-semibold">Reference safety information and signals</h3>
        <label className="flex max-w-xs flex-col gap-1 text-xs">CCDS used as the reference (section 4)
          <select className={field} value={x.refVersion ?? ''} onChange={(e) => setX((xx) => ({ ...xx, refVersion: e.target.value || null }))}><option value="">—</option>{ccds.map((v) => <option key={v}>{v}</option>)}</select></label>
        <div className="overflow-x-auto" tabIndex={0}><table className="w-full text-xs">
          <thead className="text-left text-muted-foreground"><tr><th className="py-1 pr-2">Signal</th><th className="pr-2">Term</th><th className="pr-2">Detected</th><th className="pr-2">Status at the DLP</th><th className="pr-2">Outcome</th><th>From</th></tr></thead>
          <tbody>{x.signals.map((s) => <tr key={s.id} className="border-t border-border"><td className="py-1 pr-2 font-mono">{s.id}</td><td className="pr-2">{s.term}{s.cases && <span className={s.casesFound === s.cases.length ? 'block text-[10px] text-lab-cdsco' : 'block text-[10px] text-lab-red'}>{s.casesFound} of {s.cases.length} cases confirmed here</span>}</td><td className="pr-2">{s.detectedOn}</td><td className="pr-2">{signalStatus(s, d.dlp)}</td><td className="pr-2">{s.outcome ?? 'under evaluation'}</td><td>{s.from}</td></tr>)}</tbody>
        </table></div>
        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={() => fileRef.current?.click()}>Import a Signal Detection Lab file</button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importSignals(f); e.target.value = '' }} />
          <button className={btn} onClick={() => setX((xx) => ({ ...xx, signals: signalsIn(p.signals ?? OSTREVIA_SIGNALS, d.start, d.dlp) }))}>Refresh from the register</button>
        </div>
        <p className="text-xs text-muted-foreground">The register holds {(p.signals ?? OSTREVIA_SIGNALS).length} signals; those detected after {d.dlp} or closed before {d.start} stay out of this report.</p>
      </section>

      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h3 className="text-sm font-semibold">Risks and the RMP checklist</h3>
        <div className="overflow-x-auto" tabIndex={0}><table className="w-full text-xs">
          <thead className="text-left text-muted-foreground"><tr><th className="py-1 pr-2">Safety concern</th><th className="pr-2">At the start</th><th className="pr-2">At the DLP</th><th>Linked signal</th></tr></thead>
          <tbody>{x.risks.map((r) => <tr key={r.id} className="border-t border-border"><td className="py-1 pr-2">{r.name}</td><td className="pr-2">{categoryAt(r, d.start)}</td><td className={cn('pr-2', categoryAt(r, d.start) !== categoryAt(r, d.dlp) && 'font-semibold text-lab-amber')}>{categoryAt(r, d.dlp)}</td><td>{r.signalId ?? '—'}</td></tr>)}</tbody>
        </table></div>
        {risksNeeding.length ? risksNeeding.map((r) => {
          const it = x.rmp[r.id] ?? { safetySpec: false, pvPlan: false, measures: '', regulatorAction: '' }
          return (
            <div key={r.id} className="rounded-md border border-border p-2 text-xs">
              <p className="mb-1 font-semibold">{r.name}: {categoryAt(r, d.dlp)} since this interval</p>
              <label className="mr-4 inline-flex items-center gap-1"><input type="checkbox" checked={it.safetySpec} onChange={(e) => rmp(r.id, (v) => ({ ...v, safetySpec: e.target.checked }))} /> RMP Part II safety specification updated</label>
              <label className="inline-flex items-center gap-1"><input type="checkbox" checked={it.pvPlan} onChange={(e) => rmp(r.id, (v) => ({ ...v, pvPlan: e.target.checked }))} /> Part III pharmacovigilance plan reviewed</label>
              <label className="mt-1 flex flex-col gap-1">Risk minimisation measures (Part V)<input className={field} value={it.measures} onChange={(e) => rmp(r.id, (v) => ({ ...v, measures: e.target.value }))} placeholder="e.g. SmPC 4.4 warning and 4.8; package leaflet" /></label>
              <label className="mt-1 flex flex-col gap-1">Regulator action<select className={field} value={it.regulatorAction} onChange={(e) => rmp(r.id, (v) => ({ ...v, regulatorAction: e.target.value as RmpItem['regulatorAction'] }))}><option value="">—</option>{REGULATOR_ACTIONS.map((a) => <option key={a}>{a}</option>)}</select></label>
            </div>
          )
        }) : <p className="text-xs text-muted-foreground">No safety concern became important in this interval.</p>}
      </section>

      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h3 className="text-sm font-semibold">Literature screen (section 11)</h3>
        <ul className="flex flex-col gap-1 text-xs">{lit.map((l) => {
          const v = x.literature[l.id]
          return (
            <li key={l.id} className="rounded-md border border-border p-2">
              <p>{l.ref} <span className="text-muted-foreground">({l.date})</span></p><p className="text-muted-foreground">{l.finding}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <button className={cn(btn, 'px-2 py-0.5 text-xs', v === true && 'border-primary')} onClick={() => setX((xx) => ({ ...xx, literature: { ...xx.literature, [l.id]: true } }))}>Include</button>
                <button className={cn(btn, 'px-2 py-0.5 text-xs', v === false && 'border-primary')} onClick={() => setX((xx) => ({ ...xx, literature: { ...xx.literature, [l.id]: false } }))}>Screen out</button>
                {v !== undefined && <span className={v === l.relevant ? 'text-lab-cdsco' : 'text-lab-amber'}>{v === l.relevant ? 'Agreed. ' : 'Think again. '}{l.why}</span>}
              </div>
            </li>
          )
        })}</ul>
      </section>

      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h3 className="text-sm font-semibold">Benefit-risk (section 18)</h3>
        <label className="flex max-w-xs flex-col gap-1 text-xs">Method<select className={field} value={x.br.method} onChange={(e) => setX((xx) => ({ ...xx, br: { ...xx.br, method: e.target.value as Method } }))}><option value="">—</option>{METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
        <div className="overflow-x-auto" tabIndex={0}><table className="w-full text-xs">
          <thead className="text-left text-muted-foreground"><tr><th className="py-1 pr-2">Effect</th><th className="pr-2">Kind</th><th className="pr-2">Result</th><th className="pr-2">Uncertainty</th><th className="pr-2">Importance</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{x.br.effects.map((e, i) => (
            <tr key={e.id} className="border-t border-border align-top">
              <td className="py-1 pr-2"><input className={cn(field, 'w-48 text-xs')} value={e.effect} onChange={(ev) => effect(i, (r) => ({ ...r, effect: ev.target.value }))} /></td>
              <td className="pr-2">{e.kind}</td>
              <td className="pr-2"><input className={cn(field, 'w-40 text-xs')} value={e.value} onChange={(ev) => effect(i, (r) => ({ ...r, value: ev.target.value }))} /></td>
              <td className="pr-2"><input className={cn(field, 'w-40 text-xs')} value={e.uncertainty} onChange={(ev) => effect(i, (r) => ({ ...r, uncertainty: ev.target.value }))} placeholder="e.g. post-marketing rate under-reported" /></td>
              <td className="pr-2"><select className={cn(field, 'text-xs')} value={e.importance} onChange={(ev) => effect(i, (r) => ({ ...r, importance: ev.target.value as EffectRow['importance'] }))}>{['high', 'medium', 'low'].map((v) => <option key={v}>{v}</option>)}</select></td>
              <td><button className="underline" onClick={() => setX((xx) => ({ ...xx, br: { ...xx.br, effects: xx.br.effects.filter((_, j) => j !== i) } }))}>Remove</button></td>
            </tr>
          ))}</tbody>
        </table></div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select className={cn(field, 'text-xs')} defaultValue="" onChange={(e) => {
            const ev = EVIDENCE.find((v) => v.id === e.target.value); e.target.value = ''
            if (ev) setX((xx) => ({ ...xx, br: { ...xx.br, effects: [...xx.br.effects, { id: `E${Date.now().toString(36)}`, evidenceId: ev.id, kind: ev.kind, effect: ev.effect, value: ev.value, uncertainty: '', importance: 'medium' }] } }))
          }}><option value="" disabled>Add an effect from the evidence…</option>{EVIDENCE.map((v) => <option key={v.id} value={v.id} disabled={x.br.effects.some((e) => e.evidenceId === v.id)}>{v.kind === 'favourable' ? '+' : '−'} {v.effect}: {v.value}</option>)}</select>
        </div>
        <p className="text-xs text-muted-foreground">Name the method and weigh, in your own words in 18.2, at least one favourable and one unfavourable effect from the table by name.</p>
      </section>

      <section className={cn(panel, 'flex flex-col gap-2')}>
        <h3 className="text-sm font-semibold">Hand-offs for new important risks</h3>
        {newImportant(x.risks, d.start, d.dlp).length ? newImportant(x.risks, d.start, d.dlp).map((r) => (
          <div key={r.id} className="flex flex-col gap-2 text-xs">
            <p className="font-semibold">{r.name}</p>
            <label className="flex flex-col gap-1">Proposed CCDS and label wording<textarea className={cn(field, 'min-h-16 text-xs')} value={wording} onChange={(e) => setWording(e.target.value)} /></label>
            <div className="flex flex-wrap gap-2">
              <button className={btn} onClick={() => { const s = x.signals.find((v) => v.id === r.signalId); download(`labelling-signal-${r.id}.json`, JSON.stringify(labellingSignalFile(p, r, wording, s?.validatedOn ?? d.dlp, s?.evaluation ?? ''), null, 2)); setX((xx) => ({ ...xx, handoffs: { ...xx.handoffs, labelling: new Date().toISOString().slice(0, 10) } })) }}>Labelling signal file (Labelling Workbench)</button>
              <button className={btn} onClick={() => { const next = p.refs.filter((v) => v.kind === 'CCDS').map((v) => Number(v.version)).filter((v) => !Number.isNaN(v)); download(`safety-variation-${r.id}.json`, JSON.stringify(safetyVariationFile(p, r, wording, d.pb?.region === 'EU' ? 'EU PSUR (PBRER format)' : 'PBRER', d.dlp, next.length ? `${Math.floor(Math.max(...next)) + 1}.0` : '', who), null, 2)); setX((xx) => ({ ...xx, handoffs: { ...xx.handoffs, variation: new Date().toISOString().slice(0, 10) } })) }}>Safety variation (Variations Classifier)</button>
              <button className={btn} onClick={() => { download(`rsi-change-${r.id}.json`, JSON.stringify(rsiChangeFile(p, r, d.dlp, who), null, 2)); setX((xx) => ({ ...xx, handoffs: { ...xx.handoffs, rsi: new Date().toISOString().slice(0, 10) } })) }}>RSI change file (Protocol Builder)</button>
            </div>
            <p className="text-muted-foreground">Exported: label {x.handoffs.labelling ?? 'not yet'}; variation {x.handoffs.variation ?? 'not yet'}; RSI {x.handoffs.rsi ?? 'not yet'}.</p>
          </div>
        )) : <p className="text-xs text-muted-foreground">No new important risk in this interval.</p>}
      </section>
    </fieldset>
  )
}

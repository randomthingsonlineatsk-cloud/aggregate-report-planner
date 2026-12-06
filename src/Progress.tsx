import { certificate, certificateHtml, opsCertificate, opsCertificateHtml, opsPassportRecord, passportRecord, PASSPORT_PAGE } from './domain/certificate'
import { opsInputs } from './domain/opsProgress'
import { reviewOf } from './domain/review'
import { download, type State } from './domain/store'
import { btn, field, panel } from './ui'
import { cn } from './lib/utils'

/** The learner's name, progress towards the certificate, and the passport record. */
export function Progress({ state, setState, who }: { state: State; setState: (f: (s: State) => State) => void; who: { userId: string; classId: string | null } }) {
  const name = state.learner?.name ?? ''
  const signed = Object.values(state.drafts).filter((d) => reviewOf(d).signoff).length
  const c = certificate(state.missionsPassed, state.quiz, signed, { name, userId: who.userId })
  const o = opsCertificate(opsInputs(state, who), { name, userId: who.userId })
  return (
    <section className={cn(panel, 'flex flex-col gap-3')}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-semibold">Progress and certificate</h2>
        <label className="flex flex-col gap-1 text-xs">Your name (for the reports you author and the certificate)<input className={cn(field, 'w-72')} value={name} onChange={(e) => setState((s) => ({ ...s, learner: { name: e.target.value } }))} /></label>
      </div>
      <ul className="grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">{c.criteria.map((x) => <li key={x.label} className={x.met ? 'text-lab-cdsco' : 'text-muted-foreground'}>{x.met ? '✓' : '○'} {x.label}</li>)}</ul>
      <div className="flex flex-wrap items-center gap-2">
        <button className={btn} disabled={!c.eligible} onClick={() => download('aggregate-report-planner-certificate.html', certificateHtml(c, { name }), 'text/html')}>Certificate</button>
        <button className={btn} disabled={!c.eligible} onClick={() => download('aggregate-report-planner-passport-record.json', JSON.stringify(passportRecord(c, { name, ...who }), null, 2))}>Passport record (JSON)</button>
        <span className="text-xs text-muted-foreground">{c.eligible ? <>Verification code <code>{c.code}</code>. Check it on the <a className="underline" href={PASSPORT_PAGE} target="_blank" rel="noreferrer">Regulatory Skills Passport</a>.</> : 'Meet every criterion to download the certificate.'}</span>
      </div>
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <h3 className="text-sm font-semibold">Second certificate: running the reporting function</h3>
        <p className="text-xs text-muted-foreground">For the work in the Production, Compliance and Inspection tabs, lesson 5 and the timed exam (Ostrevia). Separate from the certificate above, which does not change.</p>
        <ul className="grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">{o.criteria.map((x) => <li key={x.label} className={x.met ? 'text-lab-cdsco' : 'text-muted-foreground'}>{x.met ? '✓' : '○'} {x.label}</li>)}</ul>
        <div className="flex flex-wrap items-center gap-2">
          <button className={btn} disabled={!o.eligible} onClick={() => download('aggregate-report-planner-operations-certificate.html', opsCertificateHtml(o, { name }), 'text/html')}>Certificate</button>
          <button className={btn} disabled={!o.eligible} onClick={() => download('aggregate-report-planner-operations-passport-record.json', JSON.stringify(opsPassportRecord(o, { name, ...who }), null, 2))}>Passport record (JSON)</button>
          <span className="text-xs text-muted-foreground">{o.eligible ? <>Verification code <code>{o.code}</code>.</> : 'Meet every criterion to download it.'}</span>
        </div>
      </div>
    </section>
  )
}

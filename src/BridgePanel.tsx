import { TYPE_LABEL, type Report } from './domain/calendar'
import { BRG_RULES, coverage, type Fit } from './domain/bridging'
import { panel } from './ui'
import { cn } from './lib/utils'

const FIT: Record<Fit, [string, string]> = {
  reuse: ['Reuse the PBRER', 'bg-lab-cdsco-soft text-lab-cdsco'], 'two-six-month': ['Two 6-month reports', 'bg-lab-cdsco-soft text-lab-cdsco'],
  attach: ['Attach the PBRER', 'bg-lab-ema-soft text-lab-ema'], 'own format': ['Own format', 'bg-secondary'], 'stand-alone': ['Stand-alone report (BRG-02)', 'bg-lab-amber-soft text-lab-amber'],
}

/** For each regional report: can a PBRER the company already writes be reused, or is a stand-alone report needed? */
export function BridgePanel({ reports }: { reports: Report[] }) {
  const cs = coverage(reports)
  if (!cs.length) return null
  return (
    <section className={cn(panel, 'flex flex-col gap-2')}>
      <h2 className="font-semibold">One PBRER, many regions: bridging and addendum reports</h2>
      <p className="text-xs text-muted-foreground">Under ICH E2C(R1), a company could cover the gap between its international report and a national date with a "summary bridging report" or an "addendum report". E2C(R2) dropped both: each PBRER stands alone with interval and cumulative data, regulators normally accept IBD-based DLPs, and a different national date is discussed with that authority (2.8.2). The EU states that bridging and addendum reports "will not be accepted" (GVP VII.B.3). So for each regional report, the question is whether a PBRER the company already writes locks on the same day.</p>
      <ul className="text-xs">{BRG_RULES.map((r) => <li key={r.id}><b>{r.id}</b> ({r.severity}) {r.text}</li>)}</ul>
      <div className="overflow-x-auto" tabIndex={0}>
        <table className="w-full min-w-[40rem] text-xs"><thead className="text-left text-muted-foreground"><tr><th>Regional report</th><th>Period</th><th>Plan</th><th>Why</th></tr></thead>
          <tbody>{cs.map((c) => <tr key={c.report.id} className="border-t border-border align-top"><td className="py-1 pr-2">{TYPE_LABEL[c.report.type]}</td><td className="whitespace-nowrap pr-2">{c.report.start} → {c.report.dlp}</td>
            <td className="pr-2"><span className={cn('whitespace-nowrap rounded px-1.5 py-0.5', FIT[c.fit][1])}>{FIT[c.fit][0]}</span></td><td>{c.advice}</td></tr>)}</tbody></table>
      </div>
    </section>
  )
}

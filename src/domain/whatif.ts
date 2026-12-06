// "What if" planning: change a birth date, the EURD entry, the waiver or the regions on a copy of
// the project and see which reports move, appear or disappear, and which checks change, before
// touching the real calendar. Reports are matched by kind and by their place in the chain.
import { applyOverrides, check, generate, inWindow, TYPE_LABEL, type Finding, type Report } from './calendar'
import type { Project } from './project'

export type Change = { kind: 'moved' | 'added' | 'removed'; type: Report['type']; before: Report | null; after: Report | null }

export function diffCalendars(a: Report[], b: Report[], w: { from: string; to: string }): Change[] {
  const out: Change[] = []
  const types = [...new Set([...a, ...b].map((r) => r.type))]
  for (const t of types) {
    const xa = a.filter((r) => r.type === t && !r.removed).sort((x, y) => x.start.localeCompare(y.start))
    const xb = b.filter((r) => r.type === t && !r.removed).sort((x, y) => x.start.localeCompare(y.start))
    for (let i = 0; i < Math.max(xa.length, xb.length); i++) {
      const ra = xa[i] ?? null, rb = xb[i] ?? null
      if (!(ra && inWindow(ra, w)) && !(rb && inWindow(rb, w))) continue
      if (ra && rb) { if (ra.dlp !== rb.dlp || ra.due !== rb.due || ra.start !== rb.start) out.push({ kind: 'moved', type: t, before: ra, after: rb }) }
      else out.push({ kind: ra ? 'removed' : 'added', type: t, before: ra, after: rb })
    }
  }
  const key = (c: Change) => (c.after ?? c.before)!.due
  return out.sort((x, y) => key(x).localeCompare(key(y)))
}

const fkey = (f: Finding) => `${f.rule}|${f.message}`
export function whatIf(current: Project, sandbox: Project, now: string) {
  const ea = generate(current), eb = generate(sandbox)
  const a = applyOverrides(current, ea, now), b = applyOverrides({ ...sandbox, overrides: {} }, eb, now)
  const fa = check(current, ea, a, now), fb = check({ ...sandbox, overrides: {} }, eb, b, now)
  const changes = diffCalendars(a, b, current.window)
  const newFindings = fb.filter((f) => !fa.some((x) => fkey(x) === fkey(f)))
  const gone = fa.filter((f) => !fb.some((x) => fkey(x) === fkey(f)))
  const count = (rs: Report[]) => rs.filter((r) => !r.removed && inWindow(r, current.window)).length
  return { changes, newFindings, gone, before: count(a), after: count(b), label: (r: Report) => TYPE_LABEL[r.type] }
}

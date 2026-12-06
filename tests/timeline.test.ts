import { describe, expect, test } from 'vitest'
import { ostrevia } from '../src/domain/project'
import { applyOverrides, generate } from '../src/domain/calendar'
import { daysBetween } from '../src/domain/dates'
import { checkPlans, defaultPlan, TEAM, type Plan } from '../src/domain/timeline'

const p = ostrevia({ userId: 'u', classId: null })
const all = applyOverrides(p, generate(p), '2026-12-06').filter((r) => !r.removed)
const year = all.filter((r) => r.due >= '2027-01-01' && r.dlp <= '2027-12-31')
const rules = (pl: Record<string, Plan> | undefined, rs = year) => checkPlans(rs, pl, TEAM).map((f) => f.rule)

describe('production timeline', () => {
  test('there are reports in 2027 and every default plan is in order, on time and properly owned', () => {
    expect(year.length).toBeGreaterThan(3)
    const bad = rules(undefined).filter((r) => ['TL-01', 'TL-02', 'TL-03', 'TL-04', 'TL-05', 'TL-09'].includes(r))
    expect(bad).toEqual([])
    for (const r of year) { const s = defaultPlan(r, TEAM).steps; expect(s.at(-1)!.end <= r.due).toBe(true); expect(daysBetween(s[0].start, s.at(-1)!.end)).toBeGreaterThan(5) }
  })
  test('the EU PSUR is signed by the EU QPPV, the others by the head of global safety', () => {
    const eu = all.find((r) => r.type === 'PSUR')!, us = year.find((r) => r.type !== 'PSUR')!
    expect(defaultPlan(eu, TEAM).steps.find((s) => s.id === 'signoff')!.owner).toBe('p9')
    expect(defaultPlan(us, TEAM).steps.find((s) => s.id === 'signoff')!.owner).toBe('p8')
    const pl = defaultPlan(eu, TEAM); pl.steps = pl.steps.map((s) => (s.id === 'signoff' ? { ...s, owner: 'p8' } : s))
    expect(rules({ [eu.id]: pl }, [eu])).toContain('TL-04')
  })
  test('a late submission, a step out of order, work before the DLP and self-review are each found', () => {
    const r = year[0], base = defaultPlan(r, TEAM)
    const edit = (f: (s: Plan['steps'][number]) => Plan['steps'][number]) => ({ [r.id]: { ...base, steps: base.steps.map(f) } })
    expect(rules(edit((s) => (s.id === 'submit' ? { ...s, end: '2099-01-01' } : s)), [r])).toContain('TL-01')
    const draft = base.steps.find((s) => s.id === 'draft')!
    expect(rules(edit((s) => (s.id === 'medical' ? { ...s, start: draft.start } : s)), [r])).toContain('TL-02')
    expect(rules(edit((s) => (s.id === 'extract' ? { ...s, start: r.dlp } : s)), [r])).toContain('TL-03')
    expect(rules(edit((s) => (s.id === 'qc' ? { ...s, owner: draft.owner } : s)), [r])).toContain('TL-05')
    expect(rules(edit((s) => (s.id === 'qc' ? { ...s, owner: '' } : s)), [r])).toContain('TL-09')
    expect(rules(edit((s) => (s.id === 'publish' ? { ...s, end: r.due } : s)), [r])).toContain('TL-08')
  })
  test('leave during a step and more than two steps at once are found', () => {
    const r = year[0], base = defaultPlan(r, TEAM)
    const draft = base.steps.find((s) => s.id === 'draft')!
    const team = TEAM.map((x) => (x.id === draft.owner ? { ...x, leave: [{ from: draft.start, to: draft.start }] } : x))
    expect(checkPlans([r], undefined, team).map((f) => f.rule)).toContain('TL-06')
    const one = { [r.id]: { ...base, steps: base.steps.map((s) => ({ ...s, owner: s.id === 'medical' || s.id === 'qc' ? s.owner : 'p5' })) } }
    const f = checkPlans([r], one, TEAM.map((x) => (x.id === 'p5' ? { ...x, roles: [...x.roles, 'safety-db', 'analyst'] as typeof x.roles } : x)))
    expect(f.map((x) => x.rule)).toContain('TL-07')
  })
})

import { producedReports } from '../src/domain/timeline'
test('the EU annual safety report is produced with the DSUR of the same DLP', () => {
  const ps = producedReports(year)
  expect(ps.some((r) => r.type === 'ASR')).toBe(false)
  expect(ps.some((r) => r.type === 'DSUR')).toBe(true)
})

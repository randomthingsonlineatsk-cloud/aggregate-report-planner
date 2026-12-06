import { describe, expect, test } from 'vitest'
import { ostrevia } from '../src/domain/project'
import { applyOverrides, generate } from '../src/domain/calendar'
import { checkCompliance, dashboard, emptyCompliance, emptyLate, outcome, practiceHistory } from '../src/domain/compliance'

const now = '2026-12-06'
const p = ostrevia({ userId: 'u', classId: null })
const exp = generate(p)
const base = applyOverrides(p, exp, now)
const withHistory = () => { const ov = practiceHistory(base, now); return { ov, rs: applyOverrides({ ...p, overrides: ov }, exp, now) } }
const from = '2025-12-06'

describe('compliance', () => {
  test('with no recorded dates every past report is on time and nothing is flagged', () => {
    const d = dashboard(base, from, now, now)
    expect(d.all.due).toBeGreaterThan(3); expect(d.all.percent).toBe(100)
    expect(checkCompliance(base, emptyCompliance(), from, now, now)).toEqual([])
  })
  test('the practice history makes two late reports and one overdue, each needing a cause and a CAPA', () => {
    const { ov, rs } = withHistory()
    expect(Object.keys(ov).length).toBe(3)
    const d = dashboard(rs, from, now, now)
    expect(d.all.late).toBe(2); expect(d.all.overdue).toBe(1)
    expect(d.all.percent).toBe(Math.round((1000 * (d.all.due - 3)) / d.all.due) / 10)
    const rules = checkCompliance(rs, emptyCompliance(), from, now, now).map((f) => f.rule)
    expect(rules.filter((r) => r === 'CMP-01').length).toBe(3)
    expect(rules.filter((r) => r === 'CMP-02').length).toBe(3)
    expect(rules).toContain('CMP-05')
  })
  test('a complete record clears CMP-01 and CMP-02; overdue and closed-without-check CAPAs are flagged', () => {
    const { rs } = withHistory()
    const missed = dashboard(rs, from, now, now).missed
    const full = (due: string, status: 'open' | 'closed', eff = '') => ({ ...emptyLate(), cause: 'Review or sign-off delay' as const, detail: 'Reviewer away', capa: { action: 'Named deputy reviewer', owner: 'Dr Karen Holt', due, status, effectiveness: eff } })
    const c = { target: 50, late: { [missed[0].id]: full('2027-02-01', 'open'), [missed[1].id]: full('2026-11-01', 'open'), [missed[2].id]: full('2026-10-01', 'closed') } }
    const rules = checkCompliance(rs, c, from, now, now).map((f) => f.rule)
    expect(rules).not.toContain('CMP-01'); expect(rules).not.toContain('CMP-02'); expect(rules).not.toContain('CMP-05')
    expect(rules).toEqual(['CMP-03', 'CMP-04'])
  })
  test('outcome of a report', () => {
    const r = base[0]
    expect(outcome({ ...r, due: '2026-01-10', submittedOn: '2026-01-10' }, now)).toBe('on time')
    expect(outcome({ ...r, due: '2026-01-10', submittedOn: '2026-01-11' }, now)).toBe('late')
    expect(outcome({ ...r, due: '2026-01-10', submittedOn: null }, now)).toBe('overdue')
    expect(outcome({ ...r, due: '2027-01-10', submittedOn: null }, now)).toBe('not yet due')
  })
})

import 'fake-indexeddb/auto'
import { describe, expect, test } from 'vitest'
import { addMonths, monthsOf } from '../src/domain/dates'
import { applyOverrides, check, eurdDlps, generate, inWindow } from '../src/domain/calendar'
import { eurdById } from '../src/domain/eurd'
import { ostrevia, inForce } from '../src/domain/project'
import { gradeM1, m1Key } from '../src/domain/missions'
import { ics } from '../src/domain/ics'
import { emptyState, exportFile, load, parseFile, save } from '../src/domain/store'
import { QUESTIONS } from '../src/domain/learn'

const who = { userId: 'u-test', classId: 'c1' }
const NOW = '2026-12-02'
const p = ostrevia(who)
const exp = generate(p)
const inWin = exp.filter((r) => inWindow(r, p.window))
const find = (type: string, dlp: string) => exp.find((r) => r.type === type && r.dlp === dlp)

describe('dates', () => {
  test('month ends clamp', () => { expect(addMonths('2024-01-31', 1)).toBe('2024-02-29'); expect(addMonths('2023-03-14', 36)).toBe('2026-03-14') })
  test('months of an interval', () => { expect(monthsOf('2026-03-14', '2027-03-13')).toBe(12); expect(monthsOf('2025-12-14', '2026-03-13')).toBe(3) })
})

describe('Ostrevia calendar', () => {
  test('PADER quarterly to 13 March 2026, due 30 days after', () => {
    expect(find('PADER', '2026-03-13')?.due).toBe('2026-04-12')
    expect(exp.filter((r) => r.type === 'PADER').length).toBe(12)
  })
  test('PBRER under the waiver, annual on the IBD cycle, 70 days', () => {
    expect(find('PBRER', '2027-03-13')?.start).toBe('2026-03-14'); expect(find('PBRER', '2027-03-13')?.due).toBe('2027-05-22')
  })
  test('EURD amendment: 1 year until the amendment applies, then 3 years with 90 days', () => {
    const d = eurdDlps(eurdById('lumiravostat')!, '2030-01-01').map((x) => x.dlp)
    expect(d).toEqual(['2024-03-13', '2025-03-13', '2026-03-13', '2029-03-13', '2032-03-13'])
    expect(find('PSUR', '2029-03-13')?.due).toBe(addMonths('2029-03-13', 0).replace('03-13', '06-11'))
  })
  test('India PSUR 6-monthly for 2 years then annual for 2, 30 days', () => {
    const d = exp.filter((r) => r.type === 'IN-PSUR').map((r) => r.dlp)
    expect(d).toEqual(['2024-07-17', '2025-01-17', '2025-07-17', '2026-01-17', '2027-01-17', '2028-01-17'])
    expect(find('IN-PSUR', '2026-01-17')?.due).toBe('2026-02-16')
  })
  test('DSUR on the IBD with the RSI in force at the start, per region', () => {
    const us = find('DSUR', '2027-03-13')!, eu = find('ASR', '2027-03-13')!
    expect(us.due).toBe('2027-05-12'); expect(us.reference?.version).toBe('IB edition 3'); expect(eu.reference?.version).toBe('IB edition 3')
    expect(find('DSUR', '2026-03-13')?.reference?.version).toBe('IB edition 2')
  })
  test('PBRER uses the CCDS in force at the start of the interval, not the newest', () => {
    expect(find('PBRER', '2027-03-13')?.reference?.version).toBe('2.0')
    expect(inForce(p.refs, 'CCDS', 'US', '2026-12-01')?.version).toBe('4.0')
  })
  test('a clean calendar has no high findings', () => {
    expect(check(p, exp, applyOverrides(p, exp, NOW), NOW).filter((f) => f.severity === 'high')).toEqual([])
    expect(inWin.length).toBeGreaterThan(15)
  })
})

describe('rules', () => {
  const run = (o: Record<string, object>, q = p) => { const e = generate(q); return check(q, e, applyOverrides({ ...q, overrides: o }, e, NOW), NOW).map((f) => f.rule) }
  const pb = find('PBRER', '2027-03-13')!.id, ps = find('PSUR', '2026-03-13')!.id, ds = find('DSUR', '2027-03-13')!.id, pd = find('PADER', '2026-03-13')!.id
  test('CAL-01 removed', () => expect(run({ [pb]: { removed: true } })).toContain('CAL-01'))
  test('CAL-02 and CAL-03 moved DLP', () => { const r = run({ [find('PADER', '2025-12-13')!.id]: { dlp: '2025-12-31' } }); expect(r).toContain('CAL-02'); expect(r).toContain('CAL-03') })
  test('CAL-04 wrong due', () => expect(run({ [pb]: { due: '2027-06-11' } })).toContain('CAL-04'))
  test('CAL-06 EU DLP off the EURD entry', () => expect(run({ [ps]: { dlp: '2026-03-31' } })).toContain('CAL-06'))
  test('CAL-08 late submission', () => expect(run({ [ps]: { submittedOn: '2026-06-01' } })).toContain('CAL-08'))
  test('REF-01 newest CCDS used', () => expect(run({ [pb]: { refVersion: '4.0' } })).toContain('REF-01'))
  test('REF-02 wrong RSI', () => expect(run({ [ds]: { refVersion: 'IB edition 4' } })).toContain('REF-02'))
  test('CAL-07 clash is advice only', () => expect(run({})).toContain('CAL-07'))
  test('DLP move: one-time PADER bridges, extend over 3 months is flagged', () => {
    const one = { ...p, us: { ...p.us, waiver: { ...p.us.waiver!, firstDlp: '2027-06-30', gap: 'one-time PADER' as const } } }
    expect(generate(one).find((r) => r.type === 'PADER-1x')).toMatchObject({ start: '2026-03-14', dlp: '2026-06-30' })
    expect(run({}, one)).not.toContain('CAL-03')
    const ext = { ...one, us: { ...one.us, waiver: { ...one.us.waiver, gap: 'extend' as const } } }
    expect(run({}, ext)).toContain('CAL-03')
  })
})

describe('mission M1', () => {
  const key = m1Key()
  test('key: 11 PADERs, 5 EU PSURs (amendment), 4 India PSURs', () => {
    expect(key.filter((r) => r.type === 'PADER').length).toBe(11); expect(key.filter((r) => r.type === 'PSUR').length).toBe(5); expect(key.filter((r) => r.type === 'IN-PSUR').length).toBe(4)
    expect(key.find((r) => r.type === 'PSUR' && r.dlp === '2029-07-09')?.months).toBe(12)
  })
  test('empty fails, key passes, wrong dues lose points', () => {
    expect(gradeM1([]).passed).toBe(false)
    const rows = key.map((r, i) => ({ id: String(i), type: r.type, dlp: r.dlp, due: r.due }))
    expect(gradeM1(rows).percent).toBe(100)
    expect(gradeM1(rows.map((r) => ({ ...r, due: r.dlp }))).percent).toBe(67)
    expect(gradeM1(rows.map((r) => ({ ...r, due: r.dlp }))).hints.length).toBeGreaterThan(0)
  })
})

describe('files', () => {
  test('ICS has one event per report', () => { const t = ics(inWin, 'Ostrevia', '2026-12-02T00:00:00Z'); expect(t.match(/BEGIN:VEVENT/g)?.length).toBe(inWin.length); expect(t).toContain('DTSTART;VALUE=DATE:20270522') })
  test('state round trip', async () => {
    const s = emptyState(who); await save(s); const back = await load(who); expect(back.project.userId).toBe('u-test')
    const again = parseFile(JSON.stringify(exportFile(back)), who); expect(again.project.classId).toBe('c1')
    expect(() => parseFile('{}', who)).toThrow()
  })
  test('quiz answers in range', () => { for (const q of QUESTIONS) expect(q.answer).toBeLessThan(q.options.length) })
})

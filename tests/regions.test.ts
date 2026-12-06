import { describe, expect, test } from 'vitest'
import { ostrevia } from '../src/domain/project'
import { applyOverrides, check, generate } from '../src/domain/calendar'
import { daysBetween } from '../src/domain/dates'

const base = ostrevia({ userId: 'u', classId: null })
const p = { ...base, window: { from: '2024-01-01', to: '2034-12-31' }, more: { jp: { approval: '2024-06-24', reexamYears: 8, anchor: base.dates.ibd }, ca: { firstSale: '2023-09-01', anchor: base.dates.ibd }, br: { approval: '2024-02-01', months: 12, firstDlp: '2024-03-13' } } }
const all = generate(p)
const of = (t: string) => all.filter((r) => r.type === t)

describe('Japan, Canada and Brazil', () => {
  test('nothing changes until a region is switched on', () => {
    expect(generate(base).some((r) => ['JP-PSR', 'CA-ASR', 'BR-RPBR'].includes(r.type))).toBe(false)
  })
  test('Japan: 6-monthly for 2 years from approval on IBD half-years, then annual, to the end of re-examination; 70 days', () => {
    const jp = of('JP-PSR')
    expect(jp[0]).toMatchObject({ start: '2024-06-24', dlp: '2024-09-13', region: 'JP' })
    expect(jp.slice(0, 5).map((r) => r.dlp)).toEqual(['2024-09-13', '2025-03-13', '2025-09-13', '2026-03-13', '2027-03-13'])
    expect(jp.at(-1)!.dlp).toBe('2032-06-23')
    expect(jp.every((r) => daysBetween(r.dlp, r.due) === 70)).toBe(true)
    for (let i = 1; i < jp.length; i++) expect(jp[i].start).toBe(jp[i - 1].dlp.replace(/.*/, (d) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10) }))
  })
  test('Japan: 3 months instead of 70 days when the survey materials are not in Japanese, and CAL-04 agrees', () => {
    const q = { ...p, more: { jp: { ...p.more.jp, foreignData: true } } }
    const jp = generate(q).filter((r) => r.type === 'JP-PSR')
    expect(jp[0]).toMatchObject({ dlp: '2024-09-13', due: '2024-12-13' })
    expect(jp.find((r) => r.dlp === '2025-03-13')!.due).toBe('2025-06-13')
    const f = check(q, generate(q), applyOverrides(q, generate(q), '2024-01-01'), '2024-01-01').filter((x) => x.rule === 'CAL-04')
    expect(f).toEqual([])
    const wrong = check(q, generate(q), applyOverrides({ ...q, overrides: { [jp[0].id]: { due: '2024-11-22' } } }, generate(q), '2024-01-01'), '2024-01-01').find((x) => x.rule === 'CAL-04')!
    expect(wrong.message).toMatch(/3 months \(survey materials not in Japanese\)/)
  })
  test('Canada: yearly from first sale with the DLP on the IBD, 70 days as common practice', () => {
    const ca = of('CA-ASR')
    expect(ca[0]).toMatchObject({ start: '2023-09-01', dlp: '2024-03-13' })
    expect(ca[1]).toMatchObject({ start: '2024-03-14', dlp: '2025-03-13', months: 12 })
    expect(daysBetween(ca[1].dlp, ca[1].due)).toBe(70)
  })
  test('Brazil: on the ANVISA list dates, 70 days for 12 months and 90 for longer', () => {
    const br = of('BR-RPBR')
    expect(br[0]).toMatchObject({ start: '2024-02-01', dlp: '2024-03-13' })
    expect(daysBetween(br[1].dlp, br[1].due)).toBe(70)
    const long = generate({ ...p, more: { br: { approval: '2024-02-01', months: 36, firstDlp: '2024-03-13' } } }).filter((r) => r.type === 'BR-RPBR')
    expect(daysBetween(long[1].dlp, long[1].due)).toBe(90)
  })
  test('the new chains have no gaps and their due dates pass CAL-04', () => {
    const f = check(p, all, applyOverrides(p, all, '2024-01-01'), '2024-01-01').filter((x) => /JP-PSR|CA-ASR|BR-RPBR/.test(x.report ?? ''))
    expect(f.filter((x) => x.severity === 'high')).toEqual([])
  })
})

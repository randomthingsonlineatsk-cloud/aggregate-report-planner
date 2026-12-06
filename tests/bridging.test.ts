import { describe, expect, test } from 'vitest'
import { ostrevia } from '../src/domain/project'
import { generate, type Report } from '../src/domain/calendar'
import { coverage } from '../src/domain/bridging'
import { buildDraft, checkDraft } from '../src/domain/reports'

const who = { userId: 'u', classId: null }
const base = ostrevia(who)
const p = { ...base, more: { jp: { approval: '2024-06-24', reexamYears: 8, anchor: base.dates.ibd }, ca: { firstSale: '2023-09-01', anchor: base.dates.ibd }, br: { approval: '2024-02-01', months: 12, firstDlp: '2024-09-13' } } }
const rs = generate(p)
const cov = coverage(rs)
const fit = (type: string, dlp: string) => cov.find((c) => c.report.type === type && c.report.dlp === dlp)?.fit

describe('bridging and addendum reports', () => {
  test('a regional report locking on a PBRER DLP reuses that PBRER', () => {
    expect(fit('CA-ASR', '2026-03-13')).toBe('reuse')
  })
  test('a regional report with no PBRER on its DLP needs a stand-alone report, and the advice says why', () => {
    const c = cov.find((x) => x.report.type === 'BR-RPBR' && x.report.dlp === '2025-09-13')!
    expect(c.fit).toBe('stand-alone'); expect(c.advice).toMatch(/GVP VII\.B\.3/)
  })
  test('Japan attaches the latest PBRER; India writes its own PSUR', () => {
    expect(cov.filter((c) => c.report.type === 'JP-PSR').every((c) => c.fit === 'attach' || c.fit === 'reuse')).toBe(true)
    expect(cov.filter((c) => c.report.type === 'IN-PSUR').every((c) => c.fit === 'own format')).toBe(true)
  })
  test('Canada can use two consecutive 6-month PBRERs', () => {
    const six: Report[] = [{ ...rs[0], id: 'a', type: 'PSUR', region: 'EU', start: '2030-03-14', dlp: '2030-09-13', months: 6 }, { ...rs[0], id: 'b', type: 'PSUR', region: 'EU', start: '2030-09-14', dlp: '2031-03-13', months: 6 }]
    const ca: Report = { ...rs[0], id: 'c', type: 'CA-ASR', region: 'CA', start: '2030-03-14', dlp: '2031-03-13', months: 12 }
    expect(coverage([...six, ca])[0].fit).toBe('two-six-month')
    expect(coverage([six[1], ca])[0].fit).toBe('stand-alone')
    const year: Report = { ...six[0], id: 'y', start: '2030-03-14', dlp: '2031-03-13', months: 12 }
    expect(coverage([year, ca])[0].fit).toBe('reuse')
  })
  test('an EU PSUR that calls itself an addendum report is flagged (BRG-01); a US PBRER is not', () => {
    const eu = rs.find((r) => r.type === 'PSUR' && r.dlp === '2026-03-13')!
    const d = buildDraft(eu, base, who)
    const bad = { ...d, sections: { ...d.sections, exec: 'This addendum report bridges the previous PSUR to the EU date.' } }
    expect(checkDraft(bad, base).some((f) => f.rule === 'BRG-01')).toBe(true)
    expect(checkDraft(d, base).some((f) => f.rule === 'BRG-01')).toBe(false)
  })
})

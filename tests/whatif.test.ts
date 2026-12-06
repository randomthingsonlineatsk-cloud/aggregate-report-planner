import { describe, expect, test } from 'vitest'
import { ostrevia } from '../src/domain/project'
import { whatIf } from '../src/domain/whatif'
import { eurdById } from '../src/domain/eurd'

const p = ostrevia({ userId: 'u', classId: null })
const now = '2026-12-06'

describe('what if', () => {
  test('no change, no difference', () => {
    const r = whatIf(p, structuredClone(p), now)
    expect(r.changes).toEqual([]); expect(r.newFindings).toEqual([]); expect(r.before).toBe(r.after)
  })
  test('a later India approval moves every India PSUR', () => {
    const r = whatIf(p, { ...p, dates: { ...p.dates, indiaApproval: '2024-06-01' } }, now)
    const india = r.changes.filter((c) => c.type === 'IN-PSUR')
    expect(india.length).toBeGreaterThan(0)
    expect(india.every((c) => c.kind !== 'moved' || c.after!.dlp !== c.before!.dlp)).toBe(true)
  })
  test('a 6-monthly EURD entry adds EU PSURs; adding Japan adds Japanese reports', () => {
    const e = eurdById(p.eurdId)!
    const r = whatIf(p, { ...p, eurdCustom: { ...e, frequencyMonths: 6, amendment: null } }, now)
    expect(r.changes.some((c) => c.type === 'PSUR' && c.kind === 'added')).toBe(true)
    expect(r.after).toBeGreaterThan(r.before)
    const j = whatIf(p, { ...p, more: { jp: { approval: '2025-01-10', reexamYears: 8, anchor: p.dates.ibd } } }, now)
    expect(j.changes.every((c) => c.type === 'JP-PSR' && c.kind === 'added')).toBe(true)
  })
  test('removing the waiver brings the PADERs back and the PBRERs go', () => {
    const r = whatIf(p, { ...p, us: { ...p.us, waiver: null } }, now)
    expect(r.changes.some((c) => c.type === 'PBRER' && c.kind === 'removed')).toBe(true)
    expect(r.changes.some((c) => c.type === 'PADER' && c.kind === 'added')).toBe(true)
  })
})

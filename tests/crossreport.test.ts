import { describe, expect, test } from 'vitest'
import { ostrevia } from '../src/domain/project'
import { generate } from '../src/domain/calendar'
import { buildDraft, fillFacts } from '../src/domain/reports'
import { crossCheck, mentions, openCross } from '../src/domain/crossreport'
import { categoryAt, OSTREVIA_RISKS } from '../src/domain/pbrer'

const who = { userId: 'u', classId: null }
const p = ostrevia(who)
const cal = generate(p)
const pick = (type: string, dlp: string) => fillFacts(buildDraft(cal.find((r) => r.type === type && r.dlp === dlp)!, p, who), p)

describe('cross-report consistency', () => {
  test('a PBRER and a DSUR on the same DLP are compared, and the blinded-trial exposure difference is found', () => {
    const pb = pick('PSUR', '2026-03-13'), ds = pick('DSUR', '2026-03-13')
    const fs = crossCheck([pb, ds], p)
    const xr1 = fs.find((f) => f.rule === 'XR-01')!
    expect(xr1.message).toMatch(/932/); expect(xr1.message).toMatch(/760/); expect(xr1.message).toMatch(/229 in blinded/)
    expect(fs.every((f) => f.rule !== 'XR-04')).toBe(true)
    expect(openCross(fs, { [xr1.key]: 'HRP-301 estimated 3:1 from the randomisation scheme in the PBRER; stated in both' }).length).toBe(fs.length - 1)
  })
  test('a risk named only in one report is found (XR-03)', () => {
    const pb = pick('PSUR', '2026-03-13'), ds = pick('DSUR', '2026-03-13')
    const important = OSTREVIA_RISKS.filter((r) => /important/.test(categoryAt(r, '2026-03-13') ?? ''))
    expect(crossCheck([pb, ds], p).filter((f) => f.rule === 'XR-03').length).toBe(important.length)
    const ds2 = { ...ds, sections: { ...ds.sections, d19: important.filter((r) => r.id !== 'R2').map((r) => r.name).join('; ') + '.' } }
    const left = crossCheck([pb, ds2], p).filter((f) => f.rule === 'XR-03')
    expect(left.length).toBe(1); expect(left[0].message).toMatch(/Venous thromboembolism/)
  })
  test('overlapping reports with different DLPs are only noted (XR-04); separate periods are not compared', () => {
    const pb = pick('PSUR', '2026-03-13'), ds = pick('DSUR', '2026-03-13')
    expect(crossCheck([pb, { ...ds, dlp: '2026-01-31' }], p).map((f) => f.rule)).toEqual(['XR-04'])
    expect(crossCheck([pb, { ...ds, start: '2027-03-14', dlp: '2028-03-13' }], p)).toEqual([])
  })
  test('risk names match on their parts', () => {
    expect(mentions('cases of herpes zoster were reviewed', 'Serious infections, including herpes zoster')).toBe(true)
    expect(mentions('no new findings', 'Malignancy')).toBe(false)
  })
})

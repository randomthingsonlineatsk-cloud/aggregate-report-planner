import { describe, expect, test } from 'vitest'
import { explain, fromFile, isSar, keyClock, keyListing, parsePractice, SAMPLES, scorePractice, tabulate } from '../src/domain/practice'
import { emptyState, parseFile, exportFile } from '../src/domain/store'

const who = { userId: 'u-p', classId: null }
const glv = () => fromFile(SAMPLES[1].file, who)

describe('practice cases', () => {
  test('the two samples load with their studies and a period that holds every case', () => {
    const h = fromFile(SAMPLES[0].file, who), g = glv()
    expect(h.study).toBe('HRP-301'); expect(h.cases.length).toBe(4)
    expect(g.study).toBe('GLV-12-301'); expect(g.cases.length).toBe(7)
    expect(g.cases.every((c) => c.received >= g.start && c.received <= g.dlp)).toBe(true)
    expect(g.userId).toBe('u-p')
  })
  test('related by either assessor is a SAR; unlikely related is not', () => {
    const g = glv()
    const c = g.cases[0]
    expect(isSar({ ...c, causality: 'NOT RELATED', sponsorCausality: 'POSSIBLY RELATED' })).toBe(true)
    expect(isSar({ ...c, causality: 'UNLIKELY RELATED', sponsorCausality: 'NOT RELATED' })).toBe(false)
    expect(isSar({ ...c, causality: 'RELATED', sponsorCausality: 'NOT RELATED' })).toBe(true)
  })
  test('the clock is 7 days for fatal or life-threatening SARs, 15 otherwise, none when not related', () => {
    const c = glv().cases[0]
    expect(keyClock({ ...c, causality: 'RELATED', criteria: ['AESDTH'] })).toBe('7 days')
    expect(keyClock({ ...c, causality: 'RELATED', criteria: ['AESLIFE', 'AESHOSP'] })).toBe('7 days')
    expect(keyClock({ ...c, causality: 'RELATED', sponsorCausality: undefined, criteria: ['AESHOSP'] })).toBe('15 days')
    expect(keyClock({ ...c, causality: 'NOT RELATED', sponsorCausality: 'NOT RELATED', criteria: ['AESDTH'] })).toBe('not a SUSAR')
  })
  test('a SAR outside the period is not in the line listing, and the explanation says why', () => {
    const g = glv(), c = g.cases.find(isSar)!
    expect(keyListing(c, g)).toBe(true)
    const narrow = { start: '2020-01-01', dlp: '2020-12-31' }
    expect(keyListing(c, narrow)).toBe(false)
    expect(explain(c, narrow).listing).toMatch(/outside the period/)
  })
  test('answering with the key scores 100%, and the tabulation counts every case', () => {
    const g = glv()
    const answers = Object.fromEntries(g.cases.map((c) => [c.caseId, { listing: keyListing(c, g), clock: keyClock(c) }]))
    expect(scorePractice({ ...g, answers }).percent).toBe(100)
    expect(scorePractice(g).right).toBe(0)
    expect(tabulate(g).reduce((n, r) => n + r.cases, 0)).toBe(7)
  })
  test('other files are refused; the full E2B-shaped export from PV Detective is accepted', () => {
    expect(() => parsePractice('{"format":"x"}', who)).toThrow(/not a safety cases file/)
    expect(() => parsePractice('nope', who)).toThrow(/not JSON/)
    const full = { format: 'csr-studio/safety-cases', study: 'HRP-301', cases: [{ caseId: 'A1', term: 'Rash', received: '2026-05-01', causality: 'RELATED', criteria: ['AESHOSP'], e2b: { 'H.1 case narrative': 'A narrative.' } }] }
    const p = parsePractice(JSON.stringify(full), who)
    expect(p.cases[0].narrative).toBe('A narrative.')
  })
  test('the practice set travels in the project file', () => {
    const s = { ...emptyState(who), practice: glv() }
    const back = parseFile(JSON.stringify(exportFile(s)), who)
    expect(back.practice?.cases.length).toBe(7)
    expect(parseFile(JSON.stringify(exportFile(emptyState(who))), who).practice).toBeNull()
  })
})

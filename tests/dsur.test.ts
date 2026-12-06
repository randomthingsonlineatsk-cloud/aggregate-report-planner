import 'fake-indexeddb/auto'
import { describe, expect, test } from 'vitest'
import { glyvantra, ostrevia } from '../src/domain/project'
import { generate } from '../src/domain/calendar'
import { buildDraft, checkDraft, draftKey, fillFacts, rebuild, sourceFacts } from '../src/domain/reports'
import { D1, d1Draft, gradeD1 } from '../src/domain/missions'
import { devCases, dropouts, trials } from '../src/domain/devdata'
import { emptyState, projectOf, switchProduct } from '../src/domain/store'

const who = { userId: 'u-test', classId: 'c1' }
const g = glyvantra(who)
const cal = generate(g)
const dsur = cal.find((r) => r.type === 'DSUR' && r.dlp === '2026-10-31')!, asr = cal.find((r) => r.type === 'ASR' && r.dlp === '2026-10-31')!
const rules = (d: ReturnType<typeof buildDraft>, p = g) => checkDraft(d, p).map((f) => f.rule)

describe('Glyvantra development data', () => {
  test('GLV-12-301 comes from the SDTM data: 119 adverse events, 7 serious, 1 death, 3 dropouts for adverse events', () => {
    expect(devCases('glyvantra', '2026-12-31').filter((c) => c.study === 'GLV-12-301').length).toBe(119)
    expect(devCases('glyvantra', '2026-10-31').filter((c) => c.study === 'GLV-12-301' && c.serious).length).toBe(7)
    expect(dropouts('glyvantra', '2025-11-01', '2026-10-31').map((d) => d.subject)).toEqual(['GLV-12-301-101-008', 'GLV-12-301-104-014', 'GLV-12-301-105-015'])
    expect(trials('glyvantra', '2026-10-31').find((t) => t.id === 'GLV-12-301')).toMatchObject({ status: 'ongoing', blindedNow: true, enrolled: 80 })
  })
  test('blinded at the DLP: the arm is hidden', () => { expect(new Set(devCases('glyvantra', '2026-10-31').filter((c) => c.study === 'GLV-12-301').map((c) => c.arm))).toEqual(new Set(['Blinded'])) })
})

describe('Glyvantra DSUR', () => {
  test('calendar: DSUR and EU annual safety report on the DIBD, due 30 December 2026, RSI by region', () => {
    expect(dsur.due).toBe('2026-12-30'); expect(dsur.reference?.version).toBe('IB edition 3'); expect(asr.reference?.version).toBe('IB edition 2')
    expect(draftKey(g, dsur)).toBe(draftKey(g, asr)); expect(draftKey(g, dsur)).toBe('GLV-12:DSUR-2026-10-31')
  })
  test('source figures', () => {
    expect(sourceFacts('DSUR', dsur.start, dsur.dlp, g)).toEqual({ trialsOngoing: 1, trialsCompleted: 0, subjectsDrug: 210, subjectsBlinded: 80, saesInterval: 7, sarsInterval: 1, deathsInterval: 1, dropoutsAe: 3, susarsEu: 1, indSafetyReports: 0 })
  })
  const d = fillFacts(buildDraft(dsur, g, who), g)
  test('both regional parts and the RSI in effect at the start in each region', () => {
    expect(Object.keys(d.sections)).toEqual(expect.arrayContaining(['d16us', 'd16eu'])); expect(d.ds?.rsi).toEqual({ US: 'IB edition 3', EU: 'IB edition 2' })
    expect(rules(d)).not.toContain('REF-02')
  })
  test('REF-02: the newer edition in the EU is wrong', () => { const x = structuredClone(d); x.ds!.rsi.EU = 'IB edition 3'; expect(rules(x)).toContain('REF-02') })
  test('CON-06: the US part needs the deaths; the EU part the SUSARs', () => {
    const x = structuredClone(d); x.sections.d16us = x.sections.d16us.replace('{{table:deaths}}', ''); expect(rules(x)).toContain('CON-06')
    const y = structuredClone(d); y.sections.d16eu = 'Nothing to add for the EU.'; expect(rules(y)).toContain('CON-06')
  })
  test('NUM-04: the list of deaths and the text', () => {
    const x = structuredClone(d); x.ds!.deaths = []; expect(rules(x)).toContain('NUM-04')
    const y = structuredClone(d); y.sections.d18 = 'Two deaths. In all 3 subjects died.'; expect(rules(y)).toContain('NUM-04')
  })
})

describe('mission D1', () => {
  test('the planted draft scores 0 of 15 and the fixed one 15 of 15 with no findings', () => {
    const bad = d1Draft(g, who)
    expect(gradeD1(bad, g)).toMatchObject({ score: 0, max: 15, passed: false })
    let fixed = rebuild(fillFacts(bad, g), g)
    fixed = { ...fixed, sections: { ...fixed.sections, exec: fixed.sections.exec.replace(' There were 37 hypoglycaemia episodes.', ''), d18: fixed.sections.d18.replace('In all, 2 subjects died in the programme.', 'In all, 1 subject died in the programme.') } }
    expect(gradeD1(fixed, g).score).toBe(15)
    expect(checkDraft(fixed, g)).toEqual([])
    expect(D1.dlp).toBe(dsur.dlp)
  })
})

describe('Ostrevia DSUR and products', () => {
  test('Ostrevia DSUR builds from the HRP programme', () => {
    const o = ostrevia(who), c = generate(o).find((r) => r.type === 'DSUR' && r.dlp === '2026-03-13')!
    const x = fillFacts(buildDraft(c, o, who), o)
    expect(x.ds?.rsi).toEqual({ US: 'IB edition 2', EU: 'IB edition 2' })
    expect(checkDraft(x, o).filter((f) => f.rule.startsWith('NUM'))).toEqual([])
  })
  test('switching products keeps both projects', () => {
    let s = emptyState(who)
    s = { ...s, project: { ...s.project, product: { ...s.project.product, indication: 'edited' } } }
    s = switchProduct(s, 'GLV-12', who); expect(s.project.product.brand).toBe('Glyvantra')
    expect(projectOf(s, 'HRP-4417', who).product.indication).toBe('edited')
    s = switchProduct(s, 'HRP-4417', who); expect(s.project.product.indication).toBe('edited'); expect(s.projects['GLV-12'].product.brand).toBe('Glyvantra')
  })
})

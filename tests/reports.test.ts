import { describe, expect, test } from 'vitest'
import { ostrevia } from '../src/domain/project'
import { calFor, gradeP1, gradeP2, P1, p2Draft } from '../src/domain/missions'
import { buildDraft, checkDraft, documentHtml, fillFacts, rebuild, sourceFacts } from '../src/domain/reports'
import { exposure, isAlert, ostreviaCases, tabulate, DDD_MG, finishExposure } from '../src/domain/safety'

const who = { userId: 'u-test', classId: 'c1' }
const p = ostrevia(who)
const pader = calFor(p, 'PADER', P1.dlp)
const rules = (d: ReturnType<typeof buildDraft>) => checkDraft(d, p).map((f) => f.rule)

describe('safety data', () => {
  test('same post-marketing cases as the Signal Detection Lab, plus the HRP-301 SAEs', () => {
    expect(ostreviaCases().length).toBe(801)
    expect(ostreviaCases().filter((c) => c.source === 'study').map((c) => c.id)).toContain('HRP-2026-00141')
  })
  test('15-day Alert: serious and not in the US label in force at receipt', () => {
    const pe = ostreviaCases().find((c) => c.pt === 'Pulmonary embolism' && c.serious && c.source === 'spontaneous')!
    expect(isAlert(p.refs, pe)).toBe(true)
    const zoster = ostreviaCases().find((c) => c.pt === 'Herpes zoster' && c.serious && c.source === 'spontaneous')!
    expect(isAlert(p.refs, zoster)).toBe(false)
  })
  test('tabulation: interval + previous cumulative = cumulative, totals add up', () => {
    const prev = tabulate('2025-12-14', '2025-12-13', p.dates.ibd), t = tabulate('2025-12-14', '2026-03-13', p.dates.ibd)
    for (const r of t.rows) { const q = prev.rows.find((x) => x.pt === r.pt); expect(r.cumS).toBe((q?.cumS ?? 0) + r.intS) }
    expect(t.rows.reduce((s, r) => s + r.intS + r.intN, 0)).toBe(t.total.intS + t.total.intN)
  })
  test('exposure: units × strength ÷ DDD ÷ 365.25', () => {
    const e = exposure('2026-01-01', '2026-03-31', ['US'])
    const pd = e.lines.reduce((s, l) => s + (l.units * l.strengthMg) / DDD_MG, 0)
    expect(e.patientYears).toBe(Math.round(pd / 365.25))
    expect(finishExposure({ ...e, ddd: 10 }).patientYears).toBeGreaterThan(e.patientYears)
  })
})

describe('PADER', () => {
  const d = fillFacts(buildDraft(pader, p, who), p)
  test('a filled draft only lacks section 3', () => { expect(rules(d)).toEqual(['CON-01']) })
  test('NUM-07: the index misses or repeats a report', () => {
    expect(rules({ ...d, index: d.index.slice(1) })).toContain('NUM-07')
    expect(rules({ ...d, index: [...d.index, d.index[0]] })).toContain('NUM-07')
  })
  test('NUM-04 and NUM-02 in the text', () => {
    expect(rules({ ...d, sections: { ...d.sections, alerts: d.sections.alerts + '\n\nThree cases: 3 fatal.' } })).toContain('NUM-04')
    expect(rules({ ...d, sections: { ...d.sections, alerts: d.sections.alerts + '\n\nAbout 99 patient-years.' } })).toContain('NUM-02')
  })
  test('NUM-05: a summary number with no support', () => {
    expect(rules({ ...d, sections: { ...d.sections, narrative: d.sections.narrative + '\n\nWe reviewed 777 reports.' } })).toContain('NUM-05')
  })
  test('mission P1 scoring', () => {
    expect(gradeP1(undefined, p).passed).toBe(false)
    const done = { ...d, sections: { ...d.sections,
      narrative: d.sections.narrative.replace(/\[Your analysis[^\]]*\]/, 'Reporting stayed close to the earlier quarters. Upper respiratory tract infection and acne remain the most reported reactions and are listed. The serious unlisted reports are mostly pulmonary embolism and heart muscle infarction; the infarction reports are being evaluated as a signal in the Signal Detection Lab and will be discussed in the next periodic report. Nothing else stands out, and no change to the labeling is proposed on the basis of this quarter alone, although the cardiovascular cases will be followed closely in the next interval.'),
      actions: 'The US labeling was revised on 12 February 2026 (February 2026 revision) to add pneumonia, cellulitis and anaemia, following CCDS 2.0. No other action was taken.' } }
    const g = gradeP1(done, p)
    expect(g.checks.filter((c) => !c.ok)).toEqual([]); expect(g.passed).toBe(true)
  })
  test('Word export carries the footer and the tables', () => { const h = documentHtml(d, p); expect(h).toContain('Khan Gulrez Shagufa Fazal Ahmed'); expect(h).toContain('<table') })
})

describe('India PSUR and mission P2', () => {
  const d2 = p2Draft(p, who)
  test('the planted draft scores 0 and trips each rule', () => {
    expect(gradeP2(d2, p).score).toBe(0)
    for (const r of ['NUM-01', 'NUM-02', 'NUM-03', 'NUM-04', 'NUM-05', 'NUM-06', 'CON-01', 'CON-02']) expect(rules(d2)).toContain(r)
  })
  test('fixing every error passes', () => {
    const src = sourceFacts('IN-PSUR', d2.start, d2.dlp, p)
    const fixed = rebuild({ ...d2, dictionary: 'SMD 1.1', facts: { ...d2.facts, fatalInterval: src.fatalInterval },
      sections: { ...d2.sections, rsi: 'The package insert was not changed during the period; version 1.0 remained in force.', evaluation: d2.sections.evaluation.replace(/about [\d,]+ patient-years/, 'about {{patientYears}} patient-years'), conclusion: 'The benefit-risk balance of Ostrevia remains favourable, based on {{casesInterval}} reports reviewed. No change to the package insert is proposed.' } }, p)
    expect(checkDraft(fixed, p)).toEqual([])
    expect(gradeP2(fixed, p).percent).toBe(100)
  })
})

import { describe, expect, test } from 'vitest'
import { ostrevia } from '../src/domain/project'
import { calFor, gradeP1, gradeP2, P1, p2Draft } from '../src/domain/missions'
import { buildDraft, canFinalise, checkDraft, documentHtml, fillFacts, promptsLeft, rebuild, sourceFacts } from '../src/domain/reports'
import { exposure, isAlert, ostreviaCases, tabulate, DDD_MG, finishExposure, dataEnd, FROZEN_END, sales, setToday } from '../src/domain/safety'
import { extensionQuarter, extensionQuarters } from '../src/domain/pvdb'

const who = { userId: 'u-test', classId: 'c1' }
const p = ostrevia(who)
const pader = calFor(p, 'PADER', P1.dlp)
const rules = (d: ReturnType<typeof buildDraft>) => checkDraft(d, p).map((f) => f.rule)

describe('safety data', () => {
  test('same post-marketing cases as the Signal Detection Lab, plus the HRP-301 SAEs', () => {
    expect(ostreviaCases(FROZEN_END).length).toBe(800)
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

describe('automatic extension', () => {
  test('the data end is the last day of the previous month, never before the fixed end', () => {
    expect(dataEnd('2026-12-02')).toBe('2026-11-30'); expect(dataEnd('2027-03-01')).toBe('2027-02-28'); expect(dataEnd('2026-08-15')).toBe(FROZEN_END)
  })
  test('the fixed cases never change; a later end only adds cases', () => {
    const a = ostreviaCases('2026-11-30'), b = ostreviaCases('2027-06-30')
    expect(a.filter((c) => c.received <= FROZEN_END).map((c) => c.id)).toEqual(ostreviaCases(FROZEN_END).map((c) => c.id))
    expect(b.filter((c) => c.received <= '2026-11-30').map((c) => c.id)).toEqual(a.map((c) => c.id))
    expect(b.length).toBeGreaterThan(a.length)
    expect(b.some((c) => c.id === 'HRP-2026-00900')).toBe(true)
  })
  test('a quarter is the same every time and IDs never clash', () => {
    const q = extensionQuarters('2027-01-15')
    expect(q.map((x) => x.id)).toEqual(['2026-Q4', '2027-Q1'])
    expect(extensionQuarter('ostrevia', q[0]).map((c) => c.id)).toEqual(extensionQuarter('ostrevia', { ...q[0] }).map((c) => c.id))
    const ids = ostreviaCases('2028-12-31').map((c) => c.id); expect(new Set(ids).size).toBe(ids.length)
  })
  test('sales extend with the data and leave earlier quarters alone', () => {
    const a = sales('2026-09-30'), b = sales('2027-06-30')
    expect(b.slice(0, a.length)).toEqual(a); expect(b.some((s) => s.quarter === '2027-Q2')).toBe(true)
  })
  test('a report becomes writable once its month has ended', () => {
    setToday('2027-02-03'); expect(dataEnd()).toBe('2027-01-31'); setToday(null)
  })
})

describe('PADER', () => {
  const d = fillFacts(buildDraft(pader, p, who), p)
  test('a filled draft still lacks section 3 and the analyses', () => { expect([...new Set(rules(d))]).toEqual(['CON-01']); expect(checkDraft(d, p).map((f) => f.section).sort()).toEqual(['actions', 'alerts', 'narrative']) })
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
      alerts: d.sections.alerts.replace(/\[Your analysis[^\]]*\]/, 'The seven alerts were serious unlisted events, mostly pulmonary embolism, which is under evaluation as a signal.'),
      actions: 'The US labeling was revised on 12 February 2026 (February 2026 revision) to add pneumonia, cellulitis and anaemia, following CCDS 2.0. No other action was taken.' } }
    const g = gradeP1(done, p)
    expect(g.checks.filter((c) => !c.ok)).toEqual([]); expect(g.passed).toBe(true)
  })
  test('prompts left block sign-off and cost P1 points', () => {
    expect(promptsLeft(d).map((s) => s.id)).toEqual(['narrative', 'alerts'])
    expect(canFinalise(d, p)).toBe(false)
    const half = { ...d, sections: { ...d.sections, narrative: d.sections.narrative.replace(/\[Your analysis[^\]]*\]/, 'Reporting stayed close to earlier quarters, with pulmonary embolism the main serious unlisted event; it is being evaluated as a signal and will be followed in the next report, together with the infarction reports received since October, which are also being evaluated now and will be presented with their analysis once the evaluation concludes in the coming months. No other event stands out, and acne and upper respiratory tract infection remain the most reported listed reactions this quarter.'), actions: 'The US labeling was revised on 12 February 2026 (February 2026 revision). No other action.' } }
    const g = gradeP1(half, p)
    expect(g.checks.find((c) => c.label.startsWith('Section 1'))?.ok).toBe(true)
    expect(g.checks.find((c) => c.label.startsWith('Section 2'))?.ok).toBe(false)
    expect(checkDraft(half, p).filter((f) => f.rule === 'CON-01').map((f) => f.section)).toEqual(['alerts'])
  })
  test('CON-01: "None." only where nothing happening is an answer; placeholders and fragments never count', () => {
    const msg = (id: string, text: string) => checkDraft({ ...d, sections: { ...d.sections, [id]: text } }, p).filter((f) => f.rule === 'CON-01' && f.section === id).map((f) => f.message)
    expect(msg('actions', 'None.')).toEqual([])
    expect(msg('actions', 'Not applicable.')).toEqual([])
    expect(msg('narrative', 'None.')[0]).toMatch(/cannot be answered/)
    expect(msg('actions', 'TBD')[0]).toMatch(/placeholder/)
    expect(msg('actions', 'see above')[0]).toMatch(/too short/)
    expect(msg('actions', '...')[0]).toMatch(/placeholder/)
    expect(msg('actions', '')[0]).toMatch(/empty/)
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

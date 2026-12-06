import { describe, expect, test } from 'vitest'
import { ostrevia } from '../src/domain/project'
import { generate } from '../src/domain/calendar'
import { buildDraft, checkDraft, fillFacts, sourceFacts, type Draft } from '../src/domain/reports'
import { EVIDENCE, parseSignalsFile, rsiChangeFile, signalsIn, OSTREVIA_RISKS, OSTREVIA_SIGNALS, studyExposure } from '../src/domain/pbrer'
import { B2, B2_DATES, b2Requests, emptyB2, gradeB1, gradeB2 } from '../src/domain/missions'
import { addDays } from '../src/domain/dates'

const who = { userId: 'u-test', classId: 'c1' }
const p = ostrevia(who)
const cal = generate(p).find((r) => r.type === 'PSUR' && r.dlp === '2026-03-13')!
const base = fillFacts(buildDraft(cal, p, who), p)
const rules = (d: Draft) => checkDraft(d, p).map((f) => f.rule)
const strip = (t: string) => t.replace(/\[[^\]]*\]/g, '').trim()

function complete(): Draft {
  const d = structuredClone(base)
  const fill = (id: string, text: string) => { d.sections[id] = (strip(d.sections[id]) ? d.sections[id].replace(/\[[^\]]*\]/g, '').trim() + '\n\n' : '') + text }
  d.sections.exec = d.sections.exec.replace(/\[[^\]]*\]/, 'Venous thromboembolism became an important identified risk; a CCDS warning is proposed. The benefit-risk balance remains favourable.')
  for (const id of ['s3', 's7', 's8', 's9', 's10', 's12', 's13', 's14']) d.sections[id] = 'Nothing new of safety relevance in the interval for this section.'
  d.sections.s16 = d.sections.s16.replace(/\[[^\]]*\]/g, 'Signal SIG-OST-VTE (pulmonary embolism) closed on 20 February 2026: venous thromboembolism is now an important identified risk.')
  d.sections.s17 = d.sections.s17.replace(/\[[^\]]*\]/g, 'No new efficacy data; the benefit is as at approval.')
  d.sections.s18 = '18.1 Benefit-risk context: chronic hand eczema is a disabling disease with a high burden and unmet need when a topical corticosteroid fails; alternatives are alitretinoin and phototherapy.\n\n18.2 Benefit-risk analysis evaluation ({{brMethod}}):\n\n{{table:effects}}\n\nThe IGA-CHE response at week 16 outweighs venous thromboembolism, which is rare and can be managed by a warning. The balance remains favourable.'
  d.sections.s19 = 'The balance remains favourable. A CCDS warning on venous thromboembolism is proposed and the RMP is updated.'
  d.sections.eu = 'Proposed product information: a 4.4 warning on venous thromboembolism.\n\nSummary of ongoing safety concerns (RMP):\n\n{{table:rmp}}\n\nNo other regional information.'
  void fill
  const ev = (id: string) => { const e = EVIDENCE.find((v) => v.id === id)!; return { id, evidenceId: id, kind: e.kind, effect: e.effect, value: e.value, uncertainty: 'Trial populations differ from practice.', importance: 'high' as const } }
  d.pb!.br = { method: 'EMA effects table', effects: [ev('F1'), ev('F2'), ev('U1'), ev('U3')] }
  d.pb!.rmp = { R2: { safetySpec: true, pvPlan: true, measures: 'SmPC 4.4 warning and 4.8; package leaflet.', regulatorAction: 'RMP update submitted with the PSUR' } }
  d.pb!.handoffs = { labelling: '2026-04-01', rsi: '2026-04-01' }
  return d
}

describe('PBRER draft', () => {
  test('built from the EU PSUR with the EU appendix, CCDS 1.0 and the interval signals', () => {
    expect(base.type).toBe('PBRER'); expect(base.pb?.region).toBe('EU'); expect(base.pb?.refVersion).toBe('1.0')
    expect(Object.keys(base.sections)).toContain('eu'); expect(Object.keys(base.sections)).not.toContain('us')
    expect(base.pb?.signals.map((s) => s.id)).toEqual(['SIG-OST-NEU', 'SIG-OST-VTE'])
  })
  test('the US PBRER carries the US section', () => {
    const us = buildDraft(generate(p).find((r) => r.type === 'PBRER' && r.dlp === '2027-03-13')!, p, who)
    expect(Object.keys(us.sections)).toContain('us'); expect(us.pb?.refVersion).toBe('2.0')
  })
  test('a fresh draft trips CON-03, CON-04 and CON-05', () => { const r = rules(base); for (const x of ['CON-01', 'CON-03', 'CON-04', 'CON-05']) expect(r).toContain(x) })
  test('a complete draft is clean', () => { expect(checkDraft(complete(), p)).toEqual([]) })
  test('REF-01: the newest CCDS is wrong', () => { const d = complete(); d.pb!.refVersion = '2.0'; expect(rules(d)).toContain('REF-01') })
  test('REF-03: section 4 must describe CCDS 2.0', () => { const d = complete(); d.sections.s4 = 'The reference is CCDS 1.0.'; expect(rules(d)).toContain('REF-03') })
  test('CON-03: the RMP checklist and section 16', () => {
    const a = complete(); a.pb!.rmp = {}; expect(rules(a)).toContain('CON-03')
    const b = complete(); b.sections.s16 = 'Nothing to add.'; expect(rules(b)).toContain('CON-03')
  })
  test('CON-04: method and named effects', () => {
    const a = complete(); a.pb!.br.method = ''; expect(rules(a)).toContain('CON-04')
    const b = complete(); b.sections.s18 = b.sections.s18.replace(/The IGA-CHE[^]*$/, 'Overall the product is good.'); expect(rules(b)).toContain('CON-04')
  })
  test('CON-05: the hand-offs', () => { const a = complete(); a.pb!.handoffs = {}; expect(rules(a)).toContain('CON-05') })
  test('mission B1 passes on the complete draft and fails on a fresh one', () => {
    expect(gradeB1(complete(), p).percent).toBe(100); expect(gradeB1(base, p).passed).toBe(false)
    const d = complete(); d.pb!.br.effects[2].value = '1.5 vs 1.0 per 100 patient-years'; expect(gradeB1(d, p).percent).toBeLessThan(100)
  })
})

describe('signals and trial data', () => {
  test('a Signal Detection Lab file imports; later signals stay out of the interval', () => {
    const file = { format: 'signal-lab/signals', schema: 1, product: { inn: 'lumiravostat' }, dictionary: 'SMD 1.1', signals: [
      { id: 'SIG-OST-HEARTMUSCLE-20261202', term: 'Heart muscle infarction', source: 'disproportionality', detectedOn: '2026-12-02', status: 'closed', validation: { decision: 'validated', reasons: ['not listed'], date: '2026-12-02', note: '' }, priority: 'high', outcome: 'important potential risk', evaluation: '15 cases, 2 fatal.', actions: ['update the RMP'], closedOn: '2026-12-02' },
    ] }
    const { signals, warnings } = parseSignalsFile(JSON.stringify(file), p)
    expect(warnings).toEqual([]); expect(signals[0].outcome).toBe('important potential risk')
    expect(signalsIn(signals, '2025-03-14', '2026-03-13')).toEqual([])
    expect(signalsIn(signals, '2026-03-14', '2027-03-13').length).toBe(1)
    expect(() => parseSignalsFile('{"format":"x"}', p)).toThrow()
  })
  test('the case IDs a signal lists are confirmed in this database (the two apps share it)', () => {
    const ids = ['OST-2023-00021', 'OST-2023-00033', 'OST-2023-00083', 'OST-2024-00220', 'OST-2025-00310', 'OST-2025-00340', 'OST-2025-00364', 'OST-2025-00443', 'OST-2025-00494', 'OST-2026-00590']
    const file = (cases: string[]) => JSON.stringify({ format: 'signal-lab/signals', schema: 1, product: { inn: 'lumiravostat' }, dictionary: 'SMD 1.1', signals: [{ id: 'S1', term: 'Pulmonary embolism', source: 'case review', detectedOn: '2025-09-18', status: 'closed', validation: { decision: 'validated', reasons: [], date: '2025-10-02', note: '' }, outcome: 'important identified risk', evaluation: 'x', actions: [], closedOn: '2026-02-20', cases }] })
    const ok = parseSignalsFile(file(ids), p)
    expect(ok.signals[0].casesFound).toBe(10); expect(ok.warnings).toEqual([])
    const bad = parseSignalsFile(file([...ids, 'OST-2099-99999']), p)
    expect(bad.signals[0].casesFound).toBe(10); expect(bad.warnings[0]).toMatch(/1 of its 11 case/)
  })
  test('trial exposure grows with the DLP and the RSI change file carries the learner', () => {
    expect(studyExposure('2027-03-13').reduce((s, r) => s + r.lumiravostat, 0)).toBeGreaterThan(studyExposure('2026-03-13').reduce((s, r) => s + r.lumiravostat, 0))
    expect(rsiChangeFile(p, OSTREVIA_RISKS[1], '2026-03-13', who)).toMatchObject({ format: 'aggregate/rsi-change', userId: 'u-test', classId: 'c1' })
    expect(OSTREVIA_SIGNALS.find((s) => s.id === 'SIG-OST-VTE')?.closedOn).toBe(OSTREVIA_RISKS[1].history[1].from)
  })
})

describe('mission B2', () => {
  test('timetable, answers and next DLP', () => {
    expect(gradeB2(emptyB2(), p).passed).toBe(false)
    const a = { ...emptyB2(), dates: Object.fromEntries(B2_DATES.map((d) => [d.key, addDays(B2.start, d.days)])), answers: Object.fromEntries(b2Requests(p).map((q) => [q.id, q.answer])), outcome: 0, implement: 0, nextDlp: '2029-03-13' }
    expect(a.dates.d120).toBe('2026-09-29'); expect(a.dates.ec).toBe('2026-12-19')
    expect(gradeB2(a, p).percent).toBe(100)
    expect(b2Requests(p)[1].text).toContain(sourceFacts('PBRER', '2025-03-14', '2026-03-13', p).patientYears.toLocaleString('en-GB'))
  })
})

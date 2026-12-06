import { describe, expect, test } from 'vitest'
import { glyvantra, ostrevia } from '../src/domain/project'
import { generate } from '../src/domain/calendar'
import { buildDraft, fillFacts, rebuild } from '../src/domain/reports'
import { d1Draft } from '../src/domain/missions'
import { diffWords, reopen, reviewOf, saveVersion, sendForReview, signOff, signoffBlocks, withReview } from '../src/domain/review'

const who = { userId: 'u-test', classId: 'c1' }
const g = glyvantra(who)
function clean() {
  const bad = d1Draft(g, who)
  const f = rebuild(fillFacts(bad, g), g)
  return { ...f, sections: { ...f.sections, exec: f.sections.exec.replace(' There were 37 hypoglycaemia episodes.', ''), d18: f.sections.d18.replace('In all, 2 subjects died in the programme.', 'In all, 1 subject died in the programme.') } }
}
const msgs = (d: ReturnType<typeof clean>, p = g) => signoffBlocks(d, p).map((b) => b.message)

describe('REV-01', () => {
  test('a clean report still needs names, a review round and a reviewer who is not the author', () => {
    let d = clean()
    expect(msgs(d).join(' ')).toMatch(/Name the author/)
    d = withReview(d, { ...reviewOf(d), author: 'A. Rao', reviewer: 'a. rao' })
    expect(msgs(d).join(' ')).toMatch(/must not be the author/)
    expect(msgs(d).join(' ')).toMatch(/Send the report for review/)
    d = sendForReview(withReview(d, { ...reviewOf(d), reviewer: 'M. Iyer' }))
    expect(reviewOf(d).versions.length).toBe(1)
    expect(signoffBlocks(d, g)).toEqual([])
  })
  test('open comments and unexplained medium findings block sign-off; sign-off locks and records the version', () => {
    let d = sendForReview(withReview(clean(), { ...reviewOf(clean()), author: 'A. Rao', reviewer: 'M. Iyer' }))
    d = withReview(d, { ...reviewOf(d), comments: [{ id: 'c1', section: 'd18', by: 'M. Iyer', text: 'Name the cause of death.', created: '', resolved: false, reply: '' }] })
    expect(msgs(d).join(' ')).toMatch(/comment/)
    d = withReview(d, { ...reviewOf(d), comments: reviewOf(d).comments.map((c) => ({ ...c, resolved: true, reply: 'Done.' })) })
    const med = { ...d, ds: { ...d.ds!, rsi: d.ds!.rsi }, sections: { ...d.sections, d4: 'The RSI is IB edition 3 in the US and IB edition 2 in the EU.' } }
    expect(msgs(med).join(' ')).toMatch(/medium finding/)
    const s = signOff(d, g, '2026-12-20')
    expect(s.status).toBe('final'); expect(reviewOf(s).signoff).toMatchObject({ by: 'M. Iyer', role: 'Medical reviewer', date: '2026-12-20', version: 2 })
    expect(reopen(s).status).toBe('draft')
    expect(() => signOff(withReview(clean(), reviewOf(clean())), g)).toThrow()
  })
  test('an EU PSUR is signed off by the EU QPPV', () => {
    const o = ostrevia(who), c = generate(o).find((r) => r.type === 'PSUR' && r.dlp === '2026-03-13')!
    const d = withReview(buildDraft(c, o, who), { ...reviewOf(buildDraft(c, o, who)), author: 'A', reviewer: 'B', role: 'Medical reviewer' })
    expect(signoffBlocks(d, o).map((b) => b.message).join(' ')).toMatch(/EU QPPV/)
    expect(signoffBlocks(withReview(d, { ...reviewOf(d), role: 'EU QPPV' }), o).map((b) => b.message).join(' ')).not.toMatch(/EU QPPV/)
  })
  test('versions and word differences', () => {
    const d = saveVersion(clean(), 'A', 'first')
    expect(reviewOf(d).versions[0]).toMatchObject({ n: 1, note: 'first' })
    expect(diffWords('one two three', 'one 2 three')).toEqual([['=', 'one '], ['-', 'two'], ['+', '2'], ['=', ' three']])
  })
})

import { certificate, passportRecord, reportFile, hash, sealOf } from '../src/domain/certificate'
import { QUESTIONS } from '../src/domain/learn'
describe('certificate and report file', () => {
  test('eligible only with every mission, quiz, a signed report and a name; code recomputes as the passport does', () => {
    const quiz = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.answer]))
    const all = ['M1', 'P1', 'P2', 'B1', 'B2', 'D1']
    expect(certificate(all.slice(1), quiz, 1, { name: 'Khan', userId: 'u1' }).eligible).toBe(false)
    expect(certificate(all, quiz, 0, { name: 'Khan', userId: 'u1' }).eligible).toBe(false)
    const c = certificate(all, quiz, 1, { name: 'Khan', userId: 'u1' })
    expect(c.eligible).toBe(true)
    const h = hash(c.basis).slice(-10).toUpperCase(); expect(c.code).toBe(`ARP-${h.slice(0, 5)}-${h.slice(5)}`)
    const rec = passportRecord(c, { name: 'Khan', userId: 'u1', classId: null })
    expect(rec.seal).toBe(sealOf(rec)); expect(rec.basis.startsWith('khan|')).toBe(true); expect(rec.basis.endsWith('|u1')).toBe(true)
  })
  test('the report file carries the place in the eCTD, the review and a seal', () => {
    const d = signOff(sendForReview(withReview(clean(), { ...reviewOf(clean()), author: 'A. Rao', reviewer: 'M. Iyer' })), g, '2026-12-20')
    const f = reportFile(d, g)
    expect(f).toMatchObject({ format: 'aggregate-planner/report', report: { type: 'DSUR', dataLockPoint: '2026-10-31' }, ectd: { node: '1.13.15', submissionType: 'annual-report' }, review: { stage: 'signed off' }, findings: { high: 0 } })
    expect(f.seal).toBe(sealOf(f))
  })
})

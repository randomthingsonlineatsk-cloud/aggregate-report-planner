import { describe, expect, test } from 'vitest'
import { glyvantra } from '../src/domain/project'
import { applyOverrides, generate } from '../src/domain/calendar'
import { fillFacts, rebuild, type Draft } from '../src/domain/reports'
import { d1Draft } from '../src/domain/missions'
import { auditOf, record } from '../src/domain/audit'
import { reviewOf, sendForReview, signOff, withReview } from '../src/domain/review'
import { makeSignature } from '../src/domain/signatures'
import { buildInspection, inspectionResult } from '../src/domain/inspection'

const now = '2026-12-06', who = { userId: 'u', classId: null }
const g = glyvantra(who)
const rs = applyOverrides(g, generate(g), now)
function clean(): Draft {
  const f = rebuild(fillFacts(d1Draft(g, who), g), g)
  return { ...f, sections: { ...f.sections, exec: f.sections.exec.replace(' There were 37 hypoglycaemia episodes.', ''), d18: f.sections.d18.replace('In all, 2 subjects died in the programme.', 'In all, 1 subject died in the programme.') } }
}
function signedDraft(withSig = true) {
  let d = withReview(record(undefined, clean(), 'A. Rao', new Date('2026-12-01T10:00:00Z')), { ...reviewOf(clean()), author: 'A. Rao', reviewer: 'M. Iyer' })
  d = record(d, sendForReview(d, makeSignature(d, 'A. Rao', 'Authorship', 0, 'user ID and password')), 'A. Rao', new Date('2026-12-01T11:00:00Z'))
  d = { ...d, audit: { ...auditOf(d), reason: 'Reviewer comment' } }
  d = record(d, { ...d, sections: { ...d.sections, d19: d.sections.d19 + ' Updated.' } }, 'A. Rao', new Date('2026-12-02T10:00:00Z'))
  return signOff(d, g, '2026-12-03', withSig ? makeSignature(d, 'M. Iyer', 'Approval', 0, 'password (same session)') : undefined)
}

describe('inspection simulation', () => {
  test('with nothing signed, the approval request finds a major gap', () => {
    const asks = buildInspection(g, rs, [], now)
    const a = asks.find((x) => x.id === 'approval')!
    expect(a.correct).toEqual(['none']); expect(a.findings[0].grade).toBe('major')
    expect(asks.some((x) => x.id === 'next')).toBe(true)
  })
  test('a properly signed report: the right picks score full marks, and change control points to the reasoned edit', () => {
    const d = signedDraft()
    const asks = buildInspection(g, rs, [d], now)
    const ap = asks.find((x) => x.id === 'approval')!, ch = asks.find((x) => x.id === 'change')!
    expect(ap.findings).toEqual([]); expect(ch.findings).toEqual([])
    expect(ch.correct.length).toBe(1)
    const picks = Object.fromEntries(asks.map((a) => [a.id, a.correct[0]]))
    const r = inspectionResult(asks, picks)
    expect(r.right).toBe(r.total)
    expect(inspectionResult(asks, {}).right).toBe(0)
  })
  test('a sign-off without an e-signature is major; a report changed after approval is critical', () => {
    expect(buildInspection(g, rs, [signedDraft(false)], now).find((x) => x.id === 'approval')!.findings[0].grade).toBe('major')
    const d = signedDraft(); const changed = { ...d, sections: { ...d.sections, exec: 'Changed after approval.' } }
    expect(buildInspection(g, rs, [changed], now).find((x) => x.id === 'approval')!.findings[0].grade).toBe('critical')
  })
})

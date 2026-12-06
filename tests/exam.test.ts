import { describe, expect, test } from 'vitest'
import { ostrevia } from '../src/domain/project'
import { scoreExam, secondsLeft, startExam, deadlineOf } from '../src/domain/exam'
import { FACTS, sourceFacts } from '../src/domain/reports'

const who = { userId: 'u', classId: null }
const p = ostrevia(who)
const t0 = new Date('2026-12-06T10:00:00Z')

describe('timed exam', () => {
  test('a new exam starts with empty figures and a deadline', () => {
    const x = startExam('pader', p, who, t0)
    expect(Object.values(x.draft.facts).every((v) => v === null)).toBe(true)
    expect(deadlineOf(x).toISOString()).toBe('2026-12-06T10:30:00.000Z')
    expect(secondsLeft(x, new Date('2026-12-06T10:10:00Z'))).toBe(1200)
  })
  test('an empty submission scores only what the empty draft earns; right figures and written sections raise it', () => {
    const x = startExam('india', p, who, t0)
    const empty = scoreExam({ ...x, submittedUtc: '2026-12-06T10:20:00Z' }, p)
    expect(empty.facts.every((f) => !f.ok)).toBe(true)
    const src = sourceFacts(x.draft.type, x.draft.start, x.draft.dlp, p)
    const filled = { ...x, draft: { ...x.draft, facts: Object.fromEntries(FACTS[x.draft.type].map((f) => [f.key, src[f.key]])) }, submittedUtc: '2026-12-06T10:20:00Z' }
    const s = scoreExam(filled, p)
    expect(s.facts.every((f) => f.ok)).toBe(true)
    expect(s.score).toBeGreaterThanOrEqual(empty.score + 60)
    expect(s.late).toBe(false)
  })
  test('a late submission is halved', () => {
    const x = startExam('pader', p, who, t0)
    const on = scoreExam({ ...x, submittedUtc: '2026-12-06T10:29:00Z' }, p), late = scoreExam({ ...x, submittedUtc: '2026-12-06T10:35:30Z' }, p)
    expect(late.late).toBe(true); expect(late.minutesLate).toBe(6)
    expect(late.score).toBe(Math.round(on.accuracy / 2))
  })
})

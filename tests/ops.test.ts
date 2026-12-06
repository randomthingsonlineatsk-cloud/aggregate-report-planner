import { describe, expect, test } from 'vitest'
import { certificate, opsCertificate, opsPassportRecord, sealOf, hash } from '../src/domain/certificate'
import { LESSONS, QUESTIONS } from '../src/domain/learn'
import { emptyState } from '../src/domain/store'
import { opsInputs } from '../src/domain/opsProgress'

const who = { userId: 'u-ops', classId: null }
const learner = { name: 'Asha Rao', userId: 'u-ops' }
const allL5 = Object.fromEntries(QUESTIONS.filter((q) => q.lesson === 'L5').map((q) => [q.id, q.answer]))
const full = { quiz: allL5, inspection: { closed: true, right: 5, total: 6, critical: 0, major: 0 }, late: { total: 2, handled: 2 }, exam: { score: 85, late: false }, replies: 1 }

describe('lesson 5 and the second certificate', () => {
  test('lesson 5 exists with eight questions, and certificate 1 still counts lessons 1 to 4 only', () => {
    expect(LESSONS.map((l) => l.id)).toContain('L5')
    expect(QUESTIONS.filter((q) => q.lesson === 'L5').length).toBe(8)
    const c = certificate([], {}, 0, learner)
    expect(c.basis).toContain('quiz:0/4')
    expect(c.criteria.some((x) => /lessons 1 to 4/.test(x.label))).toBe(true)
  })
  test('every criterion met gives an ARO code; each one missing blocks it', () => {
    const c = opsCertificate(full, learner)
    expect(c.eligible).toBe(true); expect(c.code).toMatch(/^ARO-[0-9A-F]{5}-[0-9A-F]{5}$/)
    expect(c.basis.startsWith('asha rao|')).toBe(true); expect(c.basis.endsWith('|u-ops')).toBe(true)
    for (const bad of [{ quiz: {} }, { inspection: { ...full.inspection, major: 1 } }, { inspection: { ...full.inspection, right: 3 } }, { late: { total: 0, handled: 0 } }, { late: { total: 2, handled: 1 } }, { exam: { score: 85, late: true } }, { exam: { score: 70, late: false } }, { replies: 0 }])
      expect(opsCertificate({ ...full, ...bad }, learner).eligible).toBe(false)
  })
  test('the passport record is sealed and its code recomputes from the basis', () => {
    const c = opsCertificate(full, learner), r = opsPassportRecord(c, { ...learner, classId: null }, '2026-12-07')
    expect(r.app).toBe('aggregate-report-planner-ops'); expect(sealOf(r)).toBe(r.seal)
    const h = hash(r.basis).slice(-10).toUpperCase(); expect(r.code).toBe(`ARO-${h.slice(0, 5)}-${h.slice(5)}`)
  })
  test('a fresh learner has nothing yet', () => {
    const x = opsInputs(emptyState(who), who, '2026-12-06')
    expect(x.inspection).toBeNull(); expect(x.exam).toBeNull(); expect(x.replies).toBe(0)
  })
})

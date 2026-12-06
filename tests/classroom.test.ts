import { describe, expect, test } from 'vitest'
import { emptyState } from '../src/domain/store'
import { d1Draft } from '../src/domain/missions'
import { glyvantra, ostrevia } from '../src/domain/project'
import { MISSION_LIST, score, submissionPayload, verifySubmission, workFor } from '../src/domain/classroom'
import { OSTREVIA_RISKS, safetyVariationFile } from '../src/domain/pbrer'

const who = { userId: 'u-class', classId: 'c-1' }

describe('classroom', () => {
  test('every mission has work and a score, even before it is started', () => {
    const s = emptyState(who)
    for (const m of MISSION_LIST) { const g = score(workFor(m.id, s, who)); expect(g.percent).toBeGreaterThanOrEqual(0); expect(g.checks.length).toBeGreaterThan(0) }
  })
  test('a submission re-scores to the same number, and tampering with the score does not change the verified score', async () => {
    const s = { ...emptyState(who), d1: d1Draft(glyvantra(who), who) }
    const pl = await submissionPayload('D1', s, who)
    const v = await verifySubmission(pl.project)
    expect(v.score).toBe(pl.score)
    const forged = await verifySubmission({ ...pl.project, score: 100 })
    expect(forged.score).toBe(pl.score)
    expect(pl.checks.length).toBe(v.detail.length)
  })
  test('other files and mismatched missions are refused', async () => {
    const pl = await submissionPayload('M1', emptyState(who), who)
    await expect(verifySubmission({ ...pl.project, kind: 'x' } as never)).rejects.toThrow(/not an Aggregate Report Planner/)
    await expect(verifySubmission({ ...pl.project, missionId: 'P1' })).rejects.toThrow(/not a run of P1/)
  })
})

describe('safety variation hand-off', () => {
  test('the file carries the product, the three regions and a warning change', () => {
    const p = ostrevia(who), risk = OSTREVIA_RISKS[1]
    const f = safetyVariationFile(p, risk, 'Warn about the risk.', 'EU PSUR', '2026-03-31', '7.0', who)
    expect(f.format).toBe('aggregate/safety-variation')
    expect(f.regions).toEqual(['us', 'eu', 'in'])
    expect(f.change).toMatchObject({ kind: 'warning', risk: risk.name, category: 'important identified risk', wording: 'Warn about the risk.', ccdsVersion: '7.0' })
    expect(f.product.inn).toBe(p.product.inn)
    expect(f.userId).toBe('u-class')
  })
})

import { beforeEach, describe, expect, test } from 'vitest'
import { glyvantra } from '../src/domain/project'
import { fillFacts, rebuild, type Draft } from '../src/domain/reports'
import { d1Draft } from '../src/domain/missions'
import { auditOf, contentHash, logEvent, record, verifyChain } from '../src/domain/audit'
import { reopen, reviewOf, sendForReview, signOff, signoffBlocks, withReview } from '../src/domain/review'
import { authenticate, isLocked, makeSignature, manifestation, needsUserId, register, resetSession, sigValid } from '../src/domain/signatures'
import { documentHtml } from '../src/domain/reports'
import { reportFile } from '../src/domain/certificate'

const who = { userId: 'u-a', classId: null }
const g = glyvantra(who)
function clean(): Draft {
  const f = rebuild(fillFacts(d1Draft(g, who), g), g)
  return { ...f, sections: { ...f.sections, exec: f.sections.exec.replace(' There were 37 hypoglycaemia episodes.', ''), d18: f.sections.d18.replace('In all, 2 subjects died in the programme.', 'In all, 1 subject died in the programme.') } }
}
const t0 = new Date('2026-12-01T10:00:00Z'), later = (min: number) => new Date(t0.getTime() + min * 60000)
const edit = (d: Draft, text: string, at: Date, by = 'A. Rao') => record(d, { ...d, sections: { ...d.sections, exec: text } }, by, at)

describe('audit trail', () => {
  test('creation and each change are recorded with the old and new value; quick re-edits are one entry', () => {
    let d = record(undefined, clean(), 'A. Rao', t0)
    expect(auditOf(d).entries[0].action).toBe('create')
    const old = d.sections.exec
    d = edit(d, 'First change.', later(1)); d = edit(d, 'Second change.', later(2))
    let e = auditOf(d).entries
    expect(e.length).toBe(2)
    expect(e[1]).toMatchObject({ action: 'edit', target: 'section exec', before: old, after: 'Second change.', user: 'A. Rao' })
    d = edit(d, 'Third change.', later(10))
    e = auditOf(d).entries
    expect(e.length).toBe(3); expect(e[2].before).toBe('Second change.')
    expect(verifyChain(e).ok).toBe(true)
  })
  test('an entry changed afterwards breaks the chain, and sign-off is blocked (AUD-01)', () => {
    let d = edit(record(undefined, clean(), 'A. Rao', t0), 'Changed.', later(1))
    const e = auditOf(d).entries
    const forged = [...e.slice(0, -1), { ...e.at(-1)!, user: 'Someone else' }]
    expect(verifyChain(forged)).toEqual({ ok: false, brokenAt: 2 })
    expect(verifyChain(e.slice(1)).ok).toBe(false)
    d = { ...d, audit: { ...auditOf(d), entries: forged } }
    expect(signoffBlocks(d, g).map((b) => b.rule)).toContain('AUD-01')
  })
  test('once in review, changes carry the reason given', () => {
    let d = sendForReview(withReview(record(undefined, clean(), 'A. Rao', t0), { ...reviewOf(clean()), author: 'A. Rao', reviewer: 'M. Iyer' }))
    d = { ...d, audit: { ...auditOf(d), reason: 'Reviewer comment on the summary' } }
    d = edit(d, 'Revised summary.', later(5))
    expect(auditOf(d).entries.at(-1)).toMatchObject({ target: 'section exec', reason: 'Reviewer comment on the summary' })
    expect(verifyChain(auditOf(d).entries).ok).toBe(true)
  })
})

describe('electronic signatures', () => {
  beforeEach(() => resetSession())
  test('first signature needs the user ID and password, later ones the password; three failures lock signing', async () => {
    await register('M. Iyer', 'review-pass-1')
    await expect(register('M. Iyer', 'another-pass')).rejects.toThrow(/already/)
    await expect(register('X Y', 'short')).rejects.toThrow(/8 characters/)
    expect(needsUserId('M. Iyer')).toBe(true)
    expect((await authenticate('M. Iyer', 'Someone', 'review-pass-1')).ok).toBe(false)
    const ok = await authenticate('M. Iyer', 'm. iyer', 'review-pass-1')
    expect(ok).toEqual({ ok: true, method: 'user ID and password' })
    expect(await authenticate('M. Iyer', '', 'review-pass-1')).toEqual({ ok: true, method: 'password (same session)' })
    for (let i = 0; i < 3; i++) await authenticate('M. Iyer', '', 'wrong')
    expect(isLocked('M. Iyer')).toBe(true)
    expect((await authenticate('M. Iyer', '', 'review-pass-1')).ok).toBe(false)
  })
  test('a signed-off report carries both signatures, shows them in print and stops honouring them after a change', () => {
    let d = withReview(record(undefined, clean(), 'A. Rao', t0), { ...reviewOf(clean()), author: 'A. Rao', reviewer: 'M. Iyer' })
    d = sendForReview(d, makeSignature(d, 'A. Rao', 'Authorship', 0, 'user ID and password'))
    d = signOff(d, g, '2026-12-02', makeSignature(d, 'M. Iyer', 'Approval', 0, 'user ID and password'))
    const sigs = reviewOf(d).signatures!
    expect(sigs.map((s) => s.meaning)).toEqual(['Authorship', 'Approval'])
    expect(sigs.every((s) => sigValid(d, s))).toBe(true)
    expect(reviewOf(d).signoff!.signature!.version).toBe(reviewOf(d).signoff!.version)
    expect(auditOf(d).entries.filter((e) => e.action === 'sign').length).toBe(2)
    expect(documentHtml(d, g)).toContain(manifestation(sigs[1]).replace(/"/g, '&quot;').slice(0, 40))
    const f = reportFile(d, g)
    expect(f.audit.intact).toBe(true); expect(f.audit.signatures.length).toBe(2)
    d = reopen(d, 'A. Rao', 'Late case found')
    expect(auditOf(d).entries.at(-1)).toMatchObject({ action: 'reopen', reason: 'Late case found' })
    const changed = { ...d, sections: { ...d.sections, exec: 'New text.' } }
    expect(sigValid(changed, sigs[1])).toBe(false)
    expect(documentHtml(changed, g)).not.toContain('Electronic signatures')
    expect(contentHash(changed)).not.toBe(sigs[1].contentHash)
  })
  test('a failed attempt can be logged in the trail', () => {
    const d = logEvent(record(undefined, clean(), 'A. Rao', t0), { user: 'M. Iyer', action: 'sign-failed', target: 'signature', before: '', after: 'Wrong password.', reason: '' })
    expect(auditOf(d).entries.at(-1)!.action).toBe('sign-failed'); expect(verifyChain(auditOf(d).entries).ok).toBe(true)
  })
})

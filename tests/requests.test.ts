import { describe, expect, test } from 'vitest'
import { ostrevia } from '../src/domain/project'
import { applyOverrides, generate } from '../src/domain/calendar'
import { checkRequest, newRequests, statusOf, type Request } from '../src/domain/requests'

const now = '2026-12-06'
const p = { ...ostrevia({ userId: 'u', classId: null }), more: { ca: { firstSale: '2023-09-01', anchor: '2023-03-14' } } }
const rs = applyOverrides(p, generate(p), now)
const letters = newRequests(p, rs, [], now)
const answer = (r: Request): Request => ({ ...r, questions: r.questions.map((q) => ({ ...q, answer: q.kind === 'text' ? 'No changes were needed; reviewed by the safety team on 1 December.' : String(q.expected), note: 'Safety data tab, interval query' })), response: { author: 'Lena Brandt', approver: 'Dr Karen Holt', sentOn: now } })

describe('requests from regulators', () => {
  test('one letter for the latest submitted report of each kind, and none twice', () => {
    const types = letters.map((l) => l.reportType).sort()
    expect(types).toEqual(expect.arrayContaining(['PADER', 'PSUR', 'IN-PSUR', 'DSUR', 'CA-ASR']))
    expect(newRequests(p, rs, letters, now)).toEqual([])
    expect(letters.every((l) => l.received === now && l.deadline > now)).toBe(true)
  })
  test('the right answers, sourced, approved by another person and on time pass every check', () => {
    for (const l of letters) { expect(checkRequest(answer(l), now)).toEqual([]); expect(statusOf(answer(l), now)).toBe('answered') }
  })
  test('a wrong number, a missing answer, no source, self-approval and a late reply are each found', () => {
    const l = letters.find((x) => x.reportType === 'PSUR')!
    const a = answer(l)
    const wrong = { ...a, questions: a.questions.map((q) => (q.id === 'q1' ? { ...q, answer: String(Number(q.expected) + 1), note: '' } : q.id === 'q3' ? { ...q, answer: '' } : q)), response: { ...a.response, approver: 'Lena Brandt', sentOn: '2027-03-01' } }
    const rules = checkRequest(wrong, now).map((f) => f.rule)
    expect(rules).toEqual(expect.arrayContaining(['RFI-01', 'RFI-02', 'RFI-03', 'RFI-04', 'RFI-05']))
    expect(statusOf(wrong, now)).toBe('answered late')
    expect(statusOf({ ...l, deadline: '2026-11-01' }, now)).toBe('overdue')
  })
  test('the Canadian letter asks for the ASR by its DLP', () => {
    const ca = letters.find((x) => x.reportType === 'CA-ASR')!
    expect(ca.questions[0].kind).toBe('date')
    expect(rs.find((r) => r.id === ca.reportId)!.dlp).toBe(ca.questions[0].expected)
  })
})

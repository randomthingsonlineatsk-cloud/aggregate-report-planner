// Classroom mode: the only feature that talks to a server. It uses the shared classroom Worker
// (Cloudflare Worker + D1) kept in the eCTD Dossier Builder repository, routes under /arp/v1, with
// arp_ tables. Instructors create a class and set missions as assignments; students join with a
// code, do the mission and send their work; instructors re-score it in their own browser with this
// app's scoring, comment, and see a leaderboard.
import { gradeB1, gradeB2, gradeD1, gradeM1, gradeP1, gradeP2, B1, P1, type B2Answer, type Result, type Row } from './missions'
import type { Project } from './project'
import { draftKey, type Draft } from './reports'
import { projectOf, type State, type Who } from './store'
import { generate } from './calendar'

export const DEFAULT_API = 'https://ectd-classroom.randomthingsonlineatsk.workers.dev/arp/v1'
export const BUILT_IN_API = (import.meta.env?.VITE_CLASSROOM_API as string | undefined) || DEFAULT_API
export const STATUS_PAGE = DEFAULT_API.replace(/\/arp\/v1$/, '/')
export const SUBMISSION_KIND = 'aggregate-planner/mission-submission'
export const MISSION_LIST = [
  { id: 'M1', title: 'Build a 3-year calendar for three regions' }, { id: 'P1', title: 'Write the last quarterly PADER' }, { id: 'P2', title: 'Fix an India PSUR with eight errors' },
  { id: 'B1', title: 'Write the PBRER benefit-risk section' }, { id: 'B2', title: 'Respond to a PRAC assessment' }, { id: 'D1', title: 'Fix a DSUR with 15 number mismatches' },
]
const KEY = 'aggregate-report-planner:classroom'

export interface Session { api: string; token?: string; role?: 'instructor' | 'student'; className?: string }
export function loadSession(): Session {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { ...s, api: s.api || BUILT_IN_API } } catch { return { api: BUILT_IN_API } }
}
export function saveSession(s: Session) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private window */ } }

export async function api<T = Record<string, unknown>>(s: Session, method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try { res = await fetch(s.api.replace(/\/+$/, '') + path, { method, headers: { 'content-type': 'application/json', ...(s.token ? { authorization: `Bearer ${s.token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }) } catch { throw new Error('Could not reach the classroom server. Check the address and your connection.') }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `The classroom server answered ${res.status}.`)
  return data as T
}

export async function gzip(text: string): Promise<string> {
  const buf = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())
  let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(bin)
}
export async function gunzip(b64: string): Promise<string> {
  const bin = atob(b64); const buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i)
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
}

/** The work a mission is scored on: the project it runs on and the learner's piece of it. */
export interface Work { missionId: string; project: Project; draft?: Draft | null; rows?: Row[]; answers?: B2Answer }
export function workFor(id: string, s: State, w: Who): Work {
  const ost = projectOf(s, 'HRP-4417', w), glv = projectOf(s, 'GLV-12', w)
  const key = (p: Project, type: 'PADER' | 'PSUR', dlp: string) => { const c = generate(p).find((r) => r.type === type && r.dlp === dlp); return c ? draftKey(p, c) : '' }
  switch (id) {
    case 'M1': return { missionId: id, project: ost, rows: s.m1 }
    case 'P1': return { missionId: id, project: ost, draft: s.drafts[key(ost, 'PADER', P1.dlp)] ?? null }
    case 'P2': return { missionId: id, project: ost, draft: s.p2 }
    case 'B1': return { missionId: id, project: ost, draft: s.drafts[key(ost, 'PSUR', B1.dlp)] ?? null }
    case 'B2': return { missionId: id, project: ost, answers: s.b2 }
    case 'D1': return { missionId: id, project: glv, draft: s.d1 }
    default: throw new Error(`Unknown mission ${id}.`)
  }
}
export function score(w: Work): Result {
  switch (w.missionId) {
    case 'M1': return gradeM1(w.rows ?? [])
    case 'P1': return gradeP1(w.draft ?? undefined, w.project)
    case 'P2': return gradeP2(w.draft ?? undefined, w.project)
    case 'B1': return gradeB1(w.draft ?? undefined, w.project)
    case 'B2': return gradeB2(w.answers ?? { dates: {}, answers: {}, outcome: null, implement: null, nextDlp: '' }, w.project)
    case 'D1': return gradeD1(w.draft, w.project)
    default: throw new Error(`Unknown mission ${w.missionId}.`)
  }
}

export interface Submission { kind: typeof SUBMISSION_KIND; missionId: string; level: string; startedUtc: string; score: number; detail: string[]; gz: string; size: number }
export async function submissionPayload(id: string, s: State, w: Who) {
  const work = workFor(id, s, w), g = score(work)
  const text = JSON.stringify(work)
  const sub: Submission = { kind: SUBMISSION_KIND, missionId: id, level: 'standard', startedUtc: new Date().toISOString(), score: g.percent, detail: g.checks.map((c) => `${c.label}: ${c.ok ? 'met' : 'not met'}`), gz: await gzip(text), size: text.length }
  return { project: sub, score: g.percent, checks: g.checks.map((c, i) => ({ id: `c${i + 1}`, label: c.label, ok: c.ok })) }
}

/** Re-score submitted work with this copy of the app's scoring. */
export async function verifySubmission(file: Submission): Promise<{ score: number; detail: string[] }> {
  if (file?.kind !== SUBMISSION_KIND) throw new Error('This is not an Aggregate Report Planner mission submission.')
  const work = JSON.parse(await gunzip(file.gz)) as Work
  if (work.missionId !== file.missionId) throw new Error(`The submitted work is not a run of ${file.missionId}.`)
  const g = score(work)
  return { score: g.percent, detail: g.checks.map((c) => `${c.label}: ${c.ok ? 'met' : 'not met'}`) }
}

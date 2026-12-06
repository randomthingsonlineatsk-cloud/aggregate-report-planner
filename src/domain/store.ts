import type { Practice } from './practice'
// Saved work lives in IndexedDB in this browser; nothing leaves the device unless the user exports
// a file. Every saved object carries userId and classId.
import { glyvantra, ostrevia, type Project } from './project'
import { emptyB2, type B2Answer, type Row } from './missions'
import type { Draft } from './reports'

export interface Who { userId: string; classId: string | null }
export interface State { project: Project; m1: Row[]; quiz: Record<string, number>; missionsPassed: string[]; drafts: Record<string, Draft>; p2: Draft | null; b2: B2Answer; /** Products not on screen, by product code. */ projects: Record<string, Project>; d1: Draft | null; learner: { name: string }; /** Free practice on trial cases from the other apps. */ practice: Practice | null; /** Replayable calendar practice on a generated product. */ drill?: { seed: number; rows: Row[]; revealed: boolean } | null; /** The timed exam in progress or just submitted. */ exam?: import('./exam').Exam | null }

const DB = 'aggregate-report-planner', STORE = 'kv', KEY = 'state'

export function who(): Who {
  let userId = ''
  try { userId = localStorage.getItem('arp-user') ?? '' } catch { /* private mode */ }
  if (!userId) { userId = `u-${Math.random().toString(36).slice(2, 10)}`; try { localStorage.setItem('arp-user', userId) } catch { /* private mode */ } }
  let classId: string | null = null
  try { classId = new URLSearchParams(location.search).get('class') } catch { /* no location */ }
  return { userId, classId }
}

export const emptyState = (w: Who): State => ({ project: ostrevia(w), m1: [], quiz: {}, missionsPassed: [], drafts: {}, p2: null, b2: emptyB2(), projects: {}, d1: null, learner: { name: '' }, practice: null })

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
}

export async function load(w: Who): Promise<State> {
  try {
    const db = await open()
    const v = await new Promise<State | undefined>((res, rej) => { const r = db.transaction(STORE).objectStore(STORE).get(KEY); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
    return v?.project ? { ...emptyState(w), ...v } : emptyState(w)
  } catch { return emptyState(w) }
}

export async function save(s: State): Promise<void> {
  try {
    const db = await open()
    const v: State = { ...s, project: { ...s.project, savedUtc: new Date().toISOString() } }
    await new Promise<void>((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, KEY); t.oncomplete = () => res(); t.onerror = () => rej(t.error) })
  } catch { /* storage blocked: the session still works in memory */ }
}

export const PRODUCTS = [{ code: 'HRP-4417', label: 'Ostrevia (marketed)' }, { code: 'GLV-12', label: 'Glyvantra (investigational)' }]
const fresh = (code: string, w: Who) => (code === 'GLV-12' ? glyvantra(w) : ostrevia(w))
/** The project of a product, whether or not it is on screen. */
export const projectOf = (s: State, code: string, w: Who): Project => (s.project.product.code === code ? s.project : s.projects[code] ?? fresh(code, w))
/** Put another product on screen, keeping the current one. */
export function switchProduct(s: State, code: string, w: Who): State {
  if (s.project.product.code === code) return s
  const projects = { ...s.projects, [s.project.product.code]: s.project }
  const next = projects[code] ?? fresh(code, w)
  delete projects[code]
  return { ...s, project: next, projects }
}
export const resetProject = (code: string, w: Who) => fresh(code, w)

export const exportFile = (s: State) => ({ format: 'aggregate-planner/export', schema: 1, exportedUtc: new Date().toISOString(), userId: s.project.userId, classId: s.project.classId, app: { name: 'Aggregate Report Planner', author: 'Khan Gulrez Shagufa Fazal Ahmed' }, notice: 'Training only. Fictional products, companies and dates.', ...s })

export function parseFile(text: string, w: Who): State {
  let j: Record<string, unknown>
  try { j = JSON.parse(text) } catch { throw new Error('This file is not JSON.') }
  const p = j.project as Project | undefined
  if (j.format !== 'aggregate-planner/export' || !p || p.format !== 'aggregate-planner/project' || !p.dates || !Array.isArray(p.refs)) throw new Error('This is not an Aggregate Report Planner file.')
  const base = emptyState(w)
  return {
    project: { ...base.project, ...p, overrides: p.overrides ?? {}, userId: p.userId ?? w.userId, classId: p.classId ?? w.classId },
    m1: Array.isArray(j.m1) ? (j.m1 as Row[]) : [], drafts: (j.drafts as Record<string, Draft>) ?? {}, p2: (j.p2 as Draft) ?? null, b2: (j.b2 as B2Answer) ?? emptyB2(), projects: (j.projects as Record<string, Project>) ?? {}, d1: (j.d1 as Draft) ?? null, learner: (j.learner as { name: string }) ?? { name: '' }, practice: (j.practice as Practice) ?? null, drill: (j.drill as State['drill']) ?? null, exam: (j.exam as State['exam']) ?? null, quiz: (j.quiz as Record<string, number>) ?? {}, missionsPassed: Array.isArray(j.missionsPassed) ? (j.missionsPassed as string[]) : [],
  }
}

export function download(name: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}

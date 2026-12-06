// Electronic signatures modelled on 21 CFR Part 11: each signature shows the printed name, the date and
// time and the meaning (11.50); it is linked to the record it signs (11.70), here by a hash of the
// signed content; it uses two components, a user ID and a password, the first time in a session and
// at least the password after that (11.200(a)(1)); repeated failures are logged and lock signing for
// the session (11.300(d)).
// Training model only: passwords are hashed with PBKDF2 and kept in this browser; a real system ties
// signatures to managed individual accounts.
import { contentHash } from './audit'
import type { Draft } from './reports'

export type Meaning = 'Authorship' | 'Review' | 'Approval'
export const MEANING_TEXT: Record<Meaning, string> = {
  Authorship: 'I wrote this report and it is ready for review.',
  Review: 'I reviewed this report.',
  Approval: 'I approve this report for submission.',
}
export interface Signature { id: string; by: string; meaning: Meaning; utc: string; version: number; contentHash: string; method: 'user ID and password' | 'password (same session)' }
interface Signer { name: string; salt: string; hash: string; created: string }

const KEY = 'aggregate-report-planner:signers'
let memory: Signer[] = []
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
function loadSigners(): Signer[] { try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return Array.isArray(v) ? v : memory } catch { return memory } }
function saveSigners(s: Signer[]) { memory = s; try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private window: kept in memory */ } }

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256))
}

export const isRegistered = (name: string) => loadSigners().some((s) => norm(s.name) === norm(name))
export async function register(name: string, password: string) {
  if (!name.trim()) throw new Error('Enter the name first.')
  if (isRegistered(name)) throw new Error(`${name} already has a signing password in this browser.`)
  if (password.length < 8) throw new Error('Use at least 8 characters.')
  if (norm(password) === norm(name)) throw new Error('The password must not be the name.')
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer)
  saveSigners([...loadSigners(), { name: name.trim(), salt, hash: await derive(password, salt), created: new Date().toISOString() }])
}

// The signing session: this page load. After the first signing with both components, a person signs
// again with the password alone; three failures lock their signing until the page is reloaded.
const session = { in: new Set<string>(), failures: new Map<string, number>() }
export const MAX_FAILURES = 3
export const needsUserId = (name: string) => !session.in.has(norm(name))
export const isLocked = (name: string) => (session.failures.get(norm(name)) ?? 0) >= MAX_FAILURES
export function resetSession() { session.in.clear(); session.failures.clear() }

export async function authenticate(name: string, userId: string, password: string): Promise<{ ok: true; method: Signature['method'] } | { ok: false; error: string }> {
  const n = norm(name)
  if (isLocked(name)) return { ok: false, error: `Signing is locked for ${name} after ${MAX_FAILURES} failed attempts. Reload the page to start a new session.` }
  const s = loadSigners().find((x) => norm(x.name) === n)
  if (!s) return { ok: false, error: `${name} has no signing password in this browser. Register one first.` }
  const first = needsUserId(name)
  const fail = (error: string) => { session.failures.set(n, (session.failures.get(n) ?? 0) + 1); return { ok: false as const, error: `${error} ${MAX_FAILURES - (session.failures.get(n) ?? 0)} attempt(s) left.` } }
  if (first && norm(userId) !== n) return fail('The user ID does not match the signer.')
  if ((await derive(password, s.salt)) !== s.hash) return fail('Wrong password.')
  session.in.add(n); session.failures.delete(n)
  return { ok: true, method: first ? 'user ID and password' : 'password (same session)' }
}

export function makeSignature(d: Draft, by: string, meaning: Meaning, version: number, method: Signature['method'], now = new Date()): Signature {
  return { id: `sig-${now.getTime().toString(36)}`, by, meaning, utc: now.toISOString(), version, contentHash: contentHash(d), method }
}
/** A signature still applies only while the content is the content that was signed. */
export const sigValid = (d: Draft, s: Signature) => s.contentHash === contentHash(d)
export const manifestation = (s: Signature) => `Signed electronically by ${s.by} on ${s.utc.slice(0, 19).replace('T', ' ')} UTC. Meaning: ${s.meaning} (${MEANING_TEXT[s.meaning]}). Version ${s.version}.`

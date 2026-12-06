// The planning project: one product, its birth dates, its reference documents and the choices that
// shape its periodic safety reports. Ostrevia is the worked example; its dates match the Labelling
// Workbench (US approval 14 March 2023, CCDS 2.0, 3.0 and 4.0) and the Protocol Builder (IB
// editions 2 to 4). Every product, company and date is fictional.
import type { PSignal, Risk } from './pbrer'

/** The three core regions, and three more a project can add (Japan, Canada, Brazil). */
export type CoreRegion = 'US' | 'EU' | 'IN'
export type Region = CoreRegion | 'JP' | 'CA' | 'BR'
export type RefKind = 'CCDS' | 'RSI' | 'SmPC' | 'US label' | 'India insert'
export type GapOption = 'overlap' | 'one-time PADER' | 'extend'

export interface RefDoc { id: string; kind: RefKind; version: string; effective: Partial<Record<Region | 'ALL', string>>; note: string; /** Listed (expected) preferred terms, SMD 1.1. */ terms?: string[] }
export interface Waiver { granted: string; firstDlp: string; months: number; gap: GapOption }
export interface Override { removed?: boolean; dlp?: string; due?: string; submittedOn?: string | null; notSubmitted?: boolean; refVersion?: string }

export interface Project {
  format: 'aggregate-planner/project'; schema: 1
  userId: string; classId: string | null; savedUtc: string
  product: { brand: string; inn: string; code: string; holder: string; type: 'small molecule' | 'biological' | 'generic' | 'fixed combination'; formulations: string; indication: string }
  dates: { ibd: string; usApproval: string; euApproval: string; indiaApproval: string; dibd: string; indDate: string; trialsEnd: string }
  window: { from: string; to: string }
  eurdId: string
  us: { application: 'NDA' | 'BLA'; waiver: Waiver | null }
  dsur: { basis: 'DIBD' | 'IBD'; replacesIndAnnualReport: boolean; euTrials: boolean }
  india: { psurExtendedTo: string | null; tsrStart: string | null; tsrMonths: number; tsrDueDays: number }
  refs: RefDoc[]
  overrides: Record<string, Override>
  /** The signal register (built-in signals plus any imported from the Signal Detection Lab). */
  signals?: PSignal[]
  /** The risk register: safety concerns with their category over time. */
  risks?: Risk[]
  /** The safety team and the production plan of each report (by report ID). */
  team?: import('./timeline').Person[]
  plans?: Record<string, import('./timeline').Plan>
  /** Root causes and CAPAs for late reports, and the on-time target. */
  compliance?: import('./compliance').Compliance
  /** Explanations for cross-report differences, by finding key. */
  xr?: Record<string, string>
  /** Letters from regulators about submitted reports, and the replies. */
  requests?: import('./requests').Request[]
  /** The inspection simulation: answers picked, and whether the closing meeting has happened. */
  inspection?: { picks: Record<string, string>; closed: boolean; started: string }
  /** An EURD entry that is not on the built-in list (used by generated practice products). */
  eurdCustom?: import('./eurd').EurdEntry
  /** Optional regions. Japan: periodic safety reports during re-examination; Canada: annual summary
   * reports (prepared, submitted on request); Brazil: RPBR on the dates ANVISA lists. */
  more?: {
    jp?: { approval: string; reexamYears: number; anchor: string; /** Survey materials not in Japanese: 3 months instead of 70 days. */ foreignData?: boolean }
    ca?: { firstSale: string; anchor: string }
    br?: { approval: string; months: number; firstDlp: string }
  }
}

const C1 = ['Upper respiratory tract infection', 'Head pain', 'Nausea', 'Acne', 'Herpes zoster', 'Liver enzymes raised', 'Neutropenia']
const C2 = [...C1, 'Pneumonia', 'Cellulitis', 'Anaemia']
const C3 = [...C2, 'Pulmonary embolism']

export const OSTREVIA_REFS: RefDoc[] = [
  { id: 'ccds-1', kind: 'CCDS', version: '1.0', effective: { ALL: '2023-03-14' }, note: 'At first approval.', terms: C1 },
  { id: 'ccds-2', kind: 'CCDS', version: '2.0', effective: { ALL: '2025-11-20' }, note: 'As in the Labelling Workbench drift portfolio.', terms: C2 },
  { id: 'ccds-3', kind: 'CCDS', version: '3.0', effective: { ALL: '2026-08-03' }, note: 'Thrombosis added to the core safety information.', terms: C3 },
  { id: 'ccds-4', kind: 'CCDS', version: '4.0', effective: { ALL: '2026-09-15' }, note: 'Hepatitis B reactivation added.', terms: C3 },
  { id: 'rsi-1', kind: 'RSI', version: 'IB edition 1', effective: { US: '2018-05-04', EU: '2018-07-02', IN: '2019-01-15' }, note: 'First Investigator\'s Brochure (app-made dates).', terms: ['Upper respiratory tract infection', 'Head pain', 'Acne'] },
  { id: 'rsi-2', kind: 'RSI', version: 'IB edition 2', effective: { US: '2024-11-20', EU: '2025-01-28', IN: '2025-02-14' }, note: 'Protocol Builder.', terms: ['Upper respiratory tract infection', 'Head pain', 'Acne', 'Herpes zoster', 'Nausea'] },
  { id: 'rsi-3', kind: 'RSI', version: 'IB edition 3', effective: { US: '2025-11-15', EU: '2026-01-20', IN: '2026-02-10' }, note: 'Protocol Builder.', terms: ['Upper respiratory tract infection', 'Head pain', 'Acne', 'Herpes zoster', 'Nausea', 'Neutropenia', 'Liver enzymes raised'] },
  { id: 'rsi-4', kind: 'RSI', version: 'IB edition 4', effective: { US: '2026-10-15', EU: '2026-12-14', IN: '2027-01-11' }, note: 'Released 15 October 2026 (Protocol Builder); EU and India dates planned (app-made).', terms: ['Upper respiratory tract infection', 'Head pain', 'Acne', 'Herpes zoster', 'Nausea', 'Neutropenia', 'Liver enzymes raised', 'Pulmonary embolism'] },
  { id: 'smpc-1', kind: 'SmPC', version: '1.0', effective: { EU: '2023-06-20' }, note: 'EU approval.' },
  { id: 'smpc-3', kind: 'SmPC', version: '3.0', effective: { EU: '2026-07-01' }, note: 'Protocol Builder (IB module).' },
  { id: 'uspi-1', kind: 'US label', version: 'March 2023', effective: { US: '2023-03-14' }, note: 'Prescribing information at approval.', terms: C1 },
  { id: 'uspi-2', kind: 'US label', version: 'February 2026', effective: { US: '2026-02-12' }, note: 'Revised to CCDS 2.0: pneumonia, cellulitis and anaemia added (app-made).', terms: C2 },
  { id: 'inpi-1', kind: 'India insert', version: '1.0', effective: { IN: '2024-01-18' }, note: 'Package insert at India approval (app-made).', terms: C1 },
  { id: 'inpi-2', kind: 'India insert', version: '2.0', effective: { IN: '2026-04-15' }, note: 'Revised to CCDS 2.0 (app-made).', terms: C2 },
]

export function ostrevia(who: { userId: string; classId: string | null }): Project {
  return {
    format: 'aggregate-planner/project', schema: 1, ...who, savedUtc: new Date().toISOString(),
    product: { brand: 'Ostrevia', inn: 'lumiravostat', code: 'HRP-4417', holder: 'Halcyon Ridge Pharmaceuticals (fictional)', type: 'small molecule', formulations: '10 mg and 25 mg film-coated tablets', indication: 'Moderate to severe chronic hand eczema in adults' },
    dates: { ibd: '2023-03-14', usApproval: '2023-03-14', euApproval: '2023-06-20', indiaApproval: '2024-01-18', dibd: '2018-05-04', indDate: '2018-05-04', trialsEnd: '2028-12-31' },
    window: { from: '2026-01-01', to: '2028-12-31' },
    eurdId: 'lumiravostat',
    us: { application: 'NDA', waiver: { granted: '2025-12-01', firstDlp: '2027-03-13', months: 12, gap: 'overlap' } },
    dsur: { basis: 'IBD', replacesIndAnnualReport: true, euTrials: true },
    india: { psurExtendedTo: null, tsrStart: '2025-04-01', tsrMonths: 6, tsrDueDays: 30 },
    refs: OSTREVIA_REFS.map((r) => ({ ...r, effective: { ...r.effective } })),
    overrides: {},
  }
}

/** The version of a reference document in force in a region on a date. */
export function inForce(refs: RefDoc[], kind: RefKind, region: Region, date: string): RefDoc | null {
  const eff = (r: RefDoc) => r.effective[region] ?? r.effective.ALL
  return refs.filter((r) => r.kind === kind && eff(r) && eff(r)! <= date).sort((a, b) => eff(a)!.localeCompare(eff(b)!)).pop() ?? null
}

/**
 * Glyvantra (GLV-12), Corvane Metabolics (fictional): investigational, oral, type 2 diabetes. It owes
 * development reports only: the DSUR (US IND annual report and EU annual safety report) and India
 * trial status reports. Its DIBD is app-made (GLV-12-101, 1 November 2021); IB edition 4 dates are
 * the Protocol Builder's, earlier editions app-made. RSI terms are SMD terms (syncope = Fainting).
 */
export function glyvantra(who: { userId: string; classId: string | null }): Project {
  return {
    format: 'aggregate-planner/project', schema: 1, ...who, savedUtc: new Date().toISOString(),
    product: { brand: 'Glyvantra', inn: 'glevantrin', code: 'GLV-12', holder: 'Corvane Metabolics (fictional)', type: 'small molecule', formulations: '5 mg and 10 mg film-coated tablets (investigational)', indication: 'Type 2 diabetes, add-on to metformin (investigational)' },
    dates: { ibd: '', usApproval: '', euApproval: '', indiaApproval: '', dibd: '2021-11-01', indDate: '2021-11-01', trialsEnd: '2027-06-30' },
    window: { from: '2026-01-01', to: '2028-12-31' },
    eurdId: '',
    us: { application: 'NDA', waiver: null },
    dsur: { basis: 'DIBD', replacesIndAnnualReport: true, euTrials: true },
    india: { psurExtendedTo: null, tsrStart: '2026-01-14', tsrMonths: 6, tsrDueDays: 30 },
    refs: [
      { id: 'glv-rsi-1', kind: 'RSI', version: 'IB edition 1', effective: { US: '2021-11-01', EU: '2022-01-10', IN: '2022-02-01' }, note: 'First IB (app-made dates).', terms: [] },
      { id: 'glv-rsi-2', kind: 'RSI', version: 'IB edition 2', effective: { US: '2024-10-20', EU: '2024-10-20', IN: '2024-10-20' }, note: 'Before GLV-12-201 results (app-made dates).', terms: ['Hypoglycaemia'] },
      { id: 'glv-rsi-3', kind: 'RSI', version: 'IB edition 3', effective: { US: '2025-10-15', EU: '2025-11-12', IN: '2025-11-28' }, note: 'Syncope added from GLV-12-201 (app-made dates).', terms: ['Hypoglycaemia', 'Fainting'] },
      { id: 'glv-rsi-4', kind: 'RSI', version: 'IB edition 4', effective: { US: '2026-09-15', EU: '2026-11-02', IN: '2026-11-20' }, note: 'Protocol Builder (Glyvantra edition 4).', terms: ['Hypoglycaemia', 'Fainting'] },
    ],
    overrides: {},
  }
}

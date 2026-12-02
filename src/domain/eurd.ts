// A fictional EURD list (European Union reference dates and frequency of submission of PSURs), in
// the columns of the real list EMA publishes. The real list is legally binding, is updated every
// month, and an amendment to a frequency or a data lock point takes effect 6 months after the list
// that carries it is published (Directive 2001/83/EC Article 107c). Every substance, procedure
// number and date below is invented.
export interface EurdAmendment { published: string; frequencyMonths: number; note: string }
export interface EurdEntry {
  id: string
  substance: string
  products: string
  procedure: string
  referenceDate: string
  frequencyMonths: number
  amendment: EurdAmendment | null
  note: string
}

export const EURD_PUBLISHED = '2026-11-25'

export const EURD: EurdEntry[] = [
  { id: 'dalvoretide', substance: 'dalvoretide', products: 'Dalvorex (fictional)', procedure: 'PSUSA/90000101', referenceDate: '2015-02-03', frequencyMonths: 36, amendment: null, note: '' },
  { id: 'dermacortolone', substance: 'dermacortolone', products: 'Dermelle (fictional) and generics', procedure: 'PSUSA/90000102', referenceDate: '2004-09-17', frequencyMonths: 156, amendment: null, note: 'Long-established substance: PSURs every 13 years.' },
  { id: 'kelaprofen', substance: 'kelaprofen', products: 'Kelanor (fictional) and generics', procedure: 'PSUSA/90000103', referenceDate: '2001-06-01', frequencyMonths: 60, amendment: null, note: '' },
  { id: 'lumiravostat', substance: 'lumiravostat', products: 'Ostrevia (fictional)', procedure: 'PSUSA/90000104', referenceDate: '2023-03-14', frequencyMonths: 12,
    amendment: { published: '2026-05-20', frequencyMonths: 36, note: 'Frequency changed from 1 year to 3 years after three PSUSAs with no new important risk (fictional).' }, note: 'Reference date = the international birth date (first approval anywhere: United States, 14 March 2023).' },
  { id: 'nerelimide', substance: 'nerelimide', products: 'Nerelith (fictional)', procedure: 'PSUSA/90000105', referenceDate: '2021-04-08', frequencyMonths: 24, amendment: null, note: '' },
  { id: 'norvalestrel', substance: 'norvalestrel', products: 'Orvessa (fictional)', procedure: 'PSUSA/90000106', referenceDate: '2019-05-02', frequencyMonths: 36, amendment: null, note: '' },
  { id: 'pelorasib', substance: 'pelorasib', products: 'Velquora (fictional)', procedure: 'PSUSA/90000107', referenceDate: '2026-07-10', frequencyMonths: 6,
    amendment: { published: '2028-03-01', frequencyMonths: 12, note: 'Frequency changed from 6 months to 1 year (fictional, for mission M1).' }, note: 'New active substance: 6-monthly PSURs.' },
  { id: 'pulmafluside', substance: 'pulmafluside', products: 'Pulmaren (fictional)', procedure: 'PSUSA/90000108', referenceDate: '2019-11-11', frequencyMonths: 36, amendment: null, note: '' },
  { id: 'quenaprostil', substance: 'quenaprostil', products: 'Quenara (fictional)', procedure: 'PSUSA/90000109', referenceDate: '2012-10-30', frequencyMonths: 36,
    amendment: { published: '2026-09-23', frequencyMonths: 60, note: 'Frequency changed from 3 years to 5 years (fictional).' }, note: '' },
  { id: 'stelvastatin', substance: 'stelvastatin', products: 'Stellacor (fictional) and generics', procedure: 'PSUSA/90000110', referenceDate: '2017-02-14', frequencyMonths: 36, amendment: null, note: '' },
  { id: 'tavoxaban', substance: 'tavoxaban', products: 'Tavrelan (fictional)', procedure: 'PSUSA/90000111', referenceDate: '2018-09-20', frequencyMonths: 12, amendment: null, note: 'Annual while the bleeding risk is reviewed (fictional).' },
  { id: 'virecitabine', substance: 'virecitabine', products: 'Vireplex (fictional)', procedure: 'PSUSA/90000112', referenceDate: '2022-01-17', frequencyMonths: 12, amendment: null, note: '' },
]

export const eurdById = (id: string) => EURD.find((e) => e.id === id) ?? null

export const freqLabel = (m: number) => (m < 12 ? `${m} months` : m % 12 === 0 ? `${m / 12} year${m === 12 ? '' : 's'}` : `${m} months`)

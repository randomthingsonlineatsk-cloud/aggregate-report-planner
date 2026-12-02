// Calendar dates as yyyy-mm-dd strings, computed in UTC so the result is the same in every time zone.
const P = (d: string) => { const [y, m, x] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, x)) }
const S = (t: Date) => t.toISOString().slice(0, 10)

export const addDays = (d: string, n: number) => { const t = P(d); t.setUTCDate(t.getUTCDate() + n); return S(t) }

/** Same day n months later; a day the month does not have becomes its last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(d: string, n: number) {
  const [y, m, x] = d.split('-').map(Number)
  const total = y * 12 + (m - 1) + n, yy = Math.floor(total / 12), mm = total % 12
  const last = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate()
  return S(new Date(Date.UTC(yy, mm, Math.min(x, last))))
}

export const daysBetween = (a: string, b: string) => Math.round((P(b).getTime() - P(a).getTime()) / 864e5)

/** Whole months from an interval's first day to its data lock point (the day before the anniversary). */
export function monthsOf(start: string, dlp: string) {
  for (let m = 1; m <= 240; m++) { const end = addDays(addMonths(start, m), -1); if (end === dlp) return m; if (end > dlp) return Math.round(daysBetween(start, addDays(dlp, 1)) / 30.44) }
  return Math.round(daysBetween(start, addDays(dlp, 1)) / 30.44)
}

export const today = () => new Date().toISOString().slice(0, 10)

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const long = (d: string) => { if (!d) return '—'; const [y, m, x] = d.split('-').map(Number); return `${x} ${MONTHS[m - 1]} ${y}` }
export const monthLabel = (ym: string) => { const [y, m] = ym.split('-').map(Number); return `${MONTHS[m - 1]} ${y}` }

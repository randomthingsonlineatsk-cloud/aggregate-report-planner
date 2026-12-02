// The deadlines as an iCalendar file (RFC 5545): one all-day event per due date.
import { addDays } from './dates'
import { TYPE_LABEL, type Report } from './calendar'

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
const d8 = (d: string) => d.replace(/-/g, '')

export function ics(reports: Report[], product: string, stamp = new Date().toISOString()): string {
  const now = stamp.replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Aggregate Report Planner//training//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(product)} safety reports (training)`]
  for (const r of reports) lines.push('BEGIN:VEVENT', `UID:${r.id}-${d8(r.due)}@aggregate-report-planner`, `DTSTAMP:${now}`, `DTSTART;VALUE=DATE:${d8(r.due)}`, `DTEND;VALUE=DATE:${d8(addDays(r.due, 1))}`,
    `SUMMARY:${esc(`${product}: ${TYPE_LABEL[r.type]} due (${r.region})`)}`, `DESCRIPTION:${esc(`Interval ${r.start} to ${r.dlp} (DLP). ${r.basis}. Training only.`)}`, 'END:VEVENT')
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}

export const btn = 'inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50'
export const btnPrimary = 'inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50'
export const panel = 'min-w-0 rounded-xl border border-border bg-card p-4'
export const field = 'rounded-md border border-input bg-background px-2 py-1 text-sm'

export function L({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return <label className="flex min-w-0 flex-col gap-1 text-sm"><span>{label}</span>{children}{hint && <span className="text-xs text-muted-foreground">{hint}</span>}</label>
}

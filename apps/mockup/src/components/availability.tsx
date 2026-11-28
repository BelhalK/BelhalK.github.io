import { DAYS, WINDOWS, type Slot } from '@/data/taxonomy'
import { cn } from '@/lib/utils'

/** 6 days × 3 windows. Read-only for profiles; toggleable when describing a client's availability. */
export function AvailabilityGrid({
  value,
  onChange,
  readOnly,
  highlight = [],
}: {
  value: Slot[]
  onChange?: (v: Slot[]) => void
  readOnly?: boolean
  highlight?: Slot[]
}) {
  const toggle = (s: Slot) => onChange?.(value.includes(s) ? value.filter((x) => x !== s) : [...value, s])
  return (
    <div className="inline-grid grid-cols-[auto_repeat(6,minmax(0,1fr))] gap-1 text-[11px]" role="group" aria-label="Weekly availability">
      <span />
      {DAYS.map((d) => (
        <span key={d} className="text-center text-muted-foreground">
          {d}
        </span>
      ))}
      {WINDOWS.map((w) => (
        <Row key={w.id} label={w.label}>
          {DAYS.map((d) => {
            const s = `${d}-${w.id}` as Slot
            const on = value.includes(s)
            const hi = highlight.includes(s)
            const cls = cn(
              'h-6 min-w-7 rounded-sm border transition-colors duration-150',
              on ? 'border-transparent bg-primary' : 'bg-transparent',
              hi && 'ring-2 ring-foreground ring-offset-1 ring-offset-card',
            )
            return readOnly ? (
              <span key={s} className={cls} role="img" aria-label={`${d} ${w.label}: ${on ? 'open' : 'closed'}`} />
            ) : (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                aria-label={`${d} ${w.label}`}
                onClick={() => toggle(s)}
                className={cn(cls, 'outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring active:scale-90')}
              />
            )
          })}
        </Row>
      ))}
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <span className="pr-1.5 text-right text-muted-foreground">{label}</span>
      {children}
    </>
  )
}

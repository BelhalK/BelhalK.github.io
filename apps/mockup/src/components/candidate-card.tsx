import { useState } from 'react'
import { motion } from 'motion/react'
import { CalendarClock, ChevronDown, CircleSlash, Info } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { ScoreRing, SkillChip, TherapistAvatar } from '@/components/bits'
import { WEIGHTS, type Match } from '@/lib/match'
import { cn } from '@/lib/utils'

const PART_LABEL: Record<keyof Match['parts'], string> = {
  skills: 'Skill fit',
  capacity: 'Has capacity',
  schedule: 'Shared hours',
  program: 'Program fit',
}

export function CandidateCard({
  m,
  rank,
  order,
  onToggle,
  disabled,
}: {
  m: Match
  rank: number
  order: number
  onToggle: () => void
  disabled: boolean
}) {
  const [why, setWhy] = useState(false)
  const t = m.therapist
  const blocked = m.blockers.length > 0
  const selected = order >= 0
  const id = `cand-${t.id}`

  return (
    <div
      className={cn(
        'relative rounded-lg border bg-card p-4 transition-colors duration-200',
        selected && 'border-primary bg-accent/50 ring-1 ring-primary',
        !selected && !blocked && 'hover:border-foreground/30',
        blocked && 'bg-muted',
      )}
    >
      {rank === 0 && !blocked && (
        <span className="absolute top-0 right-4 -translate-y-1/2 rounded-sm bg-foreground px-1.5 py-0.5 text-[10px] font-semibold text-background">Best fit</span>
      )}
      <div className="flex items-start gap-3">
        <ScoreRing score={m.score} dim={blocked} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2">
            <TherapistAvatar t={t} size="sm" />
            <label htmlFor={id} className={cn('text-base font-semibold tracking-tight', !blocked && 'cursor-pointer')}>
              {t.name}
            </label>
            <span className="text-xs text-muted-foreground">
              {t.credential} · {t.pronouns}
            </span>
          </div>
          {blocked && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <CircleSlash className="size-3.5" aria-hidden />
              {m.blockers.join(' · ')}
            </p>
          )}
        </div>
        {!blocked && (
          <div className="flex flex-col items-end gap-1">
            <Checkbox
              id={id}
              checked={selected}
              disabled={disabled && !selected}
              onCheckedChange={onToggle}
              aria-label={`Ask ${t.name}`}
              className="size-5"
            />
            {selected && (
              <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-[11px] font-medium text-primary">
                #{order + 1}
              </motion.span>
            )}
          </div>
        )}
      </div>

      {!blocked && (
        <>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {m.hits.map((h) => (
              <SkillChip key={h.id} name={h.name} level={h.level} missing={h.level === 0} required={h.required} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1" title="Shared hours">
              <CalendarClock className="size-3.5" aria-label="Shared hours" /> {m.sharedSlots.length}
            </span>
            {m.notes.map((n) => (
              <span key={n} className="flex items-center gap-1 text-foreground">
                <Info className="size-3.5" aria-hidden /> {n}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setWhy(!why)}
            aria-expanded={why}
            className="mt-2 flex items-center gap-1 rounded text-xs font-medium text-primary outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring"
          >
            Score <ChevronDown className={cn('size-3.5 transition-transform duration-200', why && 'rotate-180')} aria-hidden />
          </button>
          {why && (
            <dl className="mt-2 grid gap-1.5">
              {(Object.keys(m.parts) as (keyof Match['parts'])[]).map((k) => (
                <div key={k} className="grid grid-cols-[8.5rem_1fr_3rem] items-center gap-2 text-xs">
                  <dt className="text-muted-foreground">{PART_LABEL[k]}</dt>
                  <dd className="h-1 overflow-hidden rounded-full bg-secondary">
                    <motion.div
                      className="h-full rounded-full bg-primary"
                      initial={{ width: 0 }}
                      animate={{ width: `${m.parts[k] * 100}%` }}
                      transition={{ duration: 0.5, ease: [0.25, 1, 0.5, 1] }}
                    />
                  </dd>
                  <dd className="text-right tabular-nums text-muted-foreground">
                    {Math.round(m.parts[k] * WEIGHTS[k] * 100)}/{WEIGHTS[k] * 100}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
    </div>
  )
}

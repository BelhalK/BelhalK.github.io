import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { LEVELS, type Level } from '@/data/taxonomy'
import type { Therapist } from '@/data/therapists'
import { cn } from '@/lib/utils'

export function initials(name: string) {
  return name.split(/[\s-]+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('')
}

export function TherapistAvatar({ t, size = 'md' }: { t: Therapist; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full bg-secondary font-semibold tracking-tight text-foreground ring-1 ring-border ring-inset',
        size === 'sm' && 'size-7 text-[11px]',
        size === 'md' && 'size-11 text-sm',
        size === 'lg' && 'size-16 text-xl',
      )}
    >
      {initials(t.name)}
    </span>
  )
}

/** Three pips: filled up to the level. Always paired with a text label for screen readers. */
export function LevelPips({ level, className }: { level: Level; className?: string }) {
  return (
    <span className={cn('inline-flex gap-0.5', className)} role="img" aria-label={level ? LEVELS[level as 1 | 2 | 3].label : 'Not listed'}>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={cn('h-1.5 w-1 rounded-[1px] transition-colors', i <= level ? 'bg-current' : 'bg-current opacity-20')}
        />
      ))}
    </span>
  )
}

export function SkillChip({ name, level, missing, required }: { name: string; level: Level; missing?: boolean; required?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
            missing
              ? 'border-dashed border-input font-normal text-muted-foreground line-through decoration-foreground/30'
              : level === 3
                ? 'border-transparent bg-clay-soft text-clay-ink'
                : 'border-border bg-transparent text-foreground',
          )}
        >
          {required && !missing && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
          {name}
          {!missing && <LevelPips level={level} />}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        {missing ? 'Not on their profile' : `${LEVELS[level as 1 | 2 | 3].label}: ${LEVELS[level as 1 | 2 | 3].hint}`}
        {required ? ' · must-have' : ''}
      </TooltipContent>
    </Tooltip>
  )
}

export function CapacityStatus({ t }: { t: Therapist }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', t.accepting ? 'text-primary' : 'text-muted-foreground')}>
      <span aria-hidden className={cn('size-1.5 rounded-full', t.accepting ? 'bg-primary' : 'bg-foreground/30')} />
      {t.accepting ? 'Has capacity' : 'No capacity'}
    </span>
  )
}

export function ScoreRing({ score, size = 52, dim }: { score: number; size?: number; dim?: boolean }) {
  const r = (size - 6) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Match score ${score} of 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={3} className="stroke-secondary" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={3}
          strokeLinecap="butt"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
          className={cn('transition-[stroke-dashoffset] duration-700 ease-out', dim ? 'stroke-foreground/20' : score >= 75 ? 'stroke-primary' : score >= 55 ? 'stroke-primary/50' : 'stroke-foreground/35')}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-sm font-semibold tracking-tight tabular-nums">{score}</span>
    </div>
  )
}

export function relDay(iso: string) {
  const d = Math.round((Date.now() - new Date(iso).getTime()) / 864e5)
  if (d <= 0) return 'today'
  if (d === 1) return 'yesterday'
  if (d < 30) return `${d} days ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

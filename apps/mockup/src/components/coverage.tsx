import { useMemo } from 'react'
import { AlertTriangle, CalendarClock, Inbox, Users } from 'lucide-react'
import { NumberTicker } from '@/components/magicui/number-ticker'
import { TherapistAvatar } from '@/components/bits'
import { GROUPS, LEVELS, SKILLS, type SkillGroup } from '@/data/taxonomy'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import type { Route } from '@/App'

const STALE_DAYS = 120

export function CoverageView(_: { go: (r: Route) => void }) {
  const { state } = useStore()
  const team = state.team
  const hasRoom = (id: string) => {
    const t = team.find((x) => x.id === id)!
    return t.accepting
  }

  const stats = useMemo(() => {
    const withCapacity = team.filter((t) => t.accepting).length
    const active = state.transfers.filter((t) => t.status === 'open' || t.status === 'handoff').length
    const days = state.transfers
      .map((t) => {
        const a = t.candidates.find((c) => c.status === 'accepted')?.respondedAt
        return a ? (new Date(a).getTime() - new Date(t.createdAt).getTime()) / 864e5 : null
      })
      .filter((d): d is number => d !== null)
      .sort((a, b) => a - b)
    const median = days.length ? days[Math.floor(days.length / 2)] : 0
    return { withCapacity, active, median: Math.max(1, Math.round(median)) }
  }, [team, state.transfers])

  const depth = useMemo(
    () =>
      SKILLS.map((s) => {
        const trained = team.filter((t) => (t.skills[s.id] ?? 0) >= 2)
        const available = trained.filter((t) => hasRoom(t.id))
        return { s, specialists: team.filter((t) => t.skills[s.id] === 3), trained, available }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [team],
  )
  const thin = depth.filter((d) => d.available.length <= 1).sort((a, b) => a.available.length - b.available.length || a.trained.length - b.trained.length)
  const stale = team.filter((t) => (Date.now() - new Date(t.skillsUpdated).getTime()) / 864e5 > STALE_DAYS)

  const tiles = [
    { label: 'Have capacity', value: stats.withCapacity, icon: Users },
    { label: 'In progress', value: stats.active, icon: Inbox },
    { label: 'Days to match', value: stats.median, icon: CalendarClock },
    { label: 'Thin skills', value: thin.length, icon: AlertTriangle },
  ]

  return (
    <div className="space-y-10">
      <section>
        <div>
          <h1 className="text-3xl">Coverage</h1>
          <dl className="mt-6 grid grid-cols-2 border-y lg:grid-cols-4">
            {tiles.map(({ label, value, icon: Icon }) => (
              <div key={label} className="border-border px-4 py-5 not-first:border-l max-lg:nth-3:border-l-0 max-lg:nth-[n+3]:border-t">
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Icon className="size-3.5" aria-hidden /> {label}
                </dt>
                <dd className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">
                  <NumberTicker value={value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section aria-labelledby="thin" className="space-y-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id="thin" className="text-xl font-semibold">
              Thin coverage
            </h2>
            <p className="text-sm text-muted-foreground">Skills where at most one Trained or Specialist clinician has room for a new client</p>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {thin.slice(0, 10).map(({ s, trained, available }) => (
              <li key={s.id} className="flex items-start gap-3 rounded-md border bg-card p-3">
                <span
                  className={cn(
                    'mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums',
                    available.length === 0 ? 'bg-foreground text-background' : 'border border-foreground text-foreground',
                  )}
                  aria-label={`${available.length} available`}
                >
                  {available.length}
                </span>
                <div className="min-w-0 text-sm">
                  <p className="font-medium">{s.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {trained.length === 0
                      ? '–'
                      : `${trained.map((t) => t.name.split(' ')[0] + (hasRoom(t.id) ? '' : ' (full)')).join(', ')}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {thin.length > 10 && (
            <p className="text-xs text-muted-foreground">
              +{thin.length - 10}: {thin.slice(10).map((d) => d.s.name).join(', ')}
            </p>
          )}
        </section>
        <section aria-labelledby="stale" className="space-y-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id="stale" className="text-xl font-semibold">
              Out of date
            </h2>
            <p className="text-sm text-muted-foreground">Skill profiles not updated in {STALE_DAYS}+ days</p>
          </div>
          <ul className="space-y-2">
            {stale.map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-md border bg-card p-3 text-sm">
                <TherapistAvatar t={t} size="sm" />
                <span className="flex-1">
                  <span className="font-medium">{t.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {new Date(t.skillsUpdated).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </span>
                </span>
              </li>
            ))}
            {!stale.length && <li className="text-sm text-muted-foreground">–</li>}
          </ul>
        </section>
      </div>

      <section aria-labelledby="matrix" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="matrix" className="text-xl font-semibold">
            Skills
          </h2>
          <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-label="Legend">
            {([1, 2, 3] as const).map((l) => (
              <span key={l} className="flex items-center gap-1.5">
                <span className={cn('grid size-5 place-items-center rounded-sm text-[10px] font-semibold', CELL[l])}>{l}</span>
                {LEVELS[l].label}
              </span>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring" tabIndex={0} role="region" aria-label="Skills by clinician table, scrolls sideways">
          <table className="w-full border-separate border-spacing-0.5 p-2 text-sm">
            <caption className="sr-only">Self-assessed skill level for each clinician: 1 Familiar, 2 Trained, 3 Specialist, blank not listed.</caption>
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 bg-card p-2 text-left font-medium text-muted-foreground">
                  Skill
                </th>
                {team.map((t) => (
                  <th key={t.id} scope="col" className="p-1 font-normal" title={t.name}>
                    <span className="flex flex-col items-center gap-1">
                      <TherapistAvatar t={t} size="sm" />
                      <span className="text-[11px] text-muted-foreground">{t.name.split(' ')[0]}</span>
                    </span>
                  </th>
                ))}
                <th scope="col" className="p-2 text-right text-xs font-medium text-muted-foreground">
                  Trained+
                </th>
              </tr>
            </thead>
            {(Object.keys(GROUPS) as SkillGroup[]).map((g) => (
              <tbody key={g}>
                <tr>
                  <th colSpan={team.length + 2} scope="colgroup" className="px-2 pt-4 pb-1 text-left text-xs font-semibold text-muted-foreground">
                    {GROUPS[g]}
                  </th>
                </tr>
                {depth
                  .filter((d) => d.s.group === g)
                  .map(({ s, trained }) => (
                    <tr key={s.id} className="group">
                      <th scope="row" className="sticky left-0 z-10 bg-card px-2 py-1 text-left font-normal whitespace-nowrap transition-colors group-hover:text-primary">
                        {s.name}
                      </th>
                      {team.map((t) => {
                        const l = t.skills[s.id] ?? 0
                        return (
                          <td
                            key={t.id}
                            title={`${t.name}: ${l ? LEVELS[l as 1 | 2 | 3].label : 'not listed'}`}
                            className={cn('h-7 min-w-9 rounded-sm text-center text-[11px] font-semibold tabular-nums', l ? CELL[l as 1 | 2 | 3] : 'bg-muted')}
                          >
                            {l ? l : <span className="sr-only">none</span>}
                          </td>
                        )
                      })}
                      <td className={cn('px-2 text-right tabular-nums', trained.length <= 1 && 'font-semibold text-foreground underline decoration-2 underline-offset-4')}>{trained.length}</td>
                    </tr>
                  ))}
              </tbody>
            ))}
          </table>
        </div>
      </section>
    </div>
  )
}

const CELL: Record<1 | 2 | 3, string> = {
  1: 'bg-level-1 text-level-1-ink',
  2: 'bg-level-2 text-level-2-ink',
  3: 'bg-level-3 text-level-3-ink',
}

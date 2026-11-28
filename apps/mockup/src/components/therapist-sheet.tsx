import { AlertTriangle, MapPin, Video } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { CapacityStatus, LevelPips, TherapistAvatar } from '@/components/bits'
import { AvailabilityGrid } from '@/components/availability'
import { GROUPS, LEVELS, PROGRAMS, SKILLS, type Level, type SkillGroup } from '@/data/taxonomy'
import type { Therapist } from '@/data/therapists'
import { cn } from '@/lib/utils'

const STALE_DAYS = 120

export function TherapistSheet({ therapist: t, onOpenChange }: { therapist?: Therapist; onOpenChange: (o: boolean) => void }) {
  const age = t ? Math.round((Date.now() - new Date(t.skillsUpdated).getTime()) / 864e5) : 0

  return (
    <Sheet open={!!t} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-xl">
        {t && (
          <>
            <SheetHeader className="gap-3 border-b p-6">
              <div className="flex items-center gap-4">
                <TherapistAvatar t={t} size="lg" />
                <div>
                  <SheetTitle className="text-2xl">{t.name}</SheetTitle>
                  <SheetDescription>
                    {t.credential} · {t.role} · {t.pronouns}
                  </SheetDescription>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">{t.bio}</p>
              <div className="flex flex-wrap gap-1.5">
                {t.programs.map((p) => (
                  <Badge key={p} variant="secondary">
                    {PROGRAMS[p].name}
                  </Badge>
                ))}
                {t.supervised && <Badge variant="outline">Supervised</Badge>}
              </div>
            </SheetHeader>

            <div className="space-y-6 p-6">
              <section className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-3">
                  <CapacityStatus t={t} />
                  <dl className="space-y-1 text-sm">
                    <div className="flex gap-2">
                      <dt className="text-muted-foreground">Languages</dt>
                      <dd>{t.languages.join(', ')}</dd>
                    </div>
                    <div className="flex items-center gap-2">
                      <dt className="text-muted-foreground">Format</dt>
                      <dd className="flex gap-2">
                        {t.formats.includes('in-person') && (
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3.5" aria-hidden /> In person
                          </span>
                        )}
                        {t.formats.includes('telehealth') && (
                          <span className="flex items-center gap-1">
                            <Video className="size-3.5" aria-hidden /> Telehealth
                          </span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Hours</p>
                  <AvailabilityGrid value={t.slots} readOnly />
                </div>
              </section>

              <Separator />

              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">Skills</h3>
                    <p className={cn('flex items-center gap-1 text-xs', age > STALE_DAYS ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                      {age > STALE_DAYS && <AlertTriangle className="size-3.5" aria-label="Out of date" />}
                      Updated {new Date(t.skillsUpdated).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </p>
                  </div>
                </div>

                {(Object.keys(GROUPS) as SkillGroup[]).map((g) => {
                  const rows = SKILLS.filter((s) => s.group === g && (t.skills[s.id] ?? 0) > 0).sort(
                    (a, b) => (t.skills[b.id] ?? 0) - (t.skills[a.id] ?? 0),
                  )
                  if (!rows.length) return null
                  return (
                    <div key={g}>
                      <h4 className="mb-1.5 text-xs font-semibold text-muted-foreground">{GROUPS[g]}</h4>
                      <ul className="divide-y rounded-md border">
                        {rows.map((s) => {
                          const lvl = (t.skills[s.id] ?? 0) as Level
                          return (
                            <li key={s.id} className="flex min-h-11 items-center justify-between gap-3 px-3 py-1.5 text-sm transition-colors hover:bg-muted">
                              <span>{s.name}</span>
                              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                                {LEVELS[lvl as 1 | 2 | 3].label}
                                <LevelPips level={lvl} />
                              </span>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )
                })}
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

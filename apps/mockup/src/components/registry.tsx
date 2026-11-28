import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ArrowRightLeft, MapPin, Search, Video, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { CapacityStatus, SkillChip, TherapistAvatar } from '@/components/bits'
import { TherapistSheet } from '@/components/therapist-sheet'
import { SkillPicker } from '@/components/skill-picker'
import { LANGUAGES, PROGRAMS, SKILL_BY_ID, type Level, type ProgramId } from '@/data/taxonomy'
import type { Therapist } from '@/data/therapists'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import type { Route } from '@/App'
import type { Draft } from '@/components/new-transfer'

export function RegistryView({ go }: { go: (r: Route, prefill?: Draft) => void }) {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const [program, setProgram] = useState<ProgramId | 'all'>('all')
  const [lang, setLang] = useState('any')
  const [skills, setSkills] = useState<string[]>([])
  const [matchAll, setMatchAll] = useState(true)
  const [acceptingOnly, setAcceptingOnly] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return state.team
      .filter((t) => program === 'all' || t.programs.includes(program))
      .filter((t) => lang === 'any' || t.languages.includes(lang))
      .filter((t) => !skills.length || (matchAll ? skills.every : skills.some).call(skills, (id) => (t.skills[id] ?? 0) > 0))
      .filter((t) => !acceptingOnly || t.accepting)
      .filter(
        (t) =>
          !needle ||
          t.name.toLowerCase().includes(needle) ||
          t.role.toLowerCase().includes(needle) ||
          Object.keys(t.skills).some((id) => SKILL_BY_ID[id]?.name.toLowerCase().includes(needle)),
      )
      .map((t) => ({ t, fit: skills.reduce((n, id) => n + (t.skills[id] ?? 0), 0) }))
      .sort((a, b) => b.fit - a.fit)
      .map(({ t }) => t)
  }, [state.team, q, program, lang, skills, matchAll, acceptingOnly])

  const filtered = q || program !== 'all' || lang !== 'any' || skills.length > 0 || acceptingOnly
  const open = state.team.find((t) => t.id === openId)
  // Carry the current filters into the transfer form with this colleague already chosen.
  const proposeTo = (t: Therapist) =>
    go('new', {
      picked: [t.id],
      // "All" means each skill is a must-have; "Any" only says which ones would help.
      ...(matchAll ? { required: skills, preferred: [] } : { required: [], preferred: skills }),
      program: program !== 'all' ? program : t.programs[0],
      ...(lang !== 'any' && { language: lang }),
    })
  const withCapacity = state.team.filter((t) => t.accepting).length

  return (
    <div className="space-y-8">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-3xl">Team</h1>
        <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
          {list.length}/{state.team.length} · {withCapacity} with capacity
        </p>
      </div>

      <section aria-label="Filters" className="flex flex-wrap items-center gap-3 border-y py-3">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="pl-9" aria-label="Search clinicians" />
        </div>
        <ToggleGroup type="single" value={program} onValueChange={(v) => setProgram((v || 'all') as ProgramId | 'all')} variant="outline" aria-label="Program">
          <ToggleGroupItem value="all" className="px-3">All</ToggleGroupItem>
          {(Object.keys(PROGRAMS) as ProgramId[]).map((id) => (
            <ToggleGroupItem key={id} value={id} className="px-3">
              {PROGRAMS[id].short}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Select value={lang} onValueChange={setLang}>
          <SelectTrigger className="w-36" aria-label="Filter by language">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">Any language</SelectItem>
            {LANGUAGES.map((l) => (
              <SelectItem key={l} value={l}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 px-1">
          <Switch id="accepting" checked={acceptingOnly} onCheckedChange={setAcceptingOnly} />
          <Label htmlFor="accepting" className="text-sm font-normal">
            Has capacity
          </Label>
        </div>
        {filtered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQ('')
              setProgram('all')
              setLang('any')
              setSkills([])
              setAcceptingOnly(false)
            }}
          >
            <X /> Clear
          </Button>
        )}
      </section>

      <div className="-mt-4 flex flex-wrap items-center gap-2">
        <SkillPicker label="Skills" value={skills} onChange={setSkills} />
        {skills.length > 1 && (
          <ToggleGroup type="single" size="sm" variant="outline" value={matchAll ? 'all' : 'any'} onValueChange={(v) => v && setMatchAll(v === 'all')} aria-label="Skill match">
            <ToggleGroupItem value="all" className="px-3 text-xs">All</ToggleGroupItem>
            <ToggleGroupItem value="any" className="px-3 text-xs">Any</ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>

      <motion.ul layout className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence initial={false}>
          {list.map((t) => (
            <motion.li
              key={t.id}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 38 }}
            >
              <TherapistCard
                t={t}
                you={t.id === state.viewerId}
                highlight={skills}
                onOpen={() => setOpenId(t.id)}
                onPropose={skills.length > 0 && t.id !== state.viewerId ? () => proposeTo(t) : undefined}
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
      {list.length === 0 && (
        <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">No matches</div>
      )}

      <TherapistSheet therapist={open} onOpenChange={(o) => !o && setOpenId(null)} />
    </div>
  )
}

function TherapistCard({
  t,
  you,
  highlight,
  onOpen,
  onPropose,
}: {
  t: Therapist
  you: boolean
  highlight: string[]
  onOpen: () => void
  onPropose?: () => void
}) {
  const picked = (id: string) => (highlight.includes(id) ? 9 : 0)
  const top = Object.entries(t.skills)
    .sort((a, b) => picked(b[0]) - picked(a[0]) || b[1] - a[1])
    .slice(0, Math.max(4, highlight.filter((id) => t.skills[id]).length))
  const more = Object.keys(t.skills).length - top.length
  return (
    <div className="group/card relative h-full">
      <button
        onClick={onOpen}
        className={cn(
          'group flex h-full w-full flex-col gap-4 rounded-lg border bg-card p-5 text-left outline-none transition-colors duration-200 hover:border-foreground/40 hover:bg-secondary/40 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]',
          onPropose && 'pb-16 group-hover/card:border-foreground/40 group-hover/card:bg-secondary/40',
        )}
        aria-label={`${t.name}, ${t.role}. Open profile`}
      >
        <div className="flex items-start gap-3">
          <TherapistAvatar t={t} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base">{t.name}</h2>
              {you && <Badge>You</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">
              {t.credential} · {t.role} · {t.pronouns}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {top.map(([id, lvl]) => (
            <SkillChip key={id} name={SKILL_BY_ID[id].name} level={lvl as Level} required={highlight.includes(id)} />
          ))}
          {more > 0 && <span className="self-center text-xs text-muted-foreground">+{more}</span>}
        </div>
        <div className="mt-auto space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{t.languages.join(', ')}</span>
            <span className="flex items-center gap-2">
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
            </span>
          </div>
          <CapacityStatus t={t} />
        </div>
      </button>
      {onPropose && (
        <Button
          size="sm"
          variant="outline"
          onClick={onPropose}
          className="absolute right-5 bottom-4 left-5 hover:border-primary hover:bg-primary hover:text-primary-foreground"
          aria-label={`Propose a transfer to ${t.name}`}
        >
          <ArrowRightLeft /> Propose transfer
        </Button>
      )}
    </div>
  )
}

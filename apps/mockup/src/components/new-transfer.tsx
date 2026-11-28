import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, ChevronDown, ListOrdered, Send, Shield, Sparkles, Users2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { SkillPicker } from '@/components/skill-picker'
import { AvailabilityGrid } from '@/components/availability'
import { CandidateCard } from '@/components/candidate-card'
import { TherapistAvatar } from '@/components/bits'
import { LANGUAGES, PROGRAMS, type ProgramId } from '@/data/taxonomy'
import type { Transfer } from '@/data/seed'
import { rankCandidates, type Needs } from '@/lib/match'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import type { Route } from '@/App'

const REASONS = ['Clinical fit', 'Clinician capacity', 'Scheduling', 'Language or format', 'Clinician leaving', 'Client request', 'Other']

const PRESETS: { label: string; needs: Partial<Needs> }[] = [
  { label: 'Eating disorder + body image', needs: { required: ['ed-restrictive', 'body-image'], preferred: ['dbt'], program: 'individual' } },
  { label: 'Trauma, body-centered', needs: { required: ['trauma', 'somatic'], preferred: ['polyvagal'], program: 'somatic' } },
  { label: 'Couple rebuilding trust', needs: { required: ['couples', 'infidelity'], preferred: ['gottman', 'eft'], program: 'couples' } },
  { label: 'OCD / exposure work', needs: { required: ['ocd', 'erp'], preferred: ['anxiety'], program: 'individual' } },
  { label: 'Gender-affirming identity work', needs: { required: ['identity', 'gender'], preferred: ['lgbtq'], program: 'individual' } },
  { label: 'Grief & life transition', needs: { required: ['grief', 'transitions'], preferred: [], program: 'individual' } },
]

/** What another view can hand the form: needs, plus colleagues already chosen. */
export type Draft = Partial<Needs> & { picked?: string[] }

const EMPTY: Needs = { required: [], preferred: [], language: 'English', format: 'either', slots: [], program: 'individual' }

export function NewTransferView({ draft, go }: { draft?: Draft; go: (r: Route) => void }) {
  const { state, dispatch } = useStore()
  const me = state.team.find((t) => t.id === state.viewerId)!
  const { picked: draftPicked = [], ...draftNeeds } = draft ?? {}
  const [needs, setNeeds] = useState<Needs>({ ...EMPTY, ...draftNeeds })
  const [clientRef, setClientRef] = useState('')
  const [reason, setReason] = useState(REASONS[0])
  const [context, setContext] = useState('')
  const [urgency, setUrgency] = useState<Transfer['urgency']>('routine')
  const [mode, setMode] = useState<Transfer['mode']>('sequential')
  const [picked, setPicked] = useState<string[]>(draftPicked)
  const [showBlocked, setShowBlocked] = useState(false)

  const set = <K extends keyof Needs>(k: K, v: Needs[K]) => setNeeds((n) => ({ ...n, [k]: v }))
  const ranked = useMemo(() => rankCandidates(state.team, me.id, needs), [state.team, me.id, needs])
  const viable = ranked.filter((m) => !m.blockers.length)
  const blocked = ranked.filter((m) => m.blockers.length)
  const hasNeeds = needs.required.length + needs.preferred.length > 0
  // Drop picks that a needs change has just ruled out.
  const pickedValid = picked.filter((id) => viable.some((m) => m.therapist.id === id))
  // Someone proposed from the registry who can't take this client as set up.
  const proposedBlocked = blocked.filter((m) => draftPicked.includes(m.therapist.id))

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p.filter((x) => pickedValid.includes(x)), id]))

  const send = () => {
    if (!clientRef.trim()) return toast.error('Add client initials')
    if (!pickedValid.length) return toast.error('Pick a colleague')
    const names = pickedValid.map((id) => state.team.find((t) => t.id === id)!.name.split(' ')[0])
    const transfer: Transfer = {
      id: `T-${1043 + state.transfers.length}`,
      clientRef: clientRef.trim(),
      fromId: me.id,
      reason,
      context: context.trim(),
      urgency,
      mode,
      needs,
      candidates: pickedValid.map((id, i) => ({
        therapistId: id,
        score: viable.find((m) => m.therapist.id === id)!.score,
        status: mode === 'parallel' || i === 0 ? 'pending' : 'queued',
      })),
      status: 'open',
      createdAt: new Date().toISOString(),
      log: [
        {
          at: new Date().toISOString(),
          text: `${me.name.split(' ')[0]} asked ${names.join(mode === 'sequential' ? ', then ' : ' and ')} ${mode === 'sequential' ? '(one at a time)' : '(all at once)'}`,
        },
      ],
    }
    dispatch({ type: 'create', transfer })
    toast.success(`Sent to ${names.join(', ')}`)
    go('transfers')
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl">New transfer</h1>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* ——— needs ——— */}
        <form className="space-y-6 rounded-lg border bg-card p-5 sm:p-6 lg:sticky lg:top-24 lg:self-start" onSubmit={(e) => (e.preventDefault(), send())}>
          <div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Templates">
              <Sparkles className="size-4 text-primary" aria-hidden />
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setNeeds((n) => ({ ...n, ...p.needs }))}
                  className="rounded-sm border px-2.5 py-1 text-xs transition-colors outline-none hover:border-primary hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="client" className="flex items-center gap-1.5">
                Client <Shield className="size-3.5 text-muted-foreground" aria-label="Initials only, no clinical details" />
              </Label>
              <Input id="client" value={clientRef} onChange={(e) => setClientRef(e.target.value)} placeholder="Initials" maxLength={16} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reason">Reason</Label>
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger id="reason" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REASONS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Program</legend>
            <ToggleGroup type="single" variant="outline" value={needs.program} onValueChange={(v) => v && set('program', v as ProgramId)} className="w-full">
              {(Object.keys(PROGRAMS) as ProgramId[]).map((p) => (
                <ToggleGroupItem key={p} value={p} className="flex-1 text-xs sm:text-sm">
                  {PROGRAMS[p].short}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Must have</legend>
            <SkillPicker label="Add" value={needs.required} onChange={(v) => set('required', v)} exclude={needs.preferred} />
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Nice to have</legend>
            <SkillPicker label="Add" tone="muted" value={needs.preferred} onChange={(v) => set('preferred', v)} exclude={needs.required} />
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="lang">Language</Label>
              <Select value={needs.language} onValueChange={(v) => set('language', v)}>
                <SelectTrigger id="lang" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((l) => (
                    <SelectItem key={l} value={l}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <fieldset className="space-y-1.5">
              <legend className="mb-1.5 text-sm font-medium">Format</legend>
              <ToggleGroup type="single" variant="outline" value={needs.format} onValueChange={(v) => v && set('format', v as Needs['format'])} className="w-full">
                <ToggleGroupItem value="either" className="flex-1 text-xs">Either</ToggleGroupItem>
                <ToggleGroupItem value="in-person" className="flex-1 text-xs">In person</ToggleGroupItem>
                <ToggleGroupItem value="telehealth" className="flex-1 text-xs">Telehealth</ToggleGroupItem>
              </ToggleGroup>
            </fieldset>
          </div>

          <fieldset className="space-y-2">
            <legend className="flex w-full items-baseline justify-between text-sm font-medium">
              Client hours
              {needs.slots.length > 0 && (
                <button type="button" className="text-xs font-normal text-primary hover:underline hover:underline-offset-4" onClick={() => set('slots', [])}>
                  Clear
                </button>
              )}
            </legend>
            <AvailabilityGrid value={needs.slots} onChange={(v) => set('slots', v)} />
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Urgency</legend>
            <ToggleGroup type="single" variant="outline" value={urgency} onValueChange={(v) => v && setUrgency(v as Transfer['urgency'])} className="w-full">
              <ToggleGroupItem value="routine" className="flex-1 text-xs">Routine</ToggleGroupItem>
              <ToggleGroupItem value="soon" className="flex-1 text-xs">Soon</ToggleGroupItem>
              <ToggleGroupItem value="urgent" className="flex-1 text-xs">Urgent</ToggleGroupItem>
            </ToggleGroup>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="ctx">Note</Label>
            <Textarea id="ctx" value={context} onChange={(e) => setContext(e.target.value)} rows={2} placeholder="Optional" />
          </div>
        </form>

        {/* ——— candidates ——— */}
        <section aria-labelledby="cands" className="space-y-3 pb-40">
          <div className="flex items-baseline justify-between">
            <h2 id="cands" className="text-xl font-semibold">
              Matches
            </h2>
            <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
              {viable.length}
            </span>
          </div>
          {proposedBlocked.map((m) => (
            <div key={m.therapist.id} role="status" className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              {m.therapist.name} can't be asked as set up: {m.blockers.join(', ')}
            </div>
          ))}
          {!hasNeeds && (
            <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">Add skills to rank</div>
          )}
          <motion.ul layout className="space-y-3">
            <AnimatePresence initial={false}>
              {viable.map((m, i) => (
                <motion.li key={m.therapist.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 36 }}>
                  <CandidateCard m={m} rank={i} order={pickedValid.indexOf(m.therapist.id)} onToggle={() => toggle(m.therapist.id)} disabled={pickedValid.length >= 3} />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
          {blocked.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowBlocked(!showBlocked)}
                aria-expanded={showBlocked}
                className="flex items-center gap-1 rounded text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronDown className={cn('size-4 transition-transform duration-200', showBlocked && 'rotate-180')} aria-hidden />
                Unavailable ({blocked.length})
              </button>
              {showBlocked && (
                <ul className="mt-3 space-y-2">
                  {blocked.map((m) => (
                    <li key={m.therapist.id}>
                      <CandidateCard m={m} rank={-1} order={-1} onToggle={() => {}} disabled />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>

      {/* ——— send bar ——— */}
      <AnimatePresence>
        {pickedValid.length > 0 && (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            className="fixed inset-x-0 bottom-4 z-20 px-4"
          >
            <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 rounded-lg border border-foreground bg-popover p-2.5">
              <ol className="flex flex-wrap items-center gap-1.5" aria-label="Colleagues to ask, in order">
                {pickedValid.map((id, i) => {
                  const t = state.team.find((x) => x.id === id)!
                  return (
                    <li key={id} className="flex items-center gap-1.5 text-sm">
                      {i > 0 && <ArrowRight className={cn('size-3.5 text-muted-foreground', mode === 'parallel' && 'opacity-0')} aria-hidden />}
                      <TherapistAvatar t={t} size="sm" />
                      <span className="font-medium max-sm:sr-only">{t.name.split(' ')[0]}</span>
                    </li>
                  )
                })}
              </ol>
              <ToggleGroup type="single" size="sm" variant="outline" value={mode} onValueChange={(v) => v && setMode(v as Transfer['mode'])} aria-label="How to ask" className="ml-auto">
                <ToggleGroupItem value="sequential" className="gap-1.5 px-2.5 text-xs">
                  <ListOrdered className="size-3.5" aria-hidden /> <span className="max-sm:sr-only">One at a time</span>
                </ToggleGroupItem>
                <ToggleGroupItem value="parallel" className="gap-1.5 px-2.5 text-xs">
                  <Users2 className="size-3.5" aria-hidden /> <span className="max-sm:sr-only">All at once</span>
                </ToggleGroupItem>
              </ToggleGroup>
              <Button onClick={send}>
                <Send /> Send
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

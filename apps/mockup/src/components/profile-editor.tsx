import { useState } from 'react'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { AvailabilityGrid } from '@/components/availability'
import { GROUPS, LANGUAGES, LEVELS, PROGRAMS, SKILLS, type Format, type Level, type ProgramId, type SkillGroup } from '@/data/taxonomy'
import type { Therapist } from '@/data/therapists'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

type FormatChoice = 'in-person' | 'telehealth' | 'both'
const toChoice = (f: Format[]): FormatChoice => (f.length === 2 ? 'both' : f[0] ?? 'both')
const fromChoice = (c: FormatChoice): Format[] => (c === 'both' ? ['in-person', 'telehealth'] : [c])

/** The signed-in clinician edits their own profile here; the registry sheet is read-only. */
export function ProfileEditor({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { state } = useStore()
  const me = state.team.find((t) => t.id === state.viewerId)
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-xl">
        {/* Keyed so the draft starts fresh from saved data each time it opens or the viewer changes. */}
        {me && open && <Form key={me.id} me={me} close={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  )
}

function Form({ me, close }: { me: Therapist; close: () => void }) {
  const { dispatch } = useStore()
  const [d, setD] = useState<Therapist>(() => structuredClone(me))
  const [filter, setFilter] = useState('')
  const set = <K extends keyof Therapist>(k: K, v: Therapist[K]) => setD((p) => ({ ...p, [k]: v }))

  const missing = [!d.name.trim() && 'a name', !d.programs.length && 'a program', !d.languages.length && 'a language'].filter(Boolean)

  const save = () => {
    const { id: _id, ...patch } = { ...d, name: d.name.trim() }
    dispatch({ type: 'therapist', therapistId: me.id, patch })
    toast('Profile saved')
    close()
  }

  return (
    <>
      <SheetHeader className="border-b p-6">
        <SheetTitle className="text-2xl">Edit your profile</SheetTitle>
        <SheetDescription>Colleagues see this when picking who to transfer a client to.</SheetDescription>
      </SheetHeader>

      <div className="space-y-6 p-6">
        <section className="grid gap-4 sm:grid-cols-2">
          <Field id="pf-name" label="Name" className="sm:col-span-2">
            <Input id="pf-name" value={d.name} onChange={(e) => set('name', e.target.value)} />
          </Field>
          <Field id="pf-title" label="Title">
            <Input id="pf-title" value={d.role} onChange={(e) => set('role', e.target.value)} />
          </Field>
          <Field id="pf-cred" label="Credential">
            <Input id="pf-cred" value={d.credential} onChange={(e) => set('credential', e.target.value)} />
          </Field>
          <Field id="pf-pron" label="Pronouns">
            <Input id="pf-pron" value={d.pronouns} onChange={(e) => set('pronouns', e.target.value)} />
          </Field>
          <div className="flex items-end gap-2 pb-2">
            <Switch id="pf-sup" checked={!!d.supervised} onCheckedChange={(v) => set('supervised', v)} />
            <Label htmlFor="pf-sup" className="font-normal">
              Practicing under supervision
            </Label>
          </div>
          <Field id="pf-bio" label="Bio" className="sm:col-span-2">
            <Textarea id="pf-bio" rows={3} value={d.bio} onChange={(e) => set('bio', e.target.value)} />
          </Field>
        </section>

        <Separator />

        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-md border p-3">
            <div>
              <Label htmlFor="pf-cap">Has capacity</Label>
              <p className="text-xs text-muted-foreground">Open to taking new clients right now</p>
            </div>
            <Switch id="pf-cap" checked={d.accepting} onCheckedChange={(v) => set('accepting', v)} />
          </div>

          <Group label="Format">
            <ToggleGroup type="single" variant="outline" value={toChoice(d.formats)} onValueChange={(v) => v && set('formats', fromChoice(v as FormatChoice))} aria-label="Format">
              <ToggleGroupItem value="in-person" className="px-3">In person</ToggleGroupItem>
              <ToggleGroupItem value="telehealth" className="px-3">Telehealth</ToggleGroupItem>
              <ToggleGroupItem value="both" className="px-3">Both</ToggleGroupItem>
            </ToggleGroup>
          </Group>

          <Group label="Programs">
            <ToggleGroup type="multiple" variant="outline" value={d.programs} onValueChange={(v) => set('programs', v as ProgramId[])} aria-label="Programs" className="flex-wrap">
              {(Object.keys(PROGRAMS) as ProgramId[]).map((id) => (
                <ToggleGroupItem key={id} value={id} className="px-3">
                  {PROGRAMS[id].short}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </Group>

          <Group label="Languages">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Languages">
              {LANGUAGES.map((l) => {
                const on = d.languages.includes(l)
                return (
                  <Button
                    key={l}
                    type="button"
                    size="sm"
                    variant={on ? 'default' : 'outline'}
                    aria-pressed={on}
                    onClick={() => set('languages', on ? d.languages.filter((x) => x !== l) : [...d.languages, l])}
                  >
                    {l}
                  </Button>
                )
              })}
            </div>
          </Group>

          <Group label="Hours">
            <AvailabilityGrid value={d.slots} onChange={(v) => set('slots', v)} />
          </Group>
        </section>

        <Separator />

        <section className="space-y-4">
          <h3 className="text-lg font-semibold">Skills</h3>
          <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search…" aria-label="Find a skill" />
          {(Object.keys(GROUPS) as SkillGroup[]).map((g) => {
            const rows = SKILLS.filter((s) => s.group === g && s.name.toLowerCase().includes(filter.toLowerCase()))
            if (!rows.length) return null
            return (
              <div key={g}>
                <h4 className="mb-1.5 text-xs font-semibold text-muted-foreground">{GROUPS[g]}</h4>
                <ul className="divide-y rounded-md border">
                  {rows.map((s) => {
                    const lvl = (d.skills[s.id] ?? 0) as Level
                    return (
                      <li key={s.id} className="flex min-h-11 items-center justify-between gap-3 px-3 py-1.5 text-sm transition-colors hover:bg-muted">
                        <span className={cn(lvl === 0 && 'text-muted-foreground')}>{s.name}</span>
                        <ToggleGroup
                          type="single"
                          size="sm"
                          variant="outline"
                          value={String(lvl)}
                          onValueChange={(v) => {
                            if (!v) return
                            const skills = { ...d.skills }
                            if (v === '0') delete skills[s.id]
                            else skills[s.id] = Number(v) as Level
                            set('skills', skills)
                          }}
                          aria-label={`${s.name} level`}
                        >
                          <ToggleGroupItem value="0" className="px-2 text-xs" aria-label="Not listed">
                            –
                          </ToggleGroupItem>
                          {([1, 2, 3] as const).map((l) => (
                            <ToggleGroupItem key={l} value={String(l)} title={LEVELS[l].hint} className="px-2 text-xs data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
                              {LEVELS[l].label}
                            </ToggleGroupItem>
                          ))}
                        </ToggleGroup>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </section>
      </div>

      <SheetFooter className="sticky bottom-0 flex-row items-center justify-end gap-2 border-t bg-background p-4">
        {missing.length > 0 && <p className="mr-auto text-xs text-muted-foreground">Add {missing.join(', ')}</p>}
        <Button variant="ghost" onClick={close}>
          Cancel
        </Button>
        <Button onClick={save} disabled={missing.length > 0}>
          Save
        </Button>
      </SheetFooter>
    </>
  )
}

function Field({ id, label, className, children }: { id: string; label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  )
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      {children}
    </div>
  )
}

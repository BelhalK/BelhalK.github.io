import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { GROUPS, SKILLS, SKILL_BY_ID, type SkillGroup } from '@/data/taxonomy'
import { cn } from '@/lib/utils'

export function SkillPicker({
  label,
  value,
  onChange,
  exclude = [],
  tone = 'primary',
}: {
  label: string
  value: string[]
  onChange: (v: string[]) => void
  exclude?: string[]
  tone?: 'primary' | 'muted'
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const available = SKILLS.filter((s) => !value.includes(s.id) && !exclude.includes(s.id) && s.name.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((id) => (
        <span
          key={id}
          className={cn(
            'inline-flex items-center gap-1 rounded-sm py-0.5 pr-0.5 pl-2.5 text-sm animate-in fade-in-0 zoom-in-95 duration-150',
            tone === 'primary' ? 'bg-primary text-primary-foreground' : 'border bg-card',
          )}
        >
          {SKILL_BY_ID[id].name}
          <button
            type="button"
            onClick={() => onChange(value.filter((x) => x !== id))}
            className="grid size-6 place-items-center rounded-sm outline-none hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/10"
            aria-label={`Remove ${SKILL_BY_ID[id].name}`}
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <Popover open={open} onOpenChange={(o) => (setOpen(o), setQ(''))}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="h-8 border-dashed hover:border-solid hover:border-primary hover:text-primary">
            <Plus /> {value.length ? 'Add' : label}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start">
          <div className="border-b p-2">
            <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search skills…" aria-label="Search skills" className="h-8" />
          </div>
          <div className="max-h-72 overflow-y-auto p-1">
            {(Object.keys(GROUPS) as SkillGroup[]).map((g) => {
              const items = available.filter((s) => s.group === g)
              if (!items.length) return null
              return (
                <div key={g} role="group" aria-label={GROUPS[g]}>
                  <p className="px-2 pt-2 pb-1 text-[11px] font-medium text-muted-foreground">{GROUPS[g]}</p>
                  {items.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onChange([...value, s.id])}
                      className="block w-full rounded-sm px-2 py-1.5 text-left text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent"
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )
            })}
            {!available.length && <p className="p-3 text-sm text-muted-foreground">No skills match.</p>}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

import { useState } from 'react'
import { ArrowLeftRight, Leaf, LayoutGrid, Moon, Plus, RotateCcw, Sun, UserPen, Users } from 'lucide-react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TherapistAvatar } from '@/components/bits'
import { ProfileEditor } from '@/components/profile-editor'
import { useTheme } from '@/lib/theme'
import { incomingFor, useStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import type { Route } from '@/App'

const NAV: { id: Route; label: string; icon: typeof Users }[] = [
  { id: 'registry', label: 'Registry', icon: Users },
  { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
  { id: 'coverage', label: 'Coverage', icon: LayoutGrid },
]

export function Header({ route, go }: { route: Route; go: (r: Route) => void }) {
  const { theme, toggle } = useTheme()
  const { state, dispatch } = useStore()
  const waiting = incomingFor(state, state.viewerId).length
  const [editing, setEditing] = useState(false)

  return (
    <header className="sticky top-0 z-30 border-b bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-1.5 px-3 sm:gap-3 sm:px-4 sm:px-6 lg:px-8">
        <a href="#/registry" aria-label="Care team registry, home" className="flex shrink-0 items-center gap-2.5 sm:mr-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
            <Leaf className="size-4" />
          </span>
        </a>

        <nav aria-label="Main" className="flex items-center sm:gap-1">
          {NAV.map(({ id, label, icon: Icon }) => {
            const active = route === id
            return (
              <a
                key={id}
                href={`#/${id}`}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex items-center gap-1 rounded-md px-2 py-2 sm:gap-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:px-3',
                  active ? 'text-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
              >
                <Icon className="size-4" aria-hidden />
                <span className="hidden md:inline">{label}</span>
                <span className="sr-only md:hidden">{label}</span>
                {id === 'transfers' && waiting > 0 && (
                  <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground tabular-nums">
                    {waiting}
                    <span className="sr-only"> waiting on you</span>
                  </span>
                )}
                {active && (
                  <motion.span layoutId="nav-underline" transition={{ type: 'spring', stiffness: 500, damping: 40 }} className="absolute inset-x-2 -bottom-[13px] h-0.5 bg-foreground" />
                )}
              </a>
            )
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Select value={state.viewerId} onValueChange={(id) => dispatch({ type: 'viewer', id })}>
            <SelectTrigger aria-label="Viewing as" className="h-9 w-auto gap-2 pl-1.5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              <SelectGroup>
                <SelectLabel>View as</SelectLabel>
                {state.team.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    <span className="flex items-center gap-2">
                      <TherapistAvatar t={t} size="sm" />
                      <span className="in-data-[slot=select-value]:max-sm:sr-only">{t.name.split(' ')[0]}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Button size="sm" onClick={() => go('new')} className="hidden sm:inline-flex">
            <Plus /> Transfer
          </Button>
          <Button size="icon" onClick={() => go('new')} className="sm:hidden" aria-label="New transfer">
            <Plus />
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
                {theme === 'dark' ? <Sun /> : <Moon />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={() => setEditing(true)} aria-label="Edit my profile">
                <UserPen />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Edit my profile</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="max-sm:hidden"
                aria-label="Reset demo data"
                onClick={() => {
                  dispatch({ type: 'reset' })
                  toast('Reset')
                }}
              >
                <RotateCcw />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Reset demo data</TooltipContent>
          </Tooltip>
        </div>
      </div>
      <ProfileEditor open={editing} onOpenChange={setEditing} />
    </header>
  )
}

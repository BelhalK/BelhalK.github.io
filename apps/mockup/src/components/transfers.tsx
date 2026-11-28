import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, CheckCircle2, CircleDashed, Clock, Hourglass, Inbox, RefreshCw, X, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ScoreRing, SkillChip, TherapistAvatar, relDay } from '@/components/bits'
import { PROGRAMS, SKILL_BY_ID, type Level } from '@/data/taxonomy'
import type { Candidate, Transfer, TransferStatus } from '@/data/seed'
import { DIRECTOR_ID } from '@/data/therapists'
import { scoreOne, type Needs } from '@/lib/match'
import { incomingFor, useStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import type { Route } from '@/App'

const COLUMNS: { id: string; label: string; statuses: TransferStatus[]; icon: typeof Clock }[] = [
  { id: 'asking', label: 'Asking', statuses: ['open'], icon: Hourglass },
  { id: 'handoff', label: 'Handoff', statuses: ['handoff'], icon: RefreshCw },
  { id: 'done', label: 'Done', statuses: ['completed'], icon: CheckCircle2 },
  { id: 'attention', label: 'Unmatched', statuses: ['unmatched', 'cancelled'], icon: XCircle },
]

const URGENCY: Record<Transfer['urgency'], { label: string; cls: string }> = {
  routine: { label: 'Routine', cls: 'border-border bg-transparent text-muted-foreground' },
  soon: { label: 'Soon', cls: 'bg-accent text-accent-foreground' },
  urgent: { label: 'Urgent', cls: 'bg-foreground text-background' },
}

export function TransfersView({ go }: { go: (r: Route, prefill?: Partial<Needs>) => void }) {
  const { state } = useStore()
  const [scope, setScope] = useState<'mine' | 'all'>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const me = state.team.find((t) => t.id === state.viewerId)!
  const incoming = incomingFor(state, me.id)
  const involves = (t: Transfer) => t.fromId === me.id || t.candidates.some((c) => c.therapistId === me.id)
  const shown = state.transfers.filter((t) => scope === 'all' || involves(t))
  const open = state.transfers.find((t) => t.id === openId)

  return (
    <div className="space-y-10">
      <h1 className="text-3xl">Transfers</h1>

      <section aria-labelledby="inbox" className="space-y-3">
        <h2 id="inbox" className="flex items-center gap-2 text-xl font-semibold">
          <Inbox className="size-5 text-primary" aria-hidden /> For you
        </h2>
        {incoming.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">All clear</p>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            <AnimatePresence initial={false}>
              {incoming.map((t) => (
                <motion.li key={t.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ type: 'spring', stiffness: 420, damping: 38 }}>
                  <IncomingCard tr={t} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

      <section aria-labelledby="board" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="board" className="text-xl font-semibold">
            All
          </h2>
          <ToggleGroup type="single" size="sm" variant="outline" value={scope} onValueChange={(v) => v && setScope(v as 'mine' | 'all')} aria-label="Show">
            <ToggleGroupItem value="all" className="px-3 text-xs">Everyone</ToggleGroupItem>
            <ToggleGroupItem value="mine" className="px-3 text-xs">Mine</ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const items = shown.filter((t) => col.statuses.includes(t.status))
            return (
              <div key={col.id} className="rounded-lg bg-muted p-2">
                <h3 className="mb-2 flex items-center gap-2 px-1.5 pt-1 text-sm font-semibold">
                  <col.icon className="size-4 text-muted-foreground" aria-hidden />
                  {col.label}
                  <span className="ml-auto text-xs text-muted-foreground tabular-nums">{items.length}</span>
                </h3>
                <ul className="space-y-2">
                  {items.map((t) => (
                    <motion.li key={t.id} layout layoutId={`tr-${t.id}`} transition={{ type: 'spring', stiffness: 420, damping: 38 }}>
                      <BoardCard tr={t} onOpen={() => setOpenId(t.id)} />
                    </motion.li>
                  ))}
                  {!items.length && <li className="px-1 py-4 text-center text-xs text-muted-foreground">–</li>}
                </ul>
              </div>
            )
          })}
        </div>
      </section>

      <TransferSheet tr={open} onClose={() => setOpenId(null)} go={go} />
    </div>
  )
}

function useName() {
  const { state } = useStore()
  return (id: string) => state.team.find((t) => t.id === id)!
}

function IncomingCard({ tr }: { tr: Transfer }) {
  const { state, dispatch } = useStore()
  const who = useName()
  const me = who(state.viewerId)
  const from = who(tr.fromId)
  const m = scoreOne(me, tr.needs)
  const [declining, setDeclining] = useState(false)
  const [note, setNote] = useState('')

  const respond = (accept: boolean) => {
    dispatch({ type: 'respond', transferId: tr.id, therapistId: me.id, accept, note: note.trim() || undefined })
    toast.success(accept ? `Accepted ${tr.clientRef}` : 'Declined')
  }

  return (
    <article className="relative h-full space-y-4 rounded-lg border border-primary bg-card p-5">
      <header className="flex items-start gap-3">
        <TherapistAvatar t={from} />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">
            {from.name} · {relDay(tr.createdAt)}
          </p>
          <h3 className="text-lg">{tr.clientRef}</h3>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge className={URGENCY[tr.urgency].cls}>{URGENCY[tr.urgency].label}</Badge>
            <Badge variant="outline">{PROGRAMS[tr.needs.program].short}</Badge>
          </div>
        </div>
        <ScoreRing score={m.score} size={48} />
      </header>
      {tr.context && <blockquote className="rounded-md bg-muted px-3 py-2 text-sm">{tr.context}</blockquote>}
      <div>
        <div className="flex flex-wrap gap-1.5">
          {m.hits.map((h) => (
            <SkillChip key={h.id} name={h.name} level={h.level} missing={h.level === 0} required={h.required} />
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {tr.needs.language} · {tr.needs.format === 'either' ? 'Any format' : tr.needs.format === 'in-person' ? 'In person' : 'Telehealth'}
      </p>
      {declining ? (
        <div className="space-y-2">
          <Textarea autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason (optional)" rows={2} aria-label="Note for the requester" />
          <div className="flex gap-2">
            <Button size="sm" className="bg-foreground text-background hover:bg-foreground/85" onClick={() => respond(false)}>
              Decline
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setDeclining(false)}>
              Back
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button onClick={() => respond(true)}>
            <Check /> Accept
          </Button>
          <Button variant="outline" onClick={() => setDeclining(true)}>
            <X /> Decline
          </Button>
        </div>
      )}
    </article>
  )
}

function CandidateChain({ cands }: { cands: Candidate[] }) {
  const who = useName()
  const icon = (c: Candidate) =>
    c.status === 'accepted' ? (
      <CheckCircle2 className="size-3.5 text-primary" aria-hidden />
    ) : c.status === 'declined' ? (
      <XCircle className="size-3.5 text-muted-foreground" aria-hidden />
    ) : c.status === 'pending' ? (
      <Clock className="size-3.5 text-foreground" aria-hidden />
    ) : (
      <CircleDashed className="size-3.5 text-muted-foreground" aria-hidden />
    )
  return (
    <ol className="flex flex-wrap items-center gap-1 text-xs">
      {cands.map((c, i) => (
        <li key={c.therapistId} className={cn('flex items-center gap-1', c.status === 'withdrawn' && 'text-muted-foreground line-through')}>
          {i > 0 && <ArrowRight className="size-3 text-muted-foreground" aria-hidden />}
          {icon(c)}
          <span>
            {who(c.therapistId).name.split(' ')[0]}
            <span className="sr-only"> ({c.status})</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

function BoardCard({ tr, onOpen }: { tr: Transfer; onOpen: () => void }) {
  const who = useName()
  const from = who(tr.fromId)
  return (
    <button
      onClick={onOpen}
      className="w-full space-y-2 rounded-md border bg-card p-3 text-left text-sm transition-colors duration-200 outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]"
    >
      <div className="flex items-center gap-2">
        <span className="font-semibold tracking-tight">{tr.clientRef}</span>
        <span className="text-xs text-muted-foreground">{tr.id}</span>
        {tr.urgency !== 'routine' && <Badge className={cn('ml-auto', URGENCY[tr.urgency].cls)}>{URGENCY[tr.urgency].label}</Badge>}
      </div>
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <TherapistAvatar t={from} size="sm" /> from {from.name.split(' ')[0]} · {relDay(tr.createdAt)}
      </div>
      <div className="flex flex-wrap gap-1">
        {tr.needs.required.map((id) => (
          <span key={id} className="rounded-sm border px-1.5 py-0.5 text-[11px] text-foreground">
            {SKILL_BY_ID[id].name}
          </span>
        ))}
      </div>
      <CandidateChain cands={tr.candidates} />
    </button>
  )
}

function TransferSheet({ tr, onClose, go }: { tr?: Transfer; onClose: () => void; go: (r: Route, prefill?: Partial<Needs>) => void }) {
  const { state, dispatch } = useStore()
  const who = useName()
  const viewer = state.viewerId
  const accepted = tr?.candidates.find((c) => c.status === 'accepted')
  const canManage = tr && (tr.fromId === viewer || viewer === DIRECTOR_ID)
  const canComplete = tr?.status === 'handoff' && (canManage || accepted?.therapistId === viewer)

  return (
    <Sheet open={!!tr} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        className="w-full overflow-y-auto sm:max-w-lg"
        // Focus the panel, not its first chip: a focused chip pops its level tooltip on open.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
      >
        {tr && (
          <>
            <SheetHeader className="border-b p-6">
              <SheetTitle className="text-2xl">
                {tr.clientRef} <span className="text-base font-normal text-muted-foreground">· {tr.id}</span>
              </SheetTitle>
              <SheetDescription>
                From {who(tr.fromId).name} · {tr.reason}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-6 p-6">
              {tr.context && <blockquote className="rounded-md bg-muted px-3 py-2 text-sm">{tr.context}</blockquote>}

              <section>
                <h3 className="mb-2 text-sm font-semibold">Asked</h3>
                <ul className="space-y-2">
                  {tr.candidates.map((c) => {
                    const t = who(c.therapistId)
                    return (
                      <li key={c.therapistId} className="rounded-lg border p-3">
                        <div className="flex items-center gap-2">
                          <TherapistAvatar t={t} size="sm" />
                          <span className="font-medium">{t.name}</span>
                          <span className="text-xs text-muted-foreground">fit {c.score}</span>
                          <Badge variant="outline" className="ml-auto capitalize">
                            {c.status === 'queued' ? 'up next' : c.status}
                          </Badge>
                        </div>
                        {c.note && <p className="mt-2 text-sm text-muted-foreground">“{c.note}”</p>}
                      </li>
                    )
                  })}
                </ul>
              </section>

              <section>
                <h3 className="mb-2 text-sm font-semibold">Needs</h3>
                <div className="flex flex-wrap gap-1.5">
                  {tr.needs.required.map((id) => (
                    <SkillChip key={id} name={SKILL_BY_ID[id].name} level={2 as Level} required />
                  ))}
                  {tr.needs.preferred.map((id) => (
                    <span key={id} className="rounded-sm border border-dashed px-2 py-0.5 text-xs">
                      {SKILL_BY_ID[id].name}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {PROGRAMS[tr.needs.program].name} · {tr.needs.language} · {tr.needs.format}
                </p>
              </section>

              {tr.handoffAt && tr.status !== 'cancelled' && (
                <section className="rounded-md bg-accent p-3 text-sm text-accent-foreground">
                  Handoff{' '}
                  <strong>
                    {new Date(tr.handoffAt).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </strong>
                </section>
              )}

              <section>
                <h3 className="mb-2 text-sm font-semibold">History</h3>
                <ol className="space-y-2 border-l pl-4">
                  {tr.log.map((l, i) => (
                    <li key={i} className="relative text-sm">
                      <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-primary" aria-hidden />
                      {l.text}
                      <span className="block text-xs text-muted-foreground">{relDay(l.at)}</span>
                    </li>
                  ))}
                </ol>
              </section>

              <div className="flex flex-wrap gap-2 border-t pt-4">
                {canComplete && (
                  <Button
                    onClick={() => {
                      dispatch({ type: 'complete', transferId: tr.id })
                      toast.success('Done')
                    }}
                  >
                    <Check /> Complete handoff
                  </Button>
                )}
                {(tr.status === 'unmatched' || tr.status === 'cancelled') && canManage && (
                  <Button onClick={() => (onClose(), go('new', tr.needs))}>
                    <RefreshCw /> Retry
                  </Button>
                )}
                {tr.status === 'open' && canManage && (
                  <Button variant="outline" onClick={() => dispatch({ type: 'cancel', transferId: tr.id })}>
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

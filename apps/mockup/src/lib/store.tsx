import { createContext, useContext, useEffect, useReducer, type Dispatch, type ReactNode } from 'react'
import { THERAPISTS, type Therapist } from '@/data/therapists'
import { SEED_TRANSFERS, type Transfer } from '@/data/seed'

export interface State {
  viewerId: string
  team: Therapist[]
  transfers: Transfer[]
}

export type Action =
  | { type: 'viewer'; id: string }
  | { type: 'therapist'; therapistId: string; patch: Partial<Omit<Therapist, 'id'>> }
  | { type: 'create'; transfer: Transfer }
  | { type: 'respond'; transferId: string; therapistId: string; accept: boolean; note?: string }
  | { type: 'complete'; transferId: string }
  | { type: 'cancel'; transferId: string }
  | { type: 'reset' }

const KEY = 'mockup-state-v2'
const now = () => new Date().toISOString()
const name = (s: State, id: string) => s.team.find((t) => t.id === id)?.name.split(' ')[0] ?? id

export const initialState = (): State => ({
  viewerId: 'kenji',
  team: structuredClone(THERAPISTS),
  transfers: structuredClone(SEED_TRANSFERS),
})

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as State
  } catch {
    /* fall through to seed data */
  }
  return initialState()
}

function updateTransfer(s: State, id: string, fn: (t: Transfer) => Transfer): State {
  return { ...s, transfers: s.transfers.map((t) => (t.id === id ? fn(t) : t)) }
}

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'viewer':
      return { ...s, viewerId: a.id }
    case 'therapist':
      return {
        ...s,
        team: s.team.map((t) => {
          if (t.id !== a.therapistId) return t
          const skillsChanged = a.patch.skills && JSON.stringify(a.patch.skills) !== JSON.stringify(t.skills)
          return { ...t, ...a.patch, ...(skillsChanged && { skillsUpdated: now().slice(0, 10) }) }
        }),
      }
    case 'create':
      return { ...s, transfers: [a.transfer, ...s.transfers] }
    case 'respond':
      return updateTransfer(s, a.transferId, (t) => {
        const who = name(s, a.therapistId)
        let candidates = t.candidates.map((c) =>
          c.therapistId === a.therapistId
            ? { ...c, status: a.accept ? ('accepted' as const) : ('declined' as const), note: a.note, respondedAt: now() }
            : c,
        )
        const log = [...t.log]
        if (a.accept) {
          candidates = candidates.map((c) => (c.status === 'pending' || c.status === 'queued' ? { ...c, status: 'withdrawn' } : c))
          const handoff = new Date(Date.now() + 5 * 864e5)
          handoff.setHours(10, 0, 0, 0)
          log.push({ at: now(), text: `${who} accepted; others withdrawn` })
          return { ...t, candidates, status: 'handoff', handoffAt: handoff.toISOString(), log }
        }
        if (t.mode === 'sequential') {
          const next = candidates.findIndex((c) => c.status === 'queued')
          if (next >= 0) {
            candidates[next] = { ...candidates[next], status: 'pending' }
            log.push({ at: now(), text: `${who} declined; asked ${name(s, candidates[next].therapistId)}` })
            return { ...t, candidates, log }
          }
        }
        const anyOpen = candidates.some((c) => c.status === 'pending')
        log.push({ at: now(), text: anyOpen ? `${who} declined` : `${who} declined; nobody left on the list` })
        return { ...t, candidates, status: anyOpen ? 'open' : 'unmatched', log }
      })
    case 'complete': {
      const tr = s.transfers.find((t) => t.id === a.transferId)
      const to = tr?.candidates.find((c) => c.status === 'accepted')?.therapistId
      if (!tr || !to) return s
      return updateTransfer(s, a.transferId, (t) => ({
        ...t,
        status: 'completed',
        log: [...t.log, { at: now(), text: `Warm handoff done; client now with ${name(s, to)}` }],
      }))
    }
    case 'cancel':
      return updateTransfer(s, a.transferId, (t) => ({
        ...t,
        status: 'cancelled',
        candidates: t.candidates.map((c) => (c.status === 'pending' || c.status === 'queued' ? { ...c, status: 'withdrawn' } : c)),
        log: [...t.log, { at: now(), text: 'Request cancelled' }],
      }))
    case 'reset':
      return { ...initialState(), viewerId: s.viewerId }
  }
}

const Ctx = createContext<{ state: State; dispatch: Dispatch<Action> } | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state])
  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore outside StoreProvider')
  return v
}

export const useTherapist = (id: string) => useStore().state.team.find((t) => t.id === id)!

/** Requests waiting on this person's answer. */
export function incomingFor(s: State, id: string) {
  return s.transfers.filter((t) => t.status === 'open' && t.candidates.some((c) => c.therapistId === id && c.status === 'pending'))
}

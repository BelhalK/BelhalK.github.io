import type { Needs } from '@/lib/match'

export type CandidateStatus = 'queued' | 'pending' | 'accepted' | 'declined' | 'withdrawn'
export type TransferStatus = 'open' | 'handoff' | 'completed' | 'cancelled' | 'unmatched'

export interface Candidate {
  therapistId: string
  score: number
  status: CandidateStatus
  note?: string
  respondedAt?: string
}

export interface Transfer {
  id: string
  clientRef: string
  fromId: string
  reason: string
  context: string
  urgency: 'routine' | 'soon' | 'urgent'
  mode: 'sequential' | 'parallel'
  needs: Needs
  candidates: Candidate[]
  status: TransferStatus
  createdAt: string
  handoffAt?: string
  log: { at: string; text: string }[]
}

export const SEED_TRANSFERS: Transfer[] = [
  {
    id: 'T-1042', clientRef: 'R.M.', fromId: 'kenji', reason: 'Clinical fit',
    context: 'Panic is improving; binge eating and body image are now the main focus. Prefers afternoons.',
    urgency: 'soon', mode: 'sequential',
    needs: { required: ['ed-binge', 'body-image'], preferred: ['anxiety', 'dbt'], language: 'English', format: 'telehealth', slots: ['Tue-PM', 'Wed-PM', 'Thu-PM'], program: 'individual' },
    candidates: [
      { therapistId: 'priya', score: 86, status: 'declined', note: 'One spot left and it’s held for an intake from the waitlist. Happy to consult with whoever takes R.M.', respondedAt: '2026-11-17T18:20:00Z' },
      { therapistId: 'lena', score: 74, status: 'pending' },
      { therapistId: 'sol', score: 70, status: 'queued' },
    ],
    status: 'open', createdAt: '2026-11-16T16:00:00Z',
    log: [
      { at: '2026-11-16T16:00:00Z', text: 'Kenji asked Priya, then Lena, then Sol (one at a time)' },
      { at: '2026-11-17T18:20:00Z', text: 'Priya declined; asked Lena' },
    ],
  },
  {
    id: 'T-1039', clientRef: 'J.T.', fromId: 'ruth', reason: 'Scheduling',
    context: 'Combat veteran, intrusive memories resurfacing after a move. Wants in-person EMDR; can only do mornings.',
    urgency: 'routine', mode: 'parallel',
    needs: { required: ['trauma', 'emdr'], preferred: ['veterans'], language: 'English', format: 'in-person', slots: ['Mon-AM', 'Tue-AM', 'Wed-AM'], program: 'individual' },
    candidates: [
      { therapistId: 'daniel', score: 93, status: 'accepted', note: 'Yes. Monday 10am works; let’s do a joint first session.', respondedAt: '2026-11-12T15:00:00Z' },
      { therapistId: 'lena', score: 61, status: 'withdrawn' },
    ],
    status: 'handoff', createdAt: '2026-11-11T19:00:00Z', handoffAt: '2026-11-24T18:00:00Z',
    log: [
      { at: '2026-11-11T19:00:00Z', text: 'Ruth asked Daniel and Lena at the same time' },
      { at: '2026-11-12T15:00:00Z', text: 'Daniel accepted; Lena’s request withdrawn' },
    ],
  },
  {
    id: 'T-1031', clientRef: 'A. & S.', fromId: 'maya', reason: 'Clinician capacity',
    context: 'Couple in a newly open relationship; needs ENM-affirming work. Spanish at home.',
    urgency: 'routine', mode: 'sequential',
    needs: { required: ['couples', 'enm'], preferred: ['gottman'], language: 'Spanish', format: 'either', slots: [], program: 'couples' },
    candidates: [{ therapistId: 'tomas', score: 95, status: 'accepted', note: 'Great fit, thanks.', respondedAt: '2026-10-29T17:00:00Z' }],
    status: 'completed', createdAt: '2026-10-28T17:00:00Z', handoffAt: '2026-11-04T23:00:00Z',
    log: [
      { at: '2026-10-28T17:00:00Z', text: 'Maya asked Tomás' },
      { at: '2026-10-29T17:00:00Z', text: 'Tomás accepted' },
      { at: '2026-11-05T01:00:00Z', text: 'Warm handoff done; client now with Tomás' },
    ],
  },
]

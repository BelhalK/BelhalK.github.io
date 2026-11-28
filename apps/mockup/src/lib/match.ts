import type { Therapist } from '@/data/therapists'
import { SKILL_BY_ID, type Format, type Level, type ProgramId, type Slot } from '@/data/taxonomy'

export interface Needs {
  required: string[]
  preferred: string[]
  language: string
  format: Format | 'either'
  slots: Slot[]
  program: ProgramId
}

export interface SkillHit {
  id: string
  name: string
  level: Level
  required: boolean
}

export interface Match {
  therapist: Therapist
  score: number
  parts: { skills: number; capacity: number; schedule: number; program: number }
  hits: SkillHit[]
  sharedSlots: Slot[]
  blockers: string[]
  notes: string[]
}

export const WEIGHTS = { skills: 0.6, capacity: 0.15, schedule: 0.15, program: 0.1 }

/**
 * Rank every colleague for a client's needs.
 * Hard constraints (language, format, has capacity, any shared hours) exclude a
 * candidate but keep them listed with the reason, so nobody wonders "why not X?".
 * Everything else is a weighted, explainable score.
 */
export function rankCandidates(team: Therapist[], fromId: string, needs: Needs): Match[] {
  return team
    .filter((t) => t.id !== fromId)
    .map((t) => scoreOne(t, needs))
    .sort((a, b) => Number(a.blockers.length > 0) - Number(b.blockers.length > 0) || b.score - a.score)
}

export function scoreOne(t: Therapist, needs: Needs): Match {
  const blockers: string[] = []
  const notes: string[] = []

  const hits: SkillHit[] = [
    ...needs.required.map((id) => ({ id, name: SKILL_BY_ID[id]?.name ?? id, level: (t.skills[id] ?? 0) as Level, required: true })),
    ...needs.preferred.map((id) => ({ id, name: SKILL_BY_ID[id]?.name ?? id, level: (t.skills[id] ?? 0) as Level, required: false })),
  ]
  const avg = (xs: SkillHit[]) => (xs.length ? xs.reduce((s, h) => s + h.level / 3, 0) / xs.length : 1)
  const req = hits.filter((h) => h.required)
  const pref = hits.filter((h) => !h.required)
  let skills = req.length || pref.length ? (req.length && pref.length ? 0.75 * avg(req) + 0.25 * avg(pref) : avg(req.length ? req : pref)) : 1
  const missingReq = req.filter((h) => h.level === 0)
  if (missingReq.length) {
    // A missing must-have hurts more than a weak one.
    skills *= 1 - 0.5 * (missingReq.length / req.length)
  }

  if (!t.accepting) blockers.push('No capacity')
  const capacity = t.accepting ? 1 : 0

  if (!t.languages.includes(needs.language)) blockers.push(`No ${needs.language}`)
  if (needs.format !== 'either' && !t.formats.includes(needs.format))
    blockers.push(needs.format === 'in-person' ? 'Telehealth only' : 'In-person only')

  const sharedSlots = needs.slots.length ? needs.slots.filter((s) => t.slots.includes(s)) : t.slots
  if (needs.slots.length && sharedSlots.length === 0) blockers.push('No shared hours')
  const schedule = needs.slots.length ? Math.min(sharedSlots.length / Math.min(needs.slots.length, 3), 1) : 1

  const program = t.programs.includes(needs.program) ? 1 : 0.4
  if (program < 1) notes.push('Other program')
  if (t.supervised) notes.push('Supervised')

  const score = Math.round(
    100 * (WEIGHTS.skills * skills + WEIGHTS.capacity * capacity + WEIGHTS.schedule * schedule + WEIGHTS.program * program),
  )
  return { therapist: t, score, parts: { skills, capacity, schedule, program }, hits, sharedSlots, blockers, notes }
}

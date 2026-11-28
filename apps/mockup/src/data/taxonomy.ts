export type Level = 0 | 1 | 2 | 3
export const LEVELS: Record<1 | 2 | 3, { label: string; hint: string }> = {
  1: { label: 'Familiar', hint: 'Some training; comfortable with supervision or consultation' },
  2: { label: 'Trained', hint: 'Formal training and regular practice' },
  3: { label: 'Specialist', hint: 'Advanced certification or a core part of my caseload' },
}

export type SkillGroup = 'concern' | 'modality' | 'relational' | 'community'
export const GROUPS: Record<SkillGroup, string> = {
  concern: 'Presenting concerns',
  modality: 'Modalities',
  relational: 'Relational work',
  community: 'Communities & identities',
}

export interface Skill {
  id: string
  name: string
  group: SkillGroup
}

export const SKILLS: Skill[] = [
  { id: 'trauma', name: 'Trauma & PTSD', group: 'concern' },
  { id: 'complex-trauma', name: 'Complex / developmental trauma', group: 'concern' },
  { id: 'anxiety', name: 'Anxiety', group: 'concern' },
  { id: 'panic', name: 'Panic', group: 'concern' },
  { id: 'ocd', name: 'OCD', group: 'concern' },
  { id: 'depression', name: 'Depression', group: 'concern' },
  { id: 'body-image', name: 'Body image', group: 'concern' },
  { id: 'ed-restrictive', name: 'Restrictive eating disorders', group: 'concern' },
  { id: 'ed-binge', name: 'Binge eating & bulimia', group: 'concern' },
  { id: 'transitions', name: 'Life transitions', group: 'concern' },
  { id: 'grief', name: 'Grief & loss', group: 'concern' },
  { id: 'identity', name: 'Identity exploration', group: 'concern' },
  { id: 'perinatal', name: 'Perinatal & parenthood', group: 'concern' },
  { id: 'substance', name: 'Substance use (co-occurring)', group: 'concern' },

  { id: 'emdr', name: 'EMDR', group: 'modality' },
  { id: 'somatic', name: 'Somatic Experiencing', group: 'modality' },
  { id: 'sensorimotor', name: 'Sensorimotor psychotherapy', group: 'modality' },
  { id: 'polyvagal', name: 'Polyvagal-informed practice', group: 'modality' },
  { id: 'ifs', name: 'Internal Family Systems', group: 'modality' },
  { id: 'cbt', name: 'CBT', group: 'modality' },
  { id: 'dbt', name: 'DBT skills', group: 'modality' },
  { id: 'act', name: 'ACT', group: 'modality' },
  { id: 'erp', name: 'Exposure & response prevention', group: 'modality' },
  { id: 'narrative', name: 'Narrative therapy', group: 'modality' },
  { id: 'psychodynamic', name: 'Psychodynamic', group: 'modality' },
  { id: 'mindfulness', name: 'Mindfulness-based', group: 'modality' },

  { id: 'couples', name: 'Couples therapy', group: 'relational' },
  { id: 'eft', name: 'Emotionally Focused (EFT)', group: 'relational' },
  { id: 'gottman', name: 'Gottman Method', group: 'relational' },
  { id: 'infidelity', name: 'Affair recovery & trust repair', group: 'relational' },
  { id: 'enm', name: 'Polyamory / ENM affirming', group: 'relational' },
  { id: 'intercultural', name: 'Intercultural couples', group: 'relational' },

  { id: 'lgbtq', name: 'LGBTQIA+ affirming', group: 'community' },
  { id: 'gender', name: 'Gender identity & transition', group: 'community' },
  { id: 'bipoc', name: 'BIPOC-centered care', group: 'community' },
  { id: 'immigrants', name: 'Immigrant & refugee experience', group: 'community' },
  { id: 'veterans', name: 'Veterans & first responders', group: 'community' },
  { id: 'neurodivergent', name: 'Neurodivergent adults', group: 'community' },
  { id: 'faith', name: 'Faith & spirituality', group: 'community' },
]
export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s])) as Record<string, Skill>

export type ProgramId = 'individual' | 'couples' | 'somatic'
export const PROGRAMS: Record<ProgramId, { name: string; short: string; blurb: string }> = {
  individual: {
    name: 'Individual Therapy Support',
    short: 'Individual',
    blurb: 'Adults navigating trauma, anxiety, body image, eating disorders, life transitions and identity exploration.',
  },
  couples: {
    name: 'Couples & Relational Work',
    short: 'Couples',
    blurb: 'Helping partners slow down, understand patterns, rebuild trust and communicate with more clarity and care.',
  },
  somatic: {
    name: 'Body-Centered & Trauma-Informed',
    short: 'Body-centered',
    blurb: 'Reconnecting with bodies, emotions and nervous systems in a way that feels safe and respectful.',
  },
}

export const LANGUAGES = ['English', 'Spanish', 'Portuguese', 'Hindi', 'Japanese', 'Arabic', 'French'] as const

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
export const WINDOWS = [
  { id: 'AM', label: 'Morning' },
  { id: 'PM', label: 'Afternoon' },
  { id: 'EV', label: 'Evening' },
] as const
export type Slot = `${(typeof DAYS)[number]}-${(typeof WINDOWS)[number]['id']}`

export type Format = 'in-person' | 'telehealth'

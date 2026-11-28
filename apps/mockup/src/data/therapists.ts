import type { Format, Level, ProgramId, Slot } from './taxonomy'

export interface Therapist {
  id: string
  name: string
  pronouns: string
  credential: string
  role: string
  supervised?: boolean
  programs: ProgramId[]
  languages: string[]
  formats: Format[]
  slots: Slot[]
  /** Has room for new clients. */
  accepting: boolean
  skills: Record<string, Level>
  bio: string
  skillsUpdated: string
  hue: number
}

// Expand "Mon-Thu:AM,PM" style shorthand into slot ids.
const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
function slots(spec: string): Slot[] {
  return spec.split(' ').flatMap((part) => {
    const [dayPart, winPart] = part.split(':')
    const [a, b] = dayPart.split('-')
    const from = ALL_DAYS.indexOf(a as (typeof ALL_DAYS)[number])
    const to = b ? ALL_DAYS.indexOf(b as (typeof ALL_DAYS)[number]) : from
    return ALL_DAYS.slice(from, to + 1).flatMap((d) => winPart.split(',').map((w) => `${d}-${w}` as Slot))
  })
}

export const THERAPISTS: Therapist[] = [
  {
    id: 'maya', name: 'Maya Okafor-Reyes', pronouns: 'she/her', credential: 'LMFT', role: 'Clinical Director',
    programs: ['couples', 'individual'], languages: ['English', 'Spanish'], formats: ['in-person', 'telehealth'],
    slots: slots('Mon-Thu:AM,PM'), accepting: true,
    skills: { couples: 3, eft: 3, gottman: 2, infidelity: 3, intercultural: 3, bipoc: 3, trauma: 2, anxiety: 2, transitions: 2, immigrants: 2 },
    bio: 'Twenty years of relational work; holds the clinical vision for the collective and supervises associates.',
    skillsUpdated: '2026-10-02', hue: 160,
  },
  {
    id: 'daniel', name: 'Daniel Ashford', pronouns: 'he/him', credential: 'PsyD', role: 'Staff psychologist',
    programs: ['individual', 'somatic'], languages: ['English'], formats: ['in-person', 'telehealth'],
    slots: slots('Mon-Wed:AM,PM Thu:EV'), accepting: true,
    skills: { trauma: 3, 'complex-trauma': 3, emdr: 3, veterans: 3, depression: 2, cbt: 2, psychodynamic: 2, substance: 1 },
    bio: 'Former VA clinician. EMDR-certified consultant; steady with complex trauma and moral injury.',
    skillsUpdated: '2026-09-14', hue: 210,
  },
  {
    id: 'priya', name: 'Priya Raman', pronouns: 'she/her', credential: 'LCSW', role: 'ED program lead',
    programs: ['individual'], languages: ['English', 'Hindi'], formats: ['in-person', 'telehealth'],
    slots: slots('Tue-Fri:PM,EV'), accepting: true,
    skills: { 'ed-restrictive': 3, 'ed-binge': 3, 'body-image': 3, cbt: 2, dbt: 2, act: 2, anxiety: 2, perinatal: 1, bipoc: 2 },
    bio: 'Builds weight-inclusive, HAES-aligned eating disorder care; coordinates with dietitians and primary care.',
    skillsUpdated: '2026-11-01', hue: 30,
  },
  {
    id: 'sol', name: 'Sol Navarro', pronouns: 'they/them', credential: 'LPCC', role: 'Therapist',
    programs: ['individual'], languages: ['English', 'Spanish'], formats: ['telehealth', 'in-person'],
    slots: slots('Mon-Fri:PM,EV'), accepting: true,
    skills: { identity: 3, lgbtq: 3, gender: 3, narrative: 3, transitions: 2, ifs: 2, enm: 2, neurodivergent: 2, anxiety: 2, 'body-image': 2 },
    bio: 'Queer- and trans-affirming; writes gender-affirming care letters and works with late-identified ND adults.',
    skillsUpdated: '2026-10-21', hue: 290,
  },
  {
    id: 'hannah', name: 'Hannah Lindqvist', pronouns: 'she/her', credential: 'LMFT, SEP', role: 'Body-centered lead',
    programs: ['somatic', 'individual'], languages: ['English'], formats: ['in-person'],
    slots: slots('Mon-Thu:AM Sat:AM'), accepting: true,
    skills: { somatic: 3, sensorimotor: 3, polyvagal: 3, trauma: 3, mindfulness: 3, 'body-image': 2, anxiety: 2, 'ed-binge': 1, 'complex-trauma': 2 },
    bio: 'Somatic Experiencing Practitioner. Slow, titrated work with the nervous system; in-person only.',
    skillsUpdated: '2026-08-30', hue: 120,
  },
  {
    id: 'kenji', name: 'Kenji Watanabe', pronouns: 'he/him', credential: 'LCSW', role: 'Therapist',
    programs: ['individual'], languages: ['English', 'Japanese'], formats: ['telehealth'],
    slots: slots('Mon-Fri:AM,PM'), accepting: false,
    skills: { anxiety: 3, panic: 3, ocd: 3, erp: 3, cbt: 3, act: 2, neurodivergent: 2, depression: 2, 'ed-binge': 1 },
    bio: 'Exposure-based work for OCD, panic and health anxiety. Fully remote.',
    skillsUpdated: '2026-07-11', hue: 250,
  },
  {
    id: 'amara', name: 'Amara Bello', pronouns: 'she/her', credential: 'AMFT', role: 'Associate therapist', supervised: true,
    programs: ['individual', 'couples'], languages: ['English', 'French'], formats: ['in-person', 'telehealth'],
    slots: slots('Mon-Fri:EV Sat:AM,PM'), accepting: true,
    skills: { immigrants: 3, transitions: 2, grief: 2, bipoc: 2, faith: 2, anxiety: 2, depression: 2, couples: 1, narrative: 1, intercultural: 2 },
    bio: 'Associate under Maya’s supervision. Warm with first-generation and immigrant clients; evening and weekend hours.',
    skillsUpdated: '2026-11-12', hue: 15,
  },
  {
    id: 'ruth', name: 'Ruth Feldman-Cole', pronouns: 'she/her', credential: 'PhD', role: 'Senior therapist',
    programs: ['individual'], languages: ['English'], formats: ['in-person', 'telehealth'],
    slots: slots('Tue-Thu:PM,EV'), accepting: true,
    skills: { psychodynamic: 3, depression: 3, grief: 3, transitions: 3, ifs: 2, 'complex-trauma': 2, faith: 1, perinatal: 2 },
    bio: 'Long-term depth work; especially steady with loss, midlife change and the transition into parenthood.',
    skillsUpdated: '2026-05-03', hue: 340,
  },
  {
    id: 'tomas', name: 'Tomás Ibarra', pronouns: 'he/him', credential: 'LMFT', role: 'Couples program lead',
    programs: ['couples'], languages: ['English', 'Spanish', 'Portuguese'], formats: ['in-person', 'telehealth'],
    slots: slots('Wed-Fri:PM,EV Sat:AM'), accepting: true,
    skills: { couples: 3, gottman: 3, enm: 3, infidelity: 2, eft: 2, lgbtq: 2, substance: 2, dbt: 1, intercultural: 2 },
    bio: 'Gottman Level 3. Comfortable with high-conflict couples and non-traditional relationship structures.',
    skillsUpdated: '2026-10-08', hue: 190,
  },
  {
    id: 'lena', name: 'Lena Haddad', pronouns: 'she/her', credential: 'LPCC', role: 'Therapist',
    programs: ['somatic', 'individual'], languages: ['English', 'Arabic'], formats: ['in-person', 'telehealth'],
    slots: slots('Mon-Wed:PM,EV Fri:AM'), accepting: true,
    skills: { ifs: 3, emdr: 2, somatic: 2, trauma: 2, 'complex-trauma': 2, 'body-image': 2, 'ed-restrictive': 2, anxiety: 2, immigrants: 2, mindfulness: 1 },
    bio: 'Parts work woven with body awareness. Integrates IFS with EMDR for trauma held in the body.',
    skillsUpdated: '2026-09-27', hue: 60,
  },
]

export const DIRECTOR_ID = 'maya'

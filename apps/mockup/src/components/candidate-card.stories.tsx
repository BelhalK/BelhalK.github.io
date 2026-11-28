import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { CandidateCard } from './candidate-card'
import { THERAPISTS } from '@/data/therapists'
import { scoreOne, type Needs } from '@/lib/match'

const needs: Needs = { required: ['trauma', 'somatic'], preferred: ['polyvagal'], language: 'English', format: 'in-person', slots: ['Mon-AM', 'Tue-AM'], program: 'somatic' }
const byId = (id: string) => THERAPISTS.find((t) => t.id === id)!

const meta = {
  title: 'Transfers/CandidateCard',
  component: CandidateCard,
  args: { rank: 1, order: -1, disabled: false, onToggle: fn(), m: scoreOne(byId('lena'), needs) },
  decorators: [(S) => <div className="max-w-xl"><S /></div>],
} satisfies Meta<typeof CandidateCard>
export default meta
type Story = StoryObj<typeof meta>

export const TopMatch: Story = { args: { m: scoreOne(byId('hannah'), needs), rank: 0 } }
export const Selected: Story = { args: { order: 0 } }
export const PartialSkills: Story = { args: { m: scoreOne(byId('daniel'), needs) } }
export const Blocked: Story = { args: { m: scoreOne(byId('kenji'), needs), rank: -1, disabled: true } }

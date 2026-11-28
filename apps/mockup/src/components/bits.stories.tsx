import type { Meta, StoryObj } from '@storybook/react-vite'
import { CapacityStatus, ScoreRing, SkillChip, TherapistAvatar } from './bits'
import { AvailabilityGrid } from './availability'
import { THERAPISTS } from '@/data/therapists'

const meta = { title: 'Primitives/Bits' } satisfies Meta
export default meta
type Story = StoryObj

export const SkillChips: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <SkillChip name="EMDR" level={3} required />
      <SkillChip name="Body image" level={2} />
      <SkillChip name="DBT skills" level={1} />
      <SkillChip name="Gottman Method" level={0} missing />
    </div>
  ),
}
export const ScoreRings: Story = {
  render: () => (
    <div className="flex gap-4">
      {[93, 68, 41].map((s) => <ScoreRing key={s} score={s} />)}
      <ScoreRing score={55} dim />
    </div>
  ),
}
export const Capacity: Story = {
  render: () => (
    <div className="grid max-w-xs gap-4">
      {['sol', 'priya', 'kenji'].map((id) => {
        const t = THERAPISTS.find((x) => x.id === id)!
        return (
          <div key={id} className="flex items-center gap-3">
            <TherapistAvatar t={t} />
            <CapacityStatus t={t} />
          </div>
        )
      })}
    </div>
  ),
}
export const Availability: Story = {
  render: () => <AvailabilityGrid value={THERAPISTS[1].slots} readOnly highlight={['Mon-AM', 'Tue-AM']} />,
}

import { useId } from 'react'
import { cn } from '@/lib/utils'

// Adapted from Magic UI's DotPattern.
export function DotPattern({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg aria-hidden className={cn('pointer-events-none absolute inset-0 h-full w-full fill-foreground/10', className)}>
      <defs>
        <pattern id={id} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

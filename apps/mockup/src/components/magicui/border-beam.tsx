import { cn } from '@/lib/utils'

// Adapted from Magic UI's BorderBeam: a light that travels along the card edge.
export function BorderBeam({ className, size = 120, duration = 8 }: { className?: string; size?: number; duration?: number }) {
  return (
    <div
      aria-hidden
      style={{ '--size': size, '--duration': duration } as React.CSSProperties}
      className={cn(
        'pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent motion-reduce:hidden',
        '[mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]',
        'after:absolute after:aspect-square after:w-[calc(var(--size)*1px)] after:animate-border-beam',
        'after:[background:linear-gradient(to_left,var(--clay),var(--primary),transparent)]',
        'after:[offset-anchor:90%_50%] after:[offset-path:rect(0_auto_auto_0_round_calc(var(--size)*1px))]',
        className,
      )}
    />
  )
}

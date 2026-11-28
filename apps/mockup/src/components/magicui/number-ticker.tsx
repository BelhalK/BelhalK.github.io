import { useEffect, useRef } from 'react'
import { useInView, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { cn } from '@/lib/utils'

// Adapted from Magic UI's NumberTicker: springs from 0 to `value` when scrolled into view.
export function NumberTicker({ value, className, suffix = '' }: { value: number; className?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  const motionValue = useMotionValue(reduce ? value : 0)
  const spring = useSpring(motionValue, { damping: 40, stiffness: 140 })
  const inView = useInView(ref, { once: true, margin: '0px' })

  useEffect(() => {
    if (inView) motionValue.set(value)
  }, [inView, motionValue, value])

  useEffect(
    () =>
      spring.on('change', (v) => {
        if (ref.current) ref.current.textContent = `${Math.round(v)}${suffix}`
      }),
    [spring, suffix],
  )

  return (
    <span ref={ref} className={cn('inline-block tabular-nums', className)}>
      {reduce ? `${value}${suffix}` : `0${suffix}`}
    </span>
  )
}

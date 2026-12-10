import { motion, useMotionValue, useReducedMotion, useScroll, useSpring } from 'motion/react'

/**
 * A single hand-drawn thread that is "sewn" down the page as you scroll.
 * The SVG stretches over the whole page; the path is drawn in with
 * pathLength, eased by a spring so it trails your scroll a little.
 * A small turbulence filter roughens the edge so it reads as pencil/thread.
 */
const PATH =
  'M 14 4 C 30 6, 70 4, 82 10 C 94 16, 70 22, 60 18 C 50 14, 62 8, 70 14 ' +
  'C 82 24, 30 30, 20 38 C 10 46, 40 52, 48 50 C 58 47, 52 42, 46 45 ' +
  'C 36 52, 88 58, 84 68 C 80 78, 20 74, 18 84 C 16 92, 46 94, 50 97'

export default function Thread() {
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 70, damping: 20, mass: 0.6 })
  const full = useMotionValue(1)

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 0 }}
    >
      <defs>
        <filter id="pencil">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="2.5" />
        </filter>
      </defs>
      <motion.path
        d={PATH}
        fill="none"
        stroke="var(--color-thread)"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        filter="url(#pencil)"
        style={{ pathLength: reduce ? full : progress }}
      />
    </svg>
  )
}

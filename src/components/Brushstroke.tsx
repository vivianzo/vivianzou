import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, useMotionValueEvent, useReducedMotion, useSpring, useTransform, type MotionValue } from 'motion/react'
import { prepareBrush, renderBrush, HOME_ROUTE, NARROW_ROUTE } from '../lib/brush'

type Props = { progress: MotionValue<number> }

/** An ink brushstroke painted across its container as `progress` goes 0 → 1. */
export default function Brushstroke({ progress }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const inkRef = useRef<SVGPathElement>(null)
  const dryRef = useRef<SVGPathElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const reduce = useReducedMotion()

  useLayoutEffect(() => {
    const el = svgRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const prep = useMemo(() => {
    if (!size.w || !size.h) return null
    const brush = Math.min(26, Math.max(12, size.w * 0.016))
    const route = size.w < 640 ? NARROW_ROUTE : HOME_ROUTE
    return prepareBrush(route, size.w, size.h, brush)
  }, [size])

  const eased = useSpring(progress, { stiffness: 80, damping: 22, mass: 0.5 })

  // Redraw the stroke up to the current point. Written straight to the DOM so
  // scrolling doesn't re-render React on every frame.
  const draw = (v: number) => {
    if (!prep || !inkRef.current || !dryRef.current) return
    const frame = renderBrush(prep, reduce ? 1 : v)
    inkRef.current.setAttribute('d', frame.ink)
    dryRef.current.setAttribute('d', frame.dry)
  }
  // With reduced motion the stroke is drawn once, complete, and not redrawn on scroll.
  useMotionValueEvent(eased, 'change', (v) => !reduce && draw(v))
  useLayoutEffect(() => draw(eased.get()), [prep, reduce])

  const sealOpacity = useTransform(eased, [0.96, 1], [0, 1])
  const sealScale = useTransform(eased, [0.96, 1], [1.25, 1])
  const end = prep?.samples[prep.samples.length - 1]
  // The seal sits just past the end of the stroke, kept fully on screen.
  const seal = end && {
    x: Math.min(end.x + 22, size.w - 44 - 16),
    y: Math.max(16, Math.min(end.y - 84, size.h - 44 - 16)),
  }

  return (
    <svg ref={svgRef} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      <defs>
        <filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
          {/* ragged, absorbent-paper edge */}
          <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="3" seed="8" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="4" result="rough" />
          {/* a little bleed into the paper */}
          <feGaussianBlur in="rough" stdDeviation="0.5" />
        </filter>
      </defs>
      <g filter="url(#ink)">
        <path ref={inkRef} fill="var(--color-ink)" />
        <path ref={dryRef} fill="var(--color-bg-page)" opacity={0.85} />
      </g>
      {seal && (
        <g transform={`translate(${seal.x} ${seal.y}) rotate(-4)`}>
          <motion.g style={{ opacity: reduce ? 1 : sealOpacity, scale: reduce ? 1 : sealScale, transformOrigin: '22px 22px' }}>
            <rect width="44" height="44" rx="4" fill="var(--color-seal)" />
            <text x="22" y="29" textAnchor="middle" fontFamily="var(--font-display)" fontSize="18" fill="var(--sand-sand)">VZ</text>
          </motion.g>
        </g>
      )}
    </svg>
  )
}

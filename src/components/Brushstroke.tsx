import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import Seal, { SealFilter, SEAL_SIZE } from './Seal'
import { prepareBrush, renderBrush, HOME_ROUTE, NARROW_ROUTE } from '../lib/brush'

type Props = {
  /** How much of the stroke is drawn, 0 → 1. */
  progress: MotionValue<number>
  /** The seal being pressed onto the paper, 0 → 1. */
  stamp: MotionValue<number>
}

/** An ink brushstroke painted across its container, finished with a seal. */
export default function Brushstroke({ progress, stamp }: Props) {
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

  // Redraw the stroke up to the current point. Written straight to the DOM so
  // the animation doesn't re-render React on every frame.
  const draw = (v: number) => {
    if (!prep || !inkRef.current || !dryRef.current) return
    const frame = renderBrush(prep, reduce ? 1 : v)
    inkRef.current.setAttribute('d', frame.ink)
    dryRef.current.setAttribute('d', frame.dry)
  }
  // With reduced motion the stroke is drawn once, complete, with no animation.
  useMotionValueEvent(progress, 'change', (v) => !reduce && draw(v))
  useLayoutEffect(() => draw(progress.get()), [prep, reduce])

  const sealOpacity = useTransform(stamp, [0, 0.35], [0, 1])
  const sealScale = useTransform(stamp, [0, 1], [1.4, 1])
  const end = prep?.samples[prep.samples.length - 1]
  // The seal sits just past the end of the stroke, kept fully on screen.
  const seal = end && {
    x: Math.min(end.x + 22, size.w - SEAL_SIZE - 16),
    y: Math.max(16, Math.min(end.y - 84, size.h - SEAL_SIZE - 16)),
  }

  return (
    <svg ref={svgRef} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      <defs>
        <filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
          {/* irregular but crisp edge: low-frequency noise, so it reads as wet ink, not fur */}
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="8" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="5" result="rough" />
          {/* ink soaking into the paper: a faint, soft halo behind the stroke */}
          <feGaussianBlur in="rough" stdDeviation="2.2" result="soak" />
          <feComponentTransfer in="soak" result="halo">
            <feFuncA type="linear" slope="0.22" />
          </feComponentTransfer>
          <feGaussianBlur in="rough" stdDeviation="0.45" result="body" />
          <feMerge>
            <feMergeNode in="halo" />
            <feMergeNode in="body" />
          </feMerge>
        </filter>
        <SealFilter />
      </defs>
      <g filter="url(#ink)">
        <path ref={inkRef} fill="var(--color-ink)" />
        <path ref={dryRef} fill="var(--color-bg-page)" />
      </g>
      {seal && (
        <g transform={`translate(${seal.x} ${seal.y}) rotate(-4)`}>
          <motion.g style={{ opacity: reduce ? 1 : sealOpacity, scale: reduce ? 1 : sealScale, transformOrigin: `${SEAL_SIZE / 2}px ${SEAL_SIZE / 2}px` }}>
            <Seal />
          </motion.g>
        </g>
      )}
    </svg>
  )
}

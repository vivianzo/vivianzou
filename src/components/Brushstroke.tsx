import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, motion, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import Seal, { SealFilter, SEAL_SIZE, STAMPS } from './Seal'
import { prepareBrush, renderBrush, HOME_ROUTE, NARROW_ROUTE } from '../lib/brush'

type Props = {
  /** How much of the stroke is drawn, 0 → 1. */
  progress: MotionValue<number>
  /** The seal being pressed onto the paper, 0 → 1. */
  stamp: MotionValue<number>
}

// Rough, wet edges and a faint bleed into the paper.
const INK_FILTER = `
<filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="8" result="noise"/>
  <feDisplacementMap in="SourceGraphic" in2="noise" scale="5" result="rough"/>
  <feGaussianBlur in="rough" stdDeviation="2.2" result="soak"/>
  <feComponentTransfer in="soak" result="halo"><feFuncA type="linear" slope="0.22"/></feComponentTransfer>
  <feGaussianBlur in="rough" stdDeviation="0.45" result="body"/>
  <feMerge><feMergeNode in="halo"/><feMergeNode in="body"/></feMerge>
</filter>`

/** An ink brushstroke painted across its container, finished with a seal you can change. */
export default function Brushstroke({ progress, stamp }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const maskRef = useRef<SVGPathElement>(null)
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

  // The finished stroke, textured once and kept as an image. Running the ink
  // filter on every frame is what made the animation stutter.
  const finished = useMemo(() => {
    if (!prep) return null
    const css = getComputedStyle(document.documentElement)
    const ink = css.getPropertyValue('--color-ink').trim() || '#3a302a'
    const paper = css.getPropertyValue('--color-bg-page').trim() || '#f5ebe0'
    const full = renderBrush(prep, 1)
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size.w}" height="${size.h}" viewBox="0 0 ${size.w} ${size.h}">` +
      `<defs>${INK_FILTER}</defs><g filter="url(#ink)"><path d="${full.ink}" fill="${ink}"/><path d="${full.dry}" fill="${paper}"/></g></svg>`
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  }, [prep, size])

  // Each frame only reshapes a plain mask: the stroke so far, with a ragged tip
  // where the brush is. Written straight to the DOM, so React doesn't re-render.
  const draw = (v: number) => {
    if (!prep || !maskRef.current) return
    maskRef.current.setAttribute('d', renderBrush(prep, reduce ? 1 : v).ink)
  }
  // With reduced motion the stroke is drawn once, complete, with no animation.
  useMotionValueEvent(progress, 'change', (v) => !reduce && draw(v))
  useLayoutEffect(() => draw(progress.get()), [prep, reduce])

  // Seals: a random one on each visit, and clicking stamps the next.
  const [which, setWhich] = useState(() => Math.floor(Math.random() * STAMPS.length))
  const [stamped, setStamped] = useState(false)
  useMotionValueEvent(stamp, 'change', (v) => v >= 1 && setStamped(true))
  const next = () => {
    setWhich((i) => (i + 1) % STAMPS.length)
    if (!reduce) {
      stamp.set(0)
      animate(stamp, 1, { duration: 0.3, ease: [0.3, 0, 0.2, 1] })
    }
  }
  const sealOpacity = useTransform(stamp, [0, 0.35], [0, 1])
  const sealScale = useTransform(stamp, [0, 1], [1.4, 1])

  const end = prep?.samples[prep.samples.length - 1]
  // The seal sits just past the end of the stroke, kept fully on screen.
  const seal = end && {
    x: Math.min(end.x + 22, size.w - SEAL_SIZE - 16),
    y: Math.max(16, Math.min(end.y - 84, size.h - SEAL_SIZE - 16)),
  }

  return (
    <>
      <svg ref={svgRef} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
        <defs>
          <mask id="ink-reveal" maskUnits="userSpaceOnUse" x="0" y="0" width={size.w} height={size.h}>
            {/* a little wider than the stroke, so the rough edges and bleed show */}
            <path ref={maskRef} fill="#fff" stroke="#fff" strokeWidth={7} strokeLinejoin="round" />
          </mask>
        </defs>
        {finished && <image href={finished} x="0" y="0" width={size.w} height={size.h} mask="url(#ink-reveal)" />}
      </svg>
      {seal && (
        <button
          type="button"
          onClick={next}
          disabled={!stamped && !reduce}
          aria-label={`Seal: ${STAMPS[which].label}. Press for another.`}
          title="Another seal"
          style={{
            position: 'absolute',
            left: seal.x,
            top: seal.y,
            zIndex: 1,
            width: SEAL_SIZE,
            height: SEAL_SIZE,
            padding: 0,
            border: 0,
            background: 'none',
            cursor: 'pointer',
            transform: 'rotate(-4deg)',
          }}
        >
          <svg width={SEAL_SIZE} height={SEAL_SIZE} overflow="visible" aria-hidden="true" style={{ display: 'block' }}>
            <defs>
              <SealFilter />
            </defs>
            <motion.g style={{ opacity: reduce ? 1 : sealOpacity, scale: reduce ? 1 : sealScale, transformOrigin: `${SEAL_SIZE / 2}px ${SEAL_SIZE / 2}px` }}>
              <Seal stamp={STAMPS[which]} />
            </motion.g>
          </svg>
        </button>
      )}
    </>
  )
}

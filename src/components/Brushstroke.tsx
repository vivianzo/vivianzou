import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, motion, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import Seal, { SealFilter, SEAL_SIZE, STAMPS } from './Seal'
import { prepareBrush, renderBrush, HOME_ROUTE, NARROW_ROUTE } from '../lib/brush'
import { StrokeReveal } from '../lib/reveal'

type Props = {
  /** How much of the stroke is drawn, 0 → 1. */
  progress: MotionValue<number>
  /** The seal being pressed onto the paper, 0 → 1. */
  stamp: MotionValue<number>
  /** Called once the textured stroke is ready, so the animation can start without a hitch. */
  onReady?: () => void
}

/** Room at the top of the page left free for the header, in px. */
const HEADER_SPACE = 72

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
export default function Brushstroke({ progress, stamp, onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const finishedRef = useRef<HTMLCanvasElement | null>(null)
  const revealRef = useRef<StrokeReveal | null>(null)
  const inkRef = useRef('#3a302a')
  const [size, setSize] = useState({ w: 0, h: 0 })
  const reduce = useReducedMotion()

  // Measure right away, then wait for resizing to settle before rebuilding the
  // stroke, since each rebuild re-renders its texture.
  useLayoutEffect(() => {
    const el = canvasRef.current
    if (!el) return
    let timer: number | undefined
    let first = true
    const ro = new ResizeObserver(([e]) => {
      const next = { w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }
      const apply = () => setSize((s) => (s.w === next.w && s.h === next.h ? s : next))
      window.clearTimeout(timer)
      if (first) {
        first = false
        apply()
      } else {
        timer = window.setTimeout(apply, 150)
      }
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      window.clearTimeout(timer)
    }
  }, [])

  const prep = useMemo(() => {
    if (!size.w || !size.h) return null
    const brush = Math.min(26, Math.max(12, size.w * 0.016))
    // Keep the top clear for the site header: fit the route into the space below it.
    const top = Math.min(HEADER_SPACE, size.h * 0.12) / size.h
    const route = (size.w < 640 ? NARROW_ROUTE : HOME_ROUTE).map((p) => ({ x: p.x, y: top + p.y * (1 - top) }))
    return prepareBrush(route, size.w, size.h, brush)
  }, [size])

  // Sharp on high-density screens, but capped so a big retina canvas stays cheap.
  const dpr = typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1)

  // Each frame uncovers a little more of the finished, textured stroke.
  const draw = (progressNow: number) => {
    // With reduced motion the stroke is always drawn complete.
    const v = reduce ? 1 : progressNow
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!prep || !canvas || !ctx) return
    const finished = finishedRef.current
    if (v <= 0 || (finished && v >= 1) || !finished) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
    if (v <= 0) {
      revealRef.current?.reset()
      return
    }
    // Done: the whole textured stroke.
    if (finished && v >= 1) {
      ctx.drawImage(finished, 0, 0, canvas.width, canvas.height)
      return
    }
    // No texture yet (just resized, or it failed to render): plain ink for now.
    if (!finished) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = inkRef.current
      ctx.fill(new Path2D(renderBrush(prep, v).ink))
      return
    }
    const reveal = (revealRef.current ??= new StrokeReveal(prep, finished, dpr))
    const headS = v * prep.L
    if (headS < reveal.head) reveal.reset() // went backwards, e.g. restarted
    reveal.advance(headS)
    reveal.paint(ctx)
  }
  // Callbacks that run later (image loads) always use the latest draw and onReady.
  const drawRef = useRef(draw)
  const onReadyRef = useRef(onReady)
  useLayoutEffect(() => {
    drawRef.current = draw
    onReadyRef.current = onReady
  })

  // The finished stroke, textured once and turned into a bitmap. Running the
  // ink filter on every frame is what made the animation stutter.
  useEffect(() => {
    if (!prep) return
    let cancelled = false
    finishedRef.current = null // the old texture no longer matches the stroke
    revealRef.current = null
    const css = getComputedStyle(document.documentElement)
    const ink = css.getPropertyValue('--color-ink').trim() || '#3a302a'
    inkRef.current = ink
    const paper = css.getPropertyValue('--color-bg-page').trim() || '#f5ebe0'
    const full = renderBrush(prep, 1)
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size.w}" height="${size.h}" viewBox="0 0 ${size.w} ${size.h}">` +
      `<defs>${INK_FILTER}</defs><g filter="url(#ink)"><path d="${full.ink}" fill="${ink}"/><path d="${full.dry}" fill="${paper}"/></g></svg>`
    const img = new Image()
    img.onload = () => {
      if (cancelled) return
      const bitmap = document.createElement('canvas')
      bitmap.width = Math.round(size.w * dpr)
      bitmap.height = Math.round(size.h * dpr)
      const bctx = bitmap.getContext('2d')
      bctx?.drawImage(img, 0, 0, bitmap.width, bitmap.height)
      // Browsers render that lazily, on the first frame that uses it, which froze
      // the brush early in the stroke. Reading a pixel back makes it finish now,
      // before the animation starts.
      try {
        bctx?.getImageData(0, 0, 1, 1)
      } catch {
        // Some browsers won't read back an SVG drawing; it just renders later there.
      }
      finishedRef.current = bitmap
      // Set up the reveal now too, rather than on the first frame.
      revealRef.current = new StrokeReveal(prep, bitmap, dpr)
      drawRef.current(progress.get())
      onReadyRef.current?.()
    }
    // If the texture can't be made, the stroke is drawn in plain ink instead.
    img.onerror = () => !cancelled && onReadyRef.current?.()
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    return () => {
      cancelled = true
    }
  }, [prep, size, dpr, progress])

  // With reduced motion the stroke is drawn once, complete, with no animation.
  useMotionValueEvent(progress, 'change', (v) => !reduce && draw(v))
  // A resize clears the canvas, so draw again as soon as the new geometry exists.
  useLayoutEffect(() => draw(progress.get()), [prep, reduce])

  // Seals: a random one on each visit, and clicking stamps the next.
  const [which, setWhich] = useState(() => Math.floor(Math.random() * STAMPS.length))
  const [stamped, setStamped] = useState(false)
  useMotionValueEvent(stamp, 'change', (v) => v >= 1 && setStamped(true))
  const next = () => {
    setWhich((i) => (i + 1) % STAMPS.length)
    if (!reduce) {
      stamp.set(0)
      animate(stamp, 1, { duration: 0.22, ease: [0.3, 0, 0.2, 1] })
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
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        width={Math.round(size.w * dpr)}
        height={Math.round(size.h * dpr)}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      />
      {seal && (
        // The seal is drawn once; only the button around it scales and fades,
        // which the GPU does without redrawing the seal's texture.
        <motion.button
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
            cursor: stamped || reduce ? 'pointer' : 'default',
            rotate: -4,
            opacity: reduce ? 1 : sealOpacity,
            scale: reduce ? 1 : sealScale,
            willChange: 'transform, opacity',
          }}
        >
          <svg width={SEAL_SIZE} height={SEAL_SIZE} overflow="visible" aria-hidden="true" style={{ display: 'block' }}>
            <defs>
              <SealFilter />
            </defs>
            <Seal stamp={STAMPS[which]} />
          </svg>
        </motion.button>
      )}
    </>
  )
}

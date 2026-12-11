import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, motion, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import Seal, { SealFilter, SEAL_SIZE, STAMPS } from './Seal'
import { prepareBrush, renderBrush, HOME_ROUTE, NARROW_ROUTE, type BrushPrep } from '../lib/brush'
import { buildTimeMap, strokeEnd, NEVER } from '../lib/timeMap'
import { InkReveal } from '../lib/inkGL'

type Props = {
  /** How much of the stroke is drawn, 0 → 1. */
  progress: MotionValue<number>
  /** The seal being pressed onto the paper, 0 → 1. */
  stamp: MotionValue<number>
  /**
   * Called whenever the stroke has been (re)loaded and is ready to draw, so the
   * animation can start without a hitch. `animated` is false when the browser
   * can only show the finished stroke.
   */
  onReady?: (animated: boolean) => void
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

function readRatio() {
  return typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
}

/**
 * The finished stroke, with its texture, as a bitmap at device pixels. If the
 * textured version can't be made, the stroke is drawn in plain ink instead.
 */
function paintFinished(prep: BrushPrep, w: number, h: number, dpr: number): Promise<HTMLCanvasElement> {
  const css = getComputedStyle(document.documentElement)
  const ink = css.getPropertyValue('--color-ink').trim() || '#3a302a'
  const paper = css.getPropertyValue('--color-bg-page').trim() || '#f5ebe0'
  const full = renderBrush(prep, 1)
  const bitmap = document.createElement('canvas')
  bitmap.width = Math.round(w * dpr)
  bitmap.height = Math.round(h * dpr)
  const ctx = bitmap.getContext('2d')
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      ctx?.drawImage(img, 0, 0, bitmap.width, bitmap.height)
      resolve(bitmap)
    }
    img.onerror = () => {
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.fillStyle = ink
        ctx.fill(new Path2D(full.ink))
      }
      resolve(bitmap)
    }
    img.src =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
          `<defs>${INK_FILTER}</defs><g filter="url(#ink)"><path d="${full.ink}" fill="${ink}"/><path d="${full.dry}" fill="${paper}"/></g></svg>`,
      )
  })
}

/**
 * An ink brushstroke painted across its container, finished with a seal you can change.
 *
 * At load, the finished stroke is painted once with its texture, and every pixel
 * gets the moment the brush reaches it. Animating is then just telling the GPU
 * how far along the brush is.
 */
export default function Brushstroke({ progress, stamp, onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<InkReveal | null>(null)
  /** How far the brush travels to paint the loaded stroke, once its textures are loaded. */
  const loadedRef = useRef<number | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const reduce = useReducedMotion()
  // Without WebGL 2 the finished stroke is drawn on a fresh 2D canvas instead: a
  // canvas that has handed out a WebGL context can't give a 2D one.
  const [mode, setMode] = useState<'gl' | '2d'>('gl')
  // Bumped when a lost WebGL context comes back, to load the stroke again.
  const [glVersion, setGlVersion] = useState(0)
  // Sharp on high-density screens, but capped so a big retina canvas stays cheap.
  const [ratio, setRatio] = useState(readRatio)
  const dpr = Math.min(2, ratio)

  // Follow the window onto a screen of a different density.
  useEffect(() => {
    const mq = window.matchMedia(`(resolution: ${ratio}dppx)`)
    const update = () => setRatio(readRatio())
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [ratio])

  // Measure right away, then wait for resizing to settle before rebuilding the stroke.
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
  }, [mode])

  // One GPU renderer for the canvas's lifetime, made again if the context is lost
  // and comes back (a reset GPU, or a phone reclaiming a background tab).
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || mode !== 'gl') return
    const start = () => {
      try {
        glRef.current = InkReveal.create(canvas)
      } catch {
        glRef.current = null
      }
      if (!glRef.current) setMode('2d')
    }
    const lost = (e: Event) => {
      e.preventDefault() // ask the browser to restore it
      glRef.current = null
      loadedRef.current = null
    }
    const restored = () => {
      start()
      setGlVersion((n) => n + 1)
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    start()
    return () => {
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      glRef.current?.dispose()
      glRef.current = null
      loadedRef.current = null
    }
  }, [mode])

  const prep = useMemo(() => {
    if (!size.w || !size.h) return null
    const brush = Math.min(26, Math.max(12, size.w * 0.016))
    // Keep the top clear for the site header: fit the route into the space below it.
    const top = Math.min(HEADER_SPACE, size.h * 0.12) / size.h
    const route = (size.w < 640 ? NARROW_ROUTE : HOME_ROUTE).map((p) => ({ x: p.x, y: top + p.y * (1 - top) }))
    return prepareBrush(route, size.w, size.h, brush)
  }, [size])

  /** Where the brush is, for a stroke `L` long. */
  const headAt = (progressNow: number, L: number) => {
    // With reduced motion the stroke is always drawn complete.
    const v = reduce ? 1 : progressNow
    return v >= 1 ? NEVER * 2 : v * L
  }
  const draw = (progressNow: number) => {
    const gl = glRef.current
    const L = loadedRef.current
    if (!gl || L === null) return
    gl.draw(headAt(progressNow, L))
  }
  const headRef = useRef(headAt)
  const drawRef = useRef(draw)
  const onReadyRef = useRef(onReady)
  useLayoutEffect(() => {
    drawRef.current = draw
    headRef.current = headAt
    onReadyRef.current = onReady
  })

  // Paint the finished stroke and work out when the brush reaches each pixel.
  // Both go to the GPU here, before the animation starts.
  useEffect(() => {
    if (!prep) return
    let cancelled = false
    const { w, h } = size
    const show = async () => {
      const finished = await paintFinished(prep, w, h, dpr)
      if (cancelled) return
      const gl = mode === 'gl' ? glRef.current : null
      if (gl) {
        const L = strokeEnd(prep)
        // From here on, the change handler draws against the new textures.
        loadedRef.current = L
        await gl.load(finished, buildTimeMap(prep, w, h), w, h, headRef.current(progress.get(), L))
        if (cancelled) return
        drawRef.current(progress.get())
        onReadyRef.current?.(true)
      } else if (mode === '2d') {
        // No WebGL 2: show the finished stroke without the animation.
        canvasRef.current?.getContext('2d')?.drawImage(finished, 0, 0)
        onReadyRef.current?.(false)
      }
    }
    show().catch(() => {
      if (cancelled) return
      // Something went wrong on the GPU: fall back to the still stroke, and if
      // that's what failed, still let the page finish.
      if (mode === 'gl') setMode('2d')
      else onReadyRef.current?.(false)
    })
    return () => {
      cancelled = true
    }
  }, [prep, size, dpr, progress, mode, glVersion])

  useMotionValueEvent(progress, 'change', (v) => !reduce && draw(v))
  // Resizing clears the canvas: redraw right away (stretched) until the new stroke is ready.
  useLayoutEffect(() => draw(progress.get()), [size, reduce])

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
        key={mode}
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
          disabled={!stamped}
          // Not announced until it has been stamped.
          aria-hidden={!stamped}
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
            cursor: stamped ? 'pointer' : 'default',
            rotate: -4,
            opacity: sealOpacity,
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

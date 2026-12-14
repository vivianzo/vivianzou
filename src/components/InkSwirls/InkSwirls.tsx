import { useEffect, useId, useRef, useState } from 'react'
import swirlUrl from '../../assets/swirl.webp'
import wispUrl from '../../assets/wisp.webp'
import { InkSwirls as Engine, SWIRLS, type Swirl } from '../../lib/inkSwirls'
import { useTheme } from '../../lib/theme'
import './InkSwirls.css'

const HERO_PAINTINGS: Record<string, string> = { swirl: swirlUrl, wisp: wispUrl }
const INK = ['--color-ink']

type RGB = [number, number, number]
type Ink = { inkColors: RGB[]; inkStrength: number }

/**
 * The colours to paint in, as RGB 0–1, and how strongly, from the custom properties named by
 * `colors` and `strength` as they apply to `el` (so a section can set its own).
 */
function readInk(el: Element, colors: string[], strength: string): Ink {
  const css = getComputedStyle(el)
  const inkColors = colors.map((c): RGB => {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(css.getPropertyValue(c).trim())
    return m ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255] : [0x3a / 255, 0x30 / 255, 0x2a / 255]
  })
  const s = parseFloat(css.getPropertyValue(strength))
  return { inkColors, inkStrength: Number.isFinite(s) ? s : 1 }
}

function load(src: string) {
  const img = new Image()
  img.src = src
  return img.decode().then(() => img)
}

type Props = {
  /** The paintings (dark ink on white paper), by name. The hero's swirl and wisp by default. */
  paintings?: Record<string, string>
  /** Where each painting is laid, back to front. The hero's by default. */
  layers?: Swirl[]
  /** The custom properties holding the colours to paint in (each a #rrggbb), which the layers
   * pick from by `tone`. Just the ink by default. */
  colors?: string[]
  /** The custom property holding how strongly (it multiplies each layer's opacity). */
  strength?: string
  className?: string
}

/**
 * Ink paintings that drift slowly and that you can stir with the pointer, like wet watercolor:
 * the hero's swirls, by default. Fills its positioned parent, unless `className` places it.
 * The paintings and their layout are read once, when it mounts. Where WebGL2 isn't available,
 * the same paintings are shown as still images.
 */
export default function InkSwirls({ paintings = HERO_PAINTINGS, layers = SWIRLS, colors = INK, strength = '--ink-strength', className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stillRef = useRef<HTMLDivElement>(null)
  const [fallback, setFallback] = useState(false)
  const [ink, setInk] = useState<Ink | null>(null)
  // (the still fallback's size: its layout can depend on its shape, as the hero's does)
  const [stillBox, setStillBox] = useState<{ w: number; h: number } | null>(null)
  const engineRef = useRef<Engine | null>(null)
  const setup = useRef({ paintings, layers, colors, strength })
  const theme = useTheme()
  // (for the still fallback's filters: plain characters, so url(#…) needs no escaping)
  const id = 'ink' + useId().replace(/[^a-z0-9]/gi, '')

  // recolour with the theme
  useEffect(() => {
    const el = canvasRef.current ?? stillRef.current
    if (!el) return
    const next = readInk(el, setup.current.colors, setup.current.strength)
    if (fallback) setInk(next)
    else engineRef.current?.setInk(next.inkColors, next.inkStrength)
  }, [theme, fallback])

  useEffect(() => {
    const el = stillRef.current
    if (!fallback || !el) return
    const ro = new ResizeObserver(([e]) => setStillBox({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [fallback])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { paintings, layers, colors, strength } = setup.current
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let engine: Engine | null = null
    let resize: ResizeObserver | undefined
    let onScreen: IntersectionObserver | undefined
    let cancelled = false
    const names = Object.keys(paintings)

    Promise.all(names.map((k) => load(paintings[k])))
      .then((imgs) => {
        if (cancelled) return
        const images = Object.fromEntries(names.map((k, i) => [k, imgs[i]]))
        try {
          engine = new Engine(canvas, { images, swirls: layers, ...readInk(canvas, colors, strength), reducedMotion: motion.matches, onFail: () => setFallback(true) })
        } catch {
          setFallback(true)
          return
        }
        const box = canvas.getBoundingClientRect()
        engine.resize(box.width, box.height)
        resize = new ResizeObserver(([e]) => engine?.resize(e.contentRect.width, e.contentRect.height))
        resize.observe(canvas)
        onScreen = new IntersectionObserver(([e]) => engine?.setVisible(e.isIntersecting))
        onScreen.observe(canvas)
        engineRef.current = engine
        engine.start()
      })
      .catch(() => {
        if (!cancelled) setFallback(true)
      })

    const onMotion = () => engine?.setReducedMotion(motion.matches)
    motion.addEventListener('change', onMotion)
    return () => {
      cancelled = true
      motion.removeEventListener('change', onMotion)
      resize?.disconnect()
      onScreen?.disconnect()
      engine?.destroy()
      engineRef.current = null
    }
  }, [])

  if (fallback) {
    // the paintings as they'd start, each dyed as the engine draws it: an SVG filter turns how
    // dark the painting is at each point into that much of its colour (at its opacity). (How dark
    // is taken from what's there, so the margin a filter works over round the picture stays clear)
    const { paintings, layers: laid } = setup.current
    const filters = laid.map((s, i) => {
      const [r, g, b] = ink?.inkColors[s.tone ?? 0] ?? ink?.inkColors[0] ?? [0, 0, 0]
      const a = s.opacity * (ink?.inkStrength ?? 1)
      return { id: `${id}-${i}`, values: `0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${-a} 0 0 ${a} 0` }
    })
    return (
      <div ref={stillRef} className={`ink-swirls ink-swirls--still ${className}`} aria-hidden>
        <svg width="0" height="0" style={{ position: 'absolute' }}>
          {filters.map((f) => (
            <filter key={f.id} id={f.id} colorInterpolationFilters="sRGB">
              <feColorMatrix type="matrix" values={f.values} />
            </filter>
          ))}
        </svg>
        {ink &&
          stillBox &&
          stillBox.w > 0 &&
          stillBox.h > 0 &&
          laid.map((s, i) => {
            // rect() for the box's size, in percent of it: left/top/width
            const [px, py, pw] = s.rect(stillBox.w, stillBox.h, 1)
            const [x, y, w] = [(px / stillBox.w) * 100, (py / stillBox.h) * 100, (pw / stillBox.w) * 100]
            return <img key={i} src={paintings[s.image]} alt="" style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: `${w}%`, filter: `url(#${filters[i].id})` }} />
          })}
      </div>
    )
  }

  return <canvas ref={canvasRef} className={`ink-swirls ${className}`} aria-hidden />
}

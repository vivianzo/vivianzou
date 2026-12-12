import { useEffect, useRef, useState } from 'react'
import swirlUrl from '../assets/swirl.webp'
import wispUrl from '../assets/wisp.webp'
import { InkSwirls as Engine, SWIRLS, type InkImage } from '../lib/inkSwirls'
import { useTheme } from '../lib/theme'

const URLS: Record<InkImage, string> = { swirl: swirlUrl, wisp: wispUrl }

/** The theme's ink: --color-ink as RGB 0–1 (espresso in light, sand in dark) and --ink-strength. */
function themeInk(): { inkColor: [number, number, number]; inkStrength: number } {
  const css = getComputedStyle(document.documentElement)
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(css.getPropertyValue('--color-ink').trim())
  const inkColor: [number, number, number] = m ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255] : [0x3a / 255, 0x30 / 255, 0x2a / 255]
  const s = parseFloat(css.getPropertyValue('--ink-strength'))
  const inkStrength = Number.isFinite(s) ? s : 1
  return { inkColor, inkStrength }
}

function load(src: string) {
  const img = new Image()
  img.src = src
  return img.decode().then(() => img)
}

/**
 * Ink swirls behind the hero that you can stir with the pointer. Fills its positioned parent.
 * Where WebGL2 isn't available, the same swirls are shown as still images.
 */
export default function InkSwirls() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [fallback, setFallback] = useState(false)
  const engineRef = useRef<Engine | null>(null)
  const theme = useTheme()

  useEffect(() => {
    const { inkColor, inkStrength } = themeInk()
    engineRef.current?.setInk(inkColor, inkStrength)
  }, [theme])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let engine: Engine | null = null
    let resize: ResizeObserver | undefined
    let onScreen: IntersectionObserver | undefined
    let cancelled = false

    Promise.all([load(swirlUrl), load(wispUrl)])
      .then(([swirl, wisp]) => {
        if (cancelled) return
        try {
          engine = new Engine(canvas, { images: { swirl, wisp }, ...themeInk(), reducedMotion: motion.matches, onFail: () => setFallback(true) })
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
    return (
      <div className="ink-swirls" aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        {SWIRLS.map((s, i) => {
          // rect() in percent of the box: left/top/width
          const [x, y, w] = s.rect(100, 100, 1)
          return (
            <img
              key={i}
              src={URLS[s.image]}
              alt=""
              style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: `${w}%`, opacity: s.opacity * (theme === 'dark' ? 0.4 : 1), ...(theme === 'dark' ? { filter: 'invert(1)', mixBlendMode: 'screen' } : { mixBlendMode: 'multiply' }) }}
            />
          )
        })}
      </div>
    )
  }

  return <canvas ref={canvasRef} className="ink-swirls" aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
}

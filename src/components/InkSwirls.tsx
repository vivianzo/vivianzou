import { useEffect, useRef, useState } from 'react'
import swirlUrl from '../assets/swirl.webp'
import wispUrl from '../assets/wisp.webp'
import { InkSwirls as Engine, SWIRLS, type InkImage } from '../lib/inkSwirls'

const URLS: Record<InkImage, string> = { swirl: swirlUrl, wisp: wispUrl }

/** --color-ink (espresso), 0–1. */
const INK: [number, number, number] = [0x3a / 255, 0x30 / 255, 0x2a / 255]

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
          engine = new Engine(canvas, { images: { swirl, wisp }, inkColor: INK, reducedMotion: motion.matches, onFail: () => setFallback(true) })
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
    }
  }, [])

  if (fallback) {
    return (
      <div aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        {SWIRLS.map((s, i) => {
          // rect() in percent of the box: left/top/width
          const [x, y, w] = s.rect(100, 100, 1)
          return (
            <img
              key={i}
              src={URLS[s.image]}
              alt=""
              style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: `${w}%`, opacity: s.opacity, mixBlendMode: 'multiply' }}
            />
          )
        })}
      </div>
    )
  }

  return <canvas ref={canvasRef} aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
}

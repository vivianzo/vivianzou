import { useEffect, useState } from 'react'
import { animate, useMotionValue, useReducedMotion } from 'motion/react'
import Brushstroke from './components/Brushstroke'

export default function App() {
  const progress = useMotionValue(0)
  const stamp = useMotionValue(0)
  const reduce = useReducedMotion()
  // Wait until the stroke's texture is rendered, so the first frames don't stutter.
  // Null until then; false if the browser can only show the finished stroke.
  const [ready, setReady] = useState<boolean | null>(null)

  // Paint the stroke once on load. The brush is already moving in the first frame
  // (an ease-in from rest reads as a hitch right after the press) and keeps a
  // nearly even pace; it speeds up as it lifts off (see timeMap). The seal follows.
  useEffect(() => {
    if (ready === null) return
    if (reduce || !ready) {
      progress.set(1)
      stamp.set(1)
      return
    }
    const delay = 0.15
    const duration = 3
    const stroke = animate(progress, 1, { duration, delay, ease: [0.3, 0.2, 0.65, 0.8] })
    const seal = animate(stamp, 1, { duration: 0.22, delay: delay + duration + 0.08, ease: [0.3, 0, 0.2, 1] })
    return () => {
      stroke.stop()
      seal.stop()
    }
  }, [progress, stamp, reduce, ready])

  return (
    <header style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
      <Brushstroke progress={progress} stamp={stamp} onReady={setReady} />
      <div style={{ position: 'relative', maxWidth: 1080, height: '100%', margin: '0 auto', padding: '0 24px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 20 }}>
        <h1 style={{ fontSize: 'clamp(48px, 8vw, 88px)', lineHeight: 1.05 }}>Hi, I’m Vivian.</h1>
        <p style={{ fontSize: 19, margin: 0, color: 'var(--color-text-link)' }}>CS + Math at Northeastern.</p>
      </div>
    </header>
  )
}

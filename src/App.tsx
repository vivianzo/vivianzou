import { useRef } from 'react'
import { useReducedMotion, useScroll } from 'motion/react'
import Brushstroke from './components/Brushstroke'

export default function App() {
  const track = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  // The hero stays pinned while you scroll through this track; the stroke paints over it.
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] })

  // With reduced motion the stroke is already drawn, so there's nothing to scroll through.
  return (
    <div ref={track} style={{ height: reduce ? '100vh' : '260vh' }}>
      <header style={{ position: 'sticky', top: 0, height: '100vh', overflow: 'hidden' }}>
        <Brushstroke progress={scrollYProgress} />
        <div style={{ position: 'relative', maxWidth: 1080, height: '100%', margin: '0 auto', padding: '0 24px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 20 }}>
          <h1 style={{ fontSize: 'clamp(48px, 8vw, 88px)', lineHeight: 1.05 }}>Hi, I’m Vivian.</h1>
          <p style={{ fontSize: 19, margin: 0, color: 'var(--color-text-link)' }}>CS + Math at Northeastern.</p>
        </div>
      </header>
    </div>
  )
}

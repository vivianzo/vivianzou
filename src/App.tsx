import InkSwirls from './components/InkSwirls'

export default function App() {
  return (
    <header style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
      <InkSwirls />
      <div style={{ position: 'relative', maxWidth: 1080, height: '100%', margin: '0 auto', padding: '0 24px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 20 }}>
        <h1 style={{ fontSize: 'clamp(48px, 8vw, 88px)', lineHeight: 1.05 }}>
          Hi, I’m Vivian<span style={{ color: 'var(--color-seal)' }}>.</span>
        </h1>
        <p style={{ fontSize: 19, margin: 0, color: 'var(--color-text-link)' }}>CS + Math at Northeastern.</p>
      </div>
    </header>
  )
}

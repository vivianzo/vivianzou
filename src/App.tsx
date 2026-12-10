import Thread from './components/Thread'

const section: React.CSSProperties = {
  position: 'relative',
  zIndex: 1,
  maxWidth: 1080,
  margin: '0 auto',
  padding: '128px 24px',
  minHeight: '80vh',
}

export default function App() {
  return (
    <div style={{ position: 'relative', overflow: 'hidden' }}>
      <Thread />

      <header style={{ ...section, minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 24 }}>
        <h1 style={{ fontSize: 'clamp(48px, 8vw, 88px)', lineHeight: 1.05 }}>Hi, I’m Vivian.</h1>
        <p style={{ fontSize: 19, maxWidth: 520, margin: 0, color: 'var(--color-text-link)' }}>
          CS + Math at Northeastern. I like building apps that feel calm to use.
        </p>
      </header>

      <section id="work" style={section}>
        <h2 style={{ fontSize: 48 }}>Work</h2>
      </section>

      <section id="experience" style={section}>
        <h2 style={{ fontSize: 48 }}>Experience</h2>
      </section>

      <footer id="contact" style={{ ...section, minHeight: '60vh' }}>
        <h2 style={{ fontSize: 48 }}>Say hello</h2>
      </footer>
    </div>
  )
}

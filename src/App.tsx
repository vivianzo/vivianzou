import InkSwirls from './components/InkSwirls'
import ThemeToggle from './components/ThemeToggle'

export default function App() {
  return (
    <>
      <ThemeToggle />
      <header id="home" style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
        <InkSwirls />
        <div className="container" style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 20 }}>
          <h1 className="t-display">
            Hi, I’m Vivian<span style={{ color: 'var(--color-seal)' }}>.</span>
          </h1>
          <p className="t-lead">CS + Math at Northeastern.</p>
        </div>
      </header>
      <main>
        <section id="work" className="section" aria-labelledby="work-title">
          <div className="container">
            <h2 id="work-title" className="t-title">Work</h2>
            <p className="t-lead">Things I’ve built and studied.</p>
          </div>
        </section>
        <section id="about" className="section" aria-labelledby="about-title">
          <div className="container">
            <h2 id="about-title" className="t-title">About</h2>
          </div>
        </section>
        <section id="contact" className="section" aria-labelledby="contact-title">
          <div className="container">
            <h2 id="contact-title" className="t-title">Say hello.</h2>
          </div>
        </section>
      </main>
    </>
  )
}

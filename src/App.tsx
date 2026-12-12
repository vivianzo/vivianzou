import { useEffect } from 'react'
import Header from './components/Header'
import InkSwirls from './components/InkSwirls'
import Mountains from './components/Mountains'
import Thread from './components/Thread'

export default function App() {
  // a shared link like …/#about: the sections only exist once React renders, after the
  // browser has already looked for the anchor, so jump there now
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1))
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
  }, [])

  return (
    <>
      <Header />
      <main>
        <section id="home" aria-labelledby="home-title" style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
          <InkSwirls />
          {/* the ribbon comes in through the sky, passes behind the near hills, then in front */}
          <Thread from="start" to="heroFront" />
          <Mountains />
          <Thread from="heroFront" to="heroEnd" />
          <div className="container" style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 20 }}>
            <h1 id="home-title" className="t-display">
              Hi, I’m Vivian<span style={{ color: 'var(--color-seal)' }}>.</span>
            </h1>
            <p className="t-lead">CS + Math at Northeastern.</p>
          </div>
        </section>
        <div className="after-hero">
          <Thread from="heroFront" to="end" />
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
        </div>
      </main>
    </>
  )
}

import { useEffect } from 'react'
import Header from './components/Header/Header'
import Thread from './components/Thread/Thread'
import About from './sections/About/About'
import Contact from './sections/Contact/Contact'
import Hero from './sections/Hero/Hero'
import Work from './sections/Work/Work'

export default function App() {
  // a shared link like …/#about: the sections only exist once React renders, after the
  // browser has already looked for the anchor, so jump there now
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1))
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
  }, [])

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        <Hero />
        {/* past the hero the thread runs on behind everything below, but for About's stretch,
            which About draws itself, and Contact's, which shows only inside Contact */}
        <div className="after-hero">
          <Thread from="heroFront" to="aboutIn" />
          <Work />
          <About />
          <Contact />
        </div>
      </main>
    </>
  )
}

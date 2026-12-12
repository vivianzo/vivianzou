import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import Seal from '../Seal/Seal'
import ThemeToggle from '../ThemeToggle/ThemeToggle'
import './Header.css'

const LINKS = [
  { id: 'work', label: 'Work' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
] as const

type SectionId = (typeof LINKS)[number]['id']

/**
 * Which section is under a line 40% down the viewport; null while on the hero.
 * `jumpTo` marks a clicked link active straight away and ignores the sections the smooth
 * scroll passes on its way, so the mark doesn't chase each one.
 */
function useActiveSection() {
  const [active, setActive] = useState<SectionId | null>(null)
  const jumping = useRef<number | null>(null)
  useEffect(() => {
    const els = ['home', ...LINKS.map((l) => l.id)].map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e)
    const io = new IntersectionObserver(
      (entries) => {
        if (jumping.current !== null) return
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id === 'home' ? null : (e.target.id as SectionId))
      },
      { rootMargin: '-40% 0px -60% 0px' },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [])
  const jumpTo = (id: SectionId | null) => {
    setActive(id)
    const done = () => {
      if (jumping.current !== null) clearTimeout(jumping.current)
      jumping.current = null
      removeEventListener('scrollend', done)
    }
    if (jumping.current !== null) clearTimeout(jumping.current)
    // scrollend where supported; the timeout covers the rest (and a click that doesn't scroll)
    jumping.current = window.setTimeout(done, 1200)
    addEventListener('scrollend', done, { once: true })
  }
  return [active, jumpTo] as const
}

/** Seal (home link) on the left; Work · About · Contact and the theme toggle on the right. */
export default function Header() {
  const [active, jumpTo] = useActiveSection()
  const [scrolled, setScrolled] = useState(false)
  const linkRefs = useRef<Partial<Record<SectionId, HTMLAnchorElement | null>>>({})
  const [mark, setMark] = useState({ x: 0, w: 0 })
  // false while hidden: the mark then jumps to its link without sliding, and fades in after
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 8)
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])

  // place the ink swipe under the active link (and keep it there if fonts or sizes change)
  useLayoutEffect(() => {
    const el = active && linkRefs.current[active]
    if (!el) {
      setShown(false)
      return
    }
    const place = () => setMark({ x: el.offsetLeft, w: el.offsetWidth })
    place()
    const ro = new ResizeObserver(place)
    ro.observe(el)
    if (el.parentElement) ro.observe(el.parentElement)
    // two frames: let the jump to the new place paint before the fade-in starts
    let raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => setShown(true))))
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [active])

  // the top of the page is just the plain URL: scroll up and drop any #section from the address
  const toTop = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    jumpTo(null)
    history.replaceState(null, '', location.pathname + location.search)
    scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  return (
    <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
      <div className="container site-header__inner">
        <a href={import.meta.env.BASE_URL} className="site-header__home" aria-label="Vivian Zou, back to top" aria-current={active === null ? 'location' : undefined} onClick={toTop}>
          <Seal />
        </a>
        <nav aria-label="Sections" className="site-nav">
          <div className="site-nav__links">
            <span className={`site-nav__mark${shown && active ? ' is-shown' : ''}`} aria-hidden style={{ transform: `translateX(${mark.x}px)`, width: mark.w }}>
              <svg className="site-nav__wash" viewBox="0 0 87 24" preserveAspectRatio="none">
                <path d="M0.3 14L7.3 9L30.3 6.5L60.3 5.5L79.3 7L74.3 10L84.3 12.5L70.3 16L44.3 18.5H18.3L5.3 17L0.3 14Z" opacity="0.24" />
                <path d="M9.3 12L40.3 9.5L72.3 10L46.3 13L14.3 14L9.3 12Z" opacity="0.17" />
                <path d="M52.3 4L82.3 5.5L56.3 6.5L52.3 4Z" opacity="0.22" />
                <path d="M46.3 20L76.3 17.5L52.3 21.5L46.3 20Z" opacity="0.2" />
                <path d="M2.3 19L22.3 20L4.3 21L2.3 19Z" opacity="0.14" />
                <path d="M64.3 13L86.3 11L70.3 14.5L64.3 13Z" opacity="0.17" />
              </svg>
              <span className="site-nav__dot" />
            </span>
            {LINKS.map((l) => (
              <a
                key={l.id}
                ref={(el) => {
                  linkRefs.current[l.id] = el
                }}
                href={`#${l.id}`}
                className="site-nav__link t-small"
                onClick={() => jumpTo(l.id)}
                aria-current={active === l.id ? 'location' : undefined}
              >
                {l.label}
              </a>
            ))}
          </div>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}

import { useEffect, useRef } from 'react'
import KnotClip from '../../components/Knot/KnotClip'
import Seal from '../../components/Seal/Seal'
import { photos } from '../../content/photos'
import { relayoutThread } from '../../lib/thread'
import { useNear } from '../../lib/useNear'
import { BEHIND, IN_FRONT, dropBundle, untieBundle } from '../../lib/thread/bundle'
import './About.css'

/**
 * About: a few words, 关于 brushed down the right, and the photos. They come tied in a bundle,
 * which glows, and beats twice as it comes into view, asking to be opened: click it and the bow is pulled, the thread
 * unwinds into a two-row line, and the photos ride out along it to hang, each clipped on with a
 * little knot (the thread does this: lib/thread/bundle.ts).
 */
export default function About() {
  const stage = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLUListElement>(null)
  // (the orchids are fetched only as the section comes near)
  const near = useNear(stage)

  useEffect(() => {
    // the thread measures the stage as it lays out: have it do so now the stage is here
    relayoutThread()
    // the bundle waits to beat until it's well onto the screen (it's placed by the thread, so
    // watch the button over it)
    const s = stage.current
    const b = s?.querySelector('.about__untie')
    const io = s && new IntersectionObserver(([e]) => e.isIntersecting && s.classList.add('is-near'), { threshold: 0.6 })
    if (b) io?.observe(b)
    return () => {
      io?.disconnect()
      dropBundle()
    }
  }, [])

  const untie = () => {
    // ease each photo out of its beat from wherever it is in it, rather than snapping (without
    // the motion, there's no beat to ease out of)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const el of still ? [] : (line.current?.querySelectorAll<HTMLElement>('.about__photo') ?? [])) {
      const cs = getComputedStyle(el)
      el.animate([{ scale: cs.scale, boxShadow: cs.boxShadow }, {}], { duration: 300, easing: 'ease-out' })
    }
    untieBundle()
    // the button is hidden now, which would drop focus to the page: move it to the photo list,
    // so keyboard users keep their place and screen readers announce the photos
    line.current?.focus({ preventScroll: true })
  }

  return (
    <section id="about" className="section about" aria-labelledby="about-title">
      <div ref={stage} className="about__stage">
        {near && (
          <>
            <div className="about__orchid about__orchid--left" aria-hidden />
            <div className="about__orchid about__orchid--right" aria-hidden />
          </>
        )}
        <svg className="about__thread about__thread--behind" aria-hidden>
          {BEHIND.map((p) => (
            <path key={p} data-piece={p} />
          ))}
        </svg>
        <div className="container about__head">
          <h2 id="about-title" className="t-title">
            About
          </h2>
          <p className="t-lead about__intro">
            I study Computer Science and Mathematics at Northeastern. A few sentences about what you like to work on, and the city you call home.
          </p>
          <div className="about__mark" aria-hidden>
            <span className="t-calligraphy">关于</span>
            <Seal size={64} motif="orchid" />
          </div>
        </div>
        <ul ref={line} className="container about__line" tabIndex={-1} aria-label="Photos">
          {photos.map((p, i) => (
            <li
              key={i}
              className="about__peg"
              onPointerEnter={(e) => {
                // (not under reduced motion, only once it's hanging, and not while it's still
                // settling or swaying: that plays out rather than starting again)
                const photo = e.currentTarget.querySelector('.about__photo[data-hung]')
                if (photo && !photo.getAnimations().some((a) => a.playState === 'running') && e.pointerType === 'mouse' && matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) photo.classList.add('is-swaying')
              }}
            >
              <figure className={`about__photo about__photo--${p.shape}`} onAnimationEnd={(e) => e.animationName === 'photo-sway' && e.currentTarget.classList.remove('is-swaying')}>
                <div className="about__print">{p.image && <img src={p.image} alt={p.alt ?? ''} loading="lazy" />}</div>
                <figcaption>{p.caption}</figcaption>
              </figure>
              <span className="about__pin" aria-hidden>
                <KnotClip size={30} />
              </span>
            </li>
          ))}
        </ul>
        {/* over the bundle (placed there by bundle.ts) */}
        <button type="button" className="about__untie" aria-label="Untie the photos" onClick={untie} />
        <svg className="about__thread about__thread--front" aria-hidden>
          {IN_FRONT.map((p) => (
            <path key={p} data-piece={p} />
          ))}
        </svg>
      </div>
    </section>
  )
}

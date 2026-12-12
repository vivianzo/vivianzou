import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { projects } from '../content/projects'
import Bow from './Bow'
import Seal from './Seal'

/**
 * Where each row's bow is tied, as a fraction of its thumbnail (from the Final board): it
 * alternates between the right and left edges, cycling every four rows.
 */
const BOWS = [
  { x: 1.044, y: 0.944 },
  { x: 0.063, y: 0.319 },
  { x: 1.044, y: 0 },
  { x: 0.063, y: 0.444 },
]

/** Thumbnail washes, cycling (the Project row component's note: celadon, indigo, ochre). */
const WASHES = ['celadon', 'indigo', 'ochre'] as const

function ProjectRow({ index }: { index: number }) {
  const p = projects[index]
  const bow = BOWS[index % BOWS.length]
  const ref = useRef<HTMLDivElement>(null)
  const side = bow.x > 0.5 ? 'right' : 'left'
  const [tied, setTied] = useState(false)

  // tie the bow once its knot reaches the line the ribbon is drawn to (75% down the screen),
  // or straight away if it's already above it (a link to a later section, a restored scroll)
  useEffect(() => {
    const el = ref.current?.querySelector('.bow__knot')
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting || e.boundingClientRect.top < 0) {
          setTied(true)
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -25% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const number = String(index + 1).padStart(2, '0')
  return (
    <article className="project" aria-labelledby={`project-${number}`}>
      <div className={`project__thumb project__thumb--${WASHES[index % WASHES.length]}`}>
        {p.image && <img src={p.image} alt="" loading="lazy" />}
        <div ref={ref} className="project__bow" data-side={side} style={{ '--bx': `${bow.x * 100}%`, '--by': `${bow.y * 100}%` } as CSSProperties}>
          <Bow tied={tied} />
        </div>
      </div>
      <div className="project__info">
        <p className="t-label project__number">{number}</p>
        <h3 id={`project-${number}`} className="t-heading">
          {p.title}
        </h3>
        <p className="project__blurb">{p.blurb}</p>
        <p className="t-label project__tags">{p.tags.join(' · ')}</p>
        {p.href && (
          <a className="t-small project__link" href={p.href} aria-describedby={`project-${number}`}>
            View project<span aria-hidden> →</span>
          </a>
        )}
      </div>
    </article>
  )
}

export default function Work() {
  return (
    <section id="work" className="section work" aria-labelledby="work-title">
      <div className="work__bamboo" aria-hidden />
      <div className="container">
        <header className="work__head">
          <div>
            <h2 id="work-title" className="t-title">
              Work
            </h2>
            <p className="t-lead">Things I’ve built and studied.</p>
          </div>
          <div className="work__mark" aria-hidden>
            <span className="t-calligraphy">作品</span>
            <Seal size={64} motif="bamboo" />
          </div>
        </header>
        <div className="work__list">
          {projects.map((_, i) => (
            <ProjectRow key={i} index={i} />
          ))}
        </div>
      </div>
    </section>
  )
}

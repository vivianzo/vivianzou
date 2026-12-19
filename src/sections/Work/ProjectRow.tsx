import { useState } from 'react'
import Knot, { type KnotKind } from '../../components/Knot/Knot'
import type { Project } from '../../content/projects'
import './ProjectRow.css'

/**
 * The knot hung beside each project, cycling every three rows (Final board, Work): an endless
 * knot at the picture's top right, a flower knot at its top left (where the thread dives behind
 * the picture), then a clover knot at the top right again.
 */
const KNOTS: { kind: KnotKind; side: 'left' | 'right'; scale: number }[] = [
  { kind: 'endless', side: 'right', scale: 0.6 },
  { kind: 'flower', side: 'left', scale: 0.62 },
  { kind: 'clover', side: 'right', scale: 0.7 },
]

/** Thumbnail washes, cycling (the Project row component's note: celadon, indigo, ochre). */
const WASHES = ['celadon', 'indigo', 'ochre'] as const

/** One project: its picture with a knot hung beside it, and its words. */
export default function ProjectRow({ project: p, index }: { project: Project; index: number }) {
  const knot = KNOTS[index % KNOTS.length]
  // the thread hangs the knot (data-hung, set in lib/thread) as it's drawn past it; a hover sets
  // it swaying, and the sway plays out even if the pointer leaves
  const [swaying, setSwaying] = useState(false)

  const number = String(index + 1).padStart(2, '0')
  return (
    <article
      className="project"
      aria-labelledby={`project-${number}`}
      onPointerEnter={(e) => {
        // (not under reduced motion; a sway already going then plays out, so it ends and clears)
        const hung = e.currentTarget.querySelector('.project__knot[data-hung]')
        if (hung && e.pointerType === 'mouse' && matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) setSwaying(true)
      }}
    >
      {/* the knot sits beside the picture, not in it, so it blends with the page like the thread */}
      <div className="project__media">
        {p.shots && p.href ? (
          // (the same link as "View project", for the pointer only)
          <a className="project__thumb project__shots" href={p.href} tabIndex={-1} aria-hidden>
            {p.shots.slice(0, 3).map((src) => (
              <span key={src} className="project__shot">
                <img src={src} alt="" loading="lazy" decoding="async" />
              </span>
            ))}
          </a>
        ) : (
          <div className={`project__thumb project__thumb--${WASHES[index % WASHES.length]}`}>{p.image && <img src={p.image} alt="" loading="lazy" />}</div>
        )}
        <div
          className={`project__knot${swaying ? ' is-swaying' : ''}`}
          data-side={knot.side}
          onAnimationEnd={(e) => {
            if (e.animationName === 'knot-sway') setSwaying(false)
          }}
        >
          <Knot kind={knot.kind} scale={knot.scale} />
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
            View project<span aria-hidden>→</span>
          </a>
        )}
      </div>
    </article>
  )
}

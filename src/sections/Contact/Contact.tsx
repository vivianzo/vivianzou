import { useRef } from 'react'
import mistUrl from '../../assets/mist.webp'
import InkSwirls from '../../components/InkSwirls/InkSwirls'
import Seal from '../../components/Seal/Seal'
import Thread from '../../components/Thread/Thread'
import { email, github, linkedin } from '../../content/contact'
import type { Swirl } from '../../lib/inkSwirls'
import { useNear } from '../../lib/useNear'
import './Contact.css'

/**
 * Mist over the city: one bank of it (Figma, generated), laid seven times across the skyline, the
 * far ones higher, softer and slower. Some banks are in the paper's colour, veiling the buildings,
 * and some in ink, darkening the air behind them, as an ink-wash painting shows fog. It drifts and
 * stirs as the hero's swirls do. (tone 0: paper, 1: ink; see MIST_COLORS)
 */
const MIST: Swirl[] = [
  { image: 'mist', rect: (w, h, k) => [-0.1 * w, 0.1 * h, 0.7 * w, 0.7 * w * k], flow: 0.04, opacity: 0.4, blur: 1.8, carried: 0.3, tone: 1 },
  { image: 'mist', rect: (w, h, k) => [0.45 * w, 0.16 * h, 0.66 * w, 0.66 * w * k], flow: 0.04, opacity: 0.35, blur: 1.6, carried: 0.3, tone: 1 },
  { image: 'mist', rect: (w, h, k) => [-0.2 * w, 0.3 * h, 0.86 * w, 0.86 * w * k], flow: 0.05, opacity: 0.95, blur: 1.2, carried: 0.45 },
  { image: 'mist', rect: (w, h, k) => [0.38 * w, 0.37 * h, 0.8 * w, 0.8 * w * k], flow: 0.05, opacity: 0.9, blur: 1, carried: 0.5 },
  { image: 'mist', rect: (w, h, k) => [0.12 * w, 0.52 * h, 0.8 * w, 0.8 * w * k], flow: 0.05, opacity: 0.35, blur: 0.6, carried: 0.8, tone: 1 },
  { image: 'mist', rect: (w, h, k) => [-0.06 * w, 0.62 * h, 1.1 * w, 1.1 * w * k], flow: 0.06, opacity: 0.85, blur: 0.3, carried: 1.1 },
  { image: 'mist', rect: (w, h, k) => [0.55 * w, 0.7 * h, 0.6 * w, 0.6 * w * k], flow: 0.06, opacity: 0.8, blur: 0.2, carried: 1.3 },
]
const MIST_COLORS = ['--color-bg-page', '--color-ink']

/**
 * Contact (Final board, Contact): "Say hello.", the email, GitHub and LinkedIn on the right, 联系
 * brushed down beside them, an ink-wash New York skyline along the bottom, and the lotus seal
 * stamped beside One World Trade Center. The red thread comes in from About, makes two loose
 * loops over the city and trails off into it; a few petals fall where it ends (the thread places
 * them and lets them fall: lib/thread/routes.ts). Mist drifts over the city, light and dark, and
 * stirs under the pointer.
 */
export default function Contact() {
  // (the skyline and the mist are fetched and set up only as the section comes near)
  const section = useRef<HTMLElement>(null)
  const near = useNear(section)
  return (
    <section ref={section} id="contact" className="section contact" aria-labelledby="contact-title">
      {near && <div className="contact__skyline" aria-hidden />}
      {near && <InkSwirls paintings={{ mist: mistUrl }} layers={MIST} colors={MIST_COLORS} strength="--mist-strength" className="contact__mist" />}
      {/* the thread, on from About: over the city, behind the words. Its layer is cut off at the
          top edge, where About's own stretch stops */}
      <Thread from="aboutOut" to="end" />
      <div className="container contact__head">
        <div className="contact__words">
          <h2 id="contact-title" className="contact__title">
            Say hello<span className="contact__stop">.</span>
          </h2>
          <div className="contact__links">
            <a className="contact__email" href={`mailto:${email}`}>
              {email}
            </a>
            <span className="contact__icons">
              <a className="contact__icon" href={github} target="_blank" rel="noreferrer" aria-label="GitHub (opens in a new tab)">
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57l-.01-2.04c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .31.2.69.82.57A12 12 0 0 0 12 .3" />
                </svg>
              </a>
              <a className="contact__icon" href={linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn (opens in a new tab)">
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.41v1.56h.05a3.74 3.74 0 0 1 3.37-1.85c3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13Zm1.78 13.02H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
                </svg>
              </a>
            </span>
          </div>
        </div>
        <div className="contact__mark" aria-hidden>
          <span className="t-calligraphy">联系</span>
        </div>
      </div>
      {/* (stamped beside One World Trade Center, on the skyline) */}
      <span className="contact__seal" aria-hidden>
        <Seal size={60} motif="lotus" />
      </span>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="contact__petal" style={{ '--i': i } as React.CSSProperties} aria-hidden />
      ))}
    </section>
  )
}

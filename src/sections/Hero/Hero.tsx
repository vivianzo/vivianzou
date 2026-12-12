import InkSwirls from '../../components/InkSwirls/InkSwirls'
import Mountains from '../../components/Mountains/Mountains'
import Thread from '../../components/Thread/Thread'
import './Hero.css'

/** The hero: ink swirls in the sky, the red thread coming in through it, and the hills. */
export default function Hero() {
  return (
    <section id="home" className="hero" aria-labelledby="home-title">
      <InkSwirls />
      {/* the ribbon comes in through the sky, passes behind the near hills, then in front */}
      <Thread from="start" to="heroFront" />
      <Mountains />
      <Thread from="heroFront" to="heroEnd" />
      <div className="container hero__content">
        <h1 id="home-title" className="t-display">
          Hi, I’m Vivian<span className="hero__dot">.</span>
        </h1>
        <p className="t-lead">CS + Math at Northeastern.</p>
      </div>
    </section>
  )
}

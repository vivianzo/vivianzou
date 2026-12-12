import Seal from '../../components/Seal/Seal'
import { projects } from '../../content/projects'
import ProjectRow from './ProjectRow'
import './Work.css'

/** The Work section: its header, with 作品 brushed down the right, and the list of projects. */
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
          {projects.map((p, i) => (
            <ProjectRow key={i} project={p} index={i} />
          ))}
        </div>
      </div>
    </section>
  )
}

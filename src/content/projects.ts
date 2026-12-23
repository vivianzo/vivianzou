import bcDetail from '../assets/projects/birdie-claire-detail.webp'
import bcHome from '../assets/projects/birdie-claire-home.webp'
import bcLanding from '../assets/projects/birdie-claire-landing.webp'

/** The projects in the Work list, in order. */
export type Project = {
  title: string
  blurb: string
  tags: string[]
  /** Where "View project" goes; left out, the row has no link. */
  href?: string
  /** A screenshot or picture; left out, the thumbnail is a plain wash. */
  image?: string
  /** Up to three screens fanned in place of the picture, back to front. */
  shots?: string[]
}

export const projects: Project[] = [
  {
    title: 'Birdie & Claire',
    blurb:
      'Outfit styling app for a fashion brand: semantic product search over FashionCLIP embeddings in pgvector, outfit-aware suggestions for empty slots, and a Go API (Fiber + Huma, OpenAPI 3.1) with a generated, typed React client.',
    tags: ['Go', 'Postgres + pgvector', 'React', 'TypeScript'],
    href: '#projects/birdie-claire',
    shots: [bcLanding, bcHome, bcDetail],
  },
  {
    title: 'Project 2',
    blurb: 'Two or three lines on what it is, what you built, and what you learned doing it.',
    tags: ['Python'],
  },
  {
    title: 'Project 3',
    blurb: 'Two or three lines on what it is, what you built, and what you learned doing it.',
    tags: ['Java'],
  },
]

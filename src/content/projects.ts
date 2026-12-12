/** The projects in the Work list, in order. Placeholders until the real ones are in (#17). */
export type Project = {
  title: string
  blurb: string
  tags: string[]
  /** Where "View project" goes; left out, the row has no link. */
  href?: string
  /** A screenshot or picture; left out, the thumbnail is a plain wash. */
  image?: string
}

export const projects: Project[] = [
  {
    title: 'Project 1',
    blurb: 'Two or three lines on what it is, what you built, and what you learned doing it.',
    tags: ['TypeScript', 'React'],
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

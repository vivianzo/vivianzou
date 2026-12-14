/** The photos in About, in the order they hang on the line. Placeholders until the real ones are in. */
export type Photo = {
  caption: string
  /** The picture's shape (its print keeps the white border and caption strip either way). */
  shape: 'portrait' | 'landscape'
  /** The picture; left out, the print is a plain wash. */
  image?: string
  /** What the picture shows, for screen readers (the caption is read too, so don't repeat it). */
  alt?: string
}

export const photos: Photo[] = [
  { caption: 'Home', shape: 'portrait' },
  { caption: 'Studio, late night', shape: 'landscape' },
  { caption: 'Ink study', shape: 'portrait' },
  { caption: 'First hackathon', shape: 'landscape' },
  { caption: 'Boston, 2022', shape: 'portrait' },
  { caption: 'Rooftop, Brooklyn', shape: 'landscape' },
  { caption: 'Bamboo, Kyoto', shape: 'portrait' },
  { caption: 'Team photo', shape: 'landscape' },
  { caption: 'New York', shape: 'landscape' },
  { caption: 'Coffee', shape: 'portrait' },
]

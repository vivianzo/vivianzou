import { sizes } from '../assets/photos/sizes'

/** The photos in About, in the order they hang on the line. */
export type Photo = {
  caption: string
  /** The picture's shape (its print keeps the white border and caption strip either way). */
  shape: 'portrait' | 'landscape'
  /** The picture; left out, the print is a plain wash. */
  image?: string
  /** What the picture shows, for screen readers (the caption is read too, so don't repeat it). */
  alt?: string
}

// the web copies made from photos/about by `npm run photos`, by name
const images = import.meta.glob<string>('../assets/photos/about/*.webp', { eager: true, import: 'default' })
const NAME = /([^/]+)\.webp$/
const byName = new Map(Object.entries(images).map(([path, url]) => [path.match(NAME)![1], url]))

/** Each photo by its file name (lowercased, with dashes), in hanging order. */
const ABOUT: { name: string; caption: string; alt: string }[] = [
  { name: 'granada-spain', caption: 'Granada, Spain', alt: 'Four friends on a terrace at dusk, the Alhambra lit on the hill behind them.' },
  { name: 'lisbon-portugal', caption: 'Lisbon, Portugal', alt: 'Looking out over the water from a sea wall, a green shore across the bay.' },
  { name: 'lake-colchuck', caption: 'Lake Colchuck', alt: 'Two swimmers waving from clear green water under a granite cliff and pines.' },
  { name: 'eon', caption: 'EON', alt: 'A dance team in matching black costumes, posed together in a hallway.' },
  { name: 'little-island-new-york', caption: 'Little Island, New York', alt: 'The Lower Manhattan skyline across the Hudson in the evening light.' },
  { name: 'mission-dolores-park', caption: 'Mission Dolores Park', alt: 'A sunny lawn with the San Francisco skyline beyond the trees.' },
  { name: 'climbing', caption: 'Climbing', alt: 'A climber reaching across colourful holds on a bouldering wall.' },
  { name: 'eon-seniors', caption: 'EON seniors', alt: 'A group of friends holding bouquets of flowers, smiling at the camera.' },
  { name: 'mt-rainier', caption: 'Mt. Rainier', alt: 'A rocky ridge trail with forested mountains rolling out below.' },
  { name: 'clerb', caption: 'Clerb', alt: 'Three friends posing outside a restaurant lit with purple neon.' },
]

const photo = (name: string, caption: string, alt?: string): Photo => {
  const [w, h] = sizes[`about/${name}`] ?? [4, 5]
  return { caption, alt, image: byName.get(name), shape: w > h ? 'landscape' : 'portrait' }
}

// any photo added to the folder but not listed yet hangs at the end, captioned by its name
const listed = new Set(ABOUT.map((p) => p.name))
const extra = [...byName.keys()].filter((n) => !listed.has(n)).sort()

export const photos: Photo[] = [
  ...ABOUT.filter((p) => byName.has(p.name)).map((p) => photo(p.name, p.caption, p.alt)),
  ...extra.map((n) => photo(n, n.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()))),
]

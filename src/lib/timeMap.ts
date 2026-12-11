import type { BrushPrep } from './brush'

/** Uncovered around the ink as well, so its rough edge and bleed show, in px. */
const MARGIN = 8

/** Pixels the brush never passes over: shown only once the stroke is finished. */
export const NEVER = 1e6

/**
 * How far each bristle reaches ahead of the brush, from one side of the stroke
 * to the other, as a fraction of the reach. Longer in the middle, a few
 * stragglers, so the front is ragged but keeps one shape as it moves.
 */
const BRISTLES = [0.1, 0.5, 0.75, 1, 0.6, 0.85, 0.3]

/** Where the brush starts to lift, as a fraction of the stroke. */
const LIFT = 0.85
/** How much faster the brush is moving by the time it leaves the paper. */
const LIFT_SPEED = 3.5

/**
 * The brush speeds up as it lifts: past LIFT, the stroke is only thin, broken
 * strands, so at an even pace the end would crawl through bare paper. Maps a
 * distance along the stroke to the brush position at which it's drawn.
 */
function liftTime(L: number) {
  const a = L * LIFT
  const span = L - a
  // ∫ 1 / speed, with speed easing from 1 up to LIFT_SPEED
  const N = 256
  const table = new Float32Array(N + 1)
  for (let i = 1; i <= N; i++) {
    const u = (i - 0.5) / N
    const speed = 1 + (LIFT_SPEED - 1) * u * u * (3 - 2 * u)
    table[i] = table[i - 1] + span / N / speed
  }
  return (s: number) => {
    if (s <= a) return s
    const f = (Math.min(s, L) - a) / span * N
    const i = Math.min(N - 1, Math.floor(f))
    return a + table[i] + (table[i + 1] - table[i]) * (f - i) + Math.max(0, s - L)
  }
}

/** How far the brush travels, in the units of the time map, to paint the whole stroke. */
export function strokeEnd(prep: BrushPrep) {
  return liftTime(prep.L)(prep.L)
}

/** Deterministic noise in [-1, 1] per pixel, for a fibrous edge on the front. */
function grain(x: number, y: number) {
  const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return (v - Math.floor(v)) * 2 - 1
}

/**
 * For every pixel, the distance along the stroke at which the brush reaches it,
 * on a grid of `width` × `height` CSS pixels. Revealing every pixel whose value
 * is below the brush's position draws the stroke; because the comparison is
 * continuous, the edge moves smoothly by fractions of a pixel.
 *
 * Each pixel belongs to the nearest part of the stroke, so where the stroke
 * passes close to itself, the later part still waits for the brush.
 */
export function buildTimeMap(prep: BrushPrep, width: number, height: number): Float32Array {
  const { samples, widths, brush, L, drops } = prep
  const time = new Float32Array(width * height).fill(NEVER)
  const dist = new Float32Array(width * height).fill(Infinity)
  const reach = brush * 0.6
  const lift = liftTime(L)
  const lead = (u: number) => {
    const f = ((Math.max(-1, Math.min(1, u)) + 1) / 2) * (BRISTLES.length - 1)
    const i = Math.min(BRISTLES.length - 2, Math.floor(f))
    return reach * (BRISTLES[i] + (BRISTLES[i + 1] - BRISTLES[i]) * (f - i))
  }

  // Along the stroke: each short segment claims the pixels around it.
  for (let i = 0; i + 1 < samples.length; i++) {
    const a = samples[i]
    const b = samples[i + 1]
    const R = Math.max(widths[i] / 2, brush * 0.65) + MARGIN
    const abx = b.x - a.x
    const aby = b.y - a.y
    const len2 = abx * abx + aby * aby || 1
    const len = Math.sqrt(len2)
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - R))
    const x1 = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x) + R))
    const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - R))
    const y1 = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y) + R))
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5
        const t = Math.max(0, Math.min(1, ((px - a.x) * abx + (py - a.y) * aby) / len2))
        const dx = px - (a.x + abx * t)
        const dy = py - (a.y + aby * t)
        const d = Math.sqrt(dx * dx + dy * dy)
        const k = y * width + x
        if (d > R || d >= dist[k]) continue
        dist[k] = d
        // which side of the stroke, and how far across it: -1 … 1
        const u = (dx * -aby + dy * abx) / len / R
        time[k] = lift(a.s + t * len) - lead(u) + grain(x, y) * 1.5
      }
    }
  }

  // Where the brush first pressed down, a pooled blot that spreads out from the
  // tip as the brush starts to move, instead of appearing all at once.
  disc(samples[0].x, samples[0].y, widths[0] * 0.62 + MARGIN, 0, 0.7)
  // Splatter appears as the brush passes it; the flick past the end, at the end.
  for (const d of drops) disc(d.x, d.y, Math.max(d.rx, d.ry) + 3, lift(Math.min(d.s, L)))

  function disc(cx: number, cy: number, r: number, s: number, spread = 0) {
    const x0 = Math.max(0, Math.floor(cx - r))
    const x1 = Math.min(width - 1, Math.ceil(cx + r))
    const y0 = Math.max(0, Math.floor(cy - r))
    const y1 = Math.min(height - 1, Math.ceil(cy + r))
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx
        const dy = y + 0.5 - cy
        const k = y * width + x
        const d2 = dx * dx + dy * dy
        if (d2 > r * r) continue
        const t = s + Math.sqrt(d2) * spread
        if (t < time[k]) time[k] = t
      }
    }
  }

  return time
}

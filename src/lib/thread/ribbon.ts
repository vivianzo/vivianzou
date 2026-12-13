/**
 * Ribbon geometry: a flat ribbon along a centerline, drawn as one filled shape.
 *
 * The centerline goes through control points (a centripetal Catmull-Rom spline, so it
 * never loops or overshoots between them), sampled every few pixels with its arc length.
 * Each control point can give a relative width, so the ribbon narrows where it turns away
 * and widens where it faces you (the hero's widths are traced from the Final board). The
 * edges carry a faint irregularity, like dyed silk, and the end tapers to a soft point.
 */

export type Pt = { x: number; y: number; /** relative width, default 1 */ w?: number }

export type Samples = {
  x: Float32Array
  y: Float32Array
  /** Relative width. */
  w: Float32Array
  /** Arc length from the start, px. */
  s: Float32Array
  /** Unit normal (to the left of the direction of travel). */
  nx: Float32Array
  ny: Float32Array
  /** The sample index of each control point. */
  at: number[]
  length: number
}

const STEP = 3

/** Sample a smooth curve through the points, every ~3px. */
export function sampleCurve(points: Pt[]): Samples {
  const xs: number[] = []
  const ys: number[] = []
  const ws: number[] = []
  const n = points.length
  const at: number[] = []
  const W = (p: Pt) => p.w ?? 1
  if (n < 2) return pack(points.map((p) => p.x), points.map((p) => p.y), points.map(W), points.map((_, i) => i))
  const P = (i: number) => points[Math.max(0, Math.min(n - 1, i))]
  for (let i = 0; i < n - 1; i++) {
    const p0 = i === 0 ? mirror(P(1), P(0)) : P(i - 1)
    const p1 = P(i)
    const p2 = P(i + 1)
    const p3 = i + 2 >= n ? mirror(P(n - 2), P(n - 1)) : P(i + 2)
    const steps = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / STEP))
    at.push(xs.length)
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      const q = catmullRom(p0, p1, p2, p3, t)
      xs.push(q.x)
      ys.push(q.y)
      ws.push(W(p1) + (W(p2) - W(p1)) * (t * t * (3 - 2 * t)))
    }
  }
  xs.push(points[n - 1].x)
  ys.push(points[n - 1].y)
  ws.push(W(points[n - 1]))
  at.push(xs.length - 1)
  return pack(xs, ys, ws, at)
}

/** The points as they are, joined by straight lines: for a line already dense enough to look smooth. */
export function polyline(xs: ArrayLike<number>, ys: ArrayLike<number>, ws: ArrayLike<number>): Samples {
  return pack(Array.from(xs), Array.from(ys), Array.from(ws), Array.from(xs, (_, i) => i))
}

/** The ribbon's full width, px: 26 at 1440 wide, a little narrower or wider with the screen. */
export function ribbonWidth(): number {
  return 26 * Math.min(1.15, Math.max(0.65, innerWidth / 1440))
}

function mirror(a: Pt, b: Pt): Pt {
  return { x: 2 * b.x - a.x, y: 2 * b.y - a.y }
}

/** Centripetal Catmull-Rom (alpha 0.5) between p1 and p2. */
function catmullRom(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const d = (a: Pt, b: Pt) => Math.max(1e-4, Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)))
  const t0 = 0
  const t1 = t0 + d(p0, p1)
  const t2 = t1 + d(p1, p2)
  const t3 = t2 + d(p2, p3)
  const u = t1 + (t2 - t1) * t
  const lerp = (a: Pt, b: Pt, ta: number, tb: number): Pt => {
    const f = (u - ta) / (tb - ta)
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }
  }
  const a1 = lerp(p0, p1, t0, t1)
  const a2 = lerp(p1, p2, t1, t2)
  const a3 = lerp(p2, p3, t2, t3)
  const b1 = lerp(a1, a2, t0, t2)
  const b2 = lerp(a2, a3, t1, t3)
  return lerp(b1, b2, t1, t2)
}

function pack(xs: number[], ys: number[], ws: number[], at: number[]): Samples {
  const n = xs.length
  const x = Float32Array.from(xs)
  const y = Float32Array.from(ys)
  const w = Float32Array.from(ws)
  const s = new Float32Array(n)
  const nx = new Float32Array(n)
  const ny = new Float32Array(n)
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1])
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 2)
    const b = Math.min(n - 1, i + 2)
    const dx = x[b] - x[a]
    const dy = y[b] - y[a]
    const l = Math.hypot(dx, dy)
    // coincident points: keep the previous direction rather than pinching to nothing
    nx[i] = l ? -dy / l : i ? nx[i - 1] : 0
    ny[i] = l ? dx / l : i ? ny[i - 1] : 1
  }
  return { x, y, w, s, nx, ny, at, length: n ? s[n - 1] : 0 }
}

/** Index of the first sample at or past arc length `s`. */
export function indexAt(c: Samples, s: number): number {
  let lo = 0
  let hi = c.s.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (c.s[mid] < s) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** A faint irregularity along an edge (a few % of the half-width), like the selvedge of silk. */
function fray(s: number, phase: number): number {
  return 1 + 0.035 * Math.sin(s * 0.19 + phase) + 0.02 * Math.sin(s * 0.47 + phase * 1.7)
}

/** Over its last stretch the drawn ribbon narrows to a soft point. */
const TAPER = 90

/**
 * Path data for the part of the ribbon between arc lengths `from` and `to`, relative to a box
 * at (ox, oy) of height `h`: only the stretches inside the box (plus a margin) are emitted.
 * `width` is the full width, px. `head` is where the drawn ribbon ends: it tapers there, so it
 * trails off like a brushstroke instead of stopping square.
 */
export function ribbonPath(c: Samples, from: number, to: number, head: number, width: number, ox: number, oy: number, h: number): string {
  if (to <= from || c.s.length < 2) return ''
  const i0 = indexAt(c, from)
  const i1 = Math.min(c.s.length - 1, indexAt(c, to))
  if (i1 <= i0) return ''
  const f = (v: number) => (Math.round(v * 10) / 10).toString()
  const top = oy - width
  const bottom = oy + h + width
  let d = ''
  let left: string[] = []
  let right: string[] = []
  const flush = () => {
    if (left.length > 1) d += `M${left.join('L')}L${right.reverse().join('L')}Z`
    left = []
    right = []
  }
  for (let i = i0; i <= i1; i++) {
    if (c.y[i] < top || c.y[i] > bottom) {
      flush()
      continue
    }
    const s = c.s[i]
    const t = Math.min(1, Math.max(0, (head - s) / TAPER))
    const half = (width / 2) * c.w[i] * Math.max(0.06, Math.sqrt(t * (2 - t)))
    const x = c.x[i] - ox
    const y = c.y[i] - oy
    const hl = half * fray(s, 0)
    const hr = half * fray(s, 2.4)
    left.push(`${f(x + c.nx[i] * hl)} ${f(y + c.ny[i] * hl)}`)
    right.push(`${f(x - c.nx[i] * hr)} ${f(y - c.ny[i] * hr)}`)
  }
  flush()
  return d
}

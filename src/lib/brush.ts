/**
 * Calligraphy brush geometry. Pure math (no DOM), so the same stroke can be
 * rendered on the site and exported to Figma.
 *
 * A route of points becomes a smooth centerline (Catmull-Rom), which is then
 * outlined with a width that changes like a brush: a heavy press at the start,
 * thick/thin by direction, jagged edges, dry streaks, ink splatter, and
 * "flying white" (dry, broken strands) at the end.
 *
 * prepareBrush() does the expensive work once; renderBrush() cuts the stroke
 * at any point along its length, with a ragged brush tip at the cut.
 */

export type Pt = { x: number; y: number }

type Sample = Pt & { s: number; nx: number; ny: number; k: number }

/** Route for the hero screen, as fractions of the viewport's width and height. */
export const HOME_ROUTE: Pt[] = [
  { x: 0.6, y: 0.14 },
  { x: 0.8, y: 0.19 },
  { x: 0.91, y: 0.33 },
  { x: 0.82, y: 0.52 },
  { x: 0.56, y: 0.66 },
  { x: 0.3, y: 0.73 },
  { x: 0.16, y: 0.8 },
  { x: 0.3, y: 0.87 },
  { x: 0.6, y: 0.86 },
  { x: 0.84, y: 0.8 },
]

/**
 * Route for narrow screens. The heading fills almost the full width there, so
 * the stroke stays above and below it and only passes down the right margin.
 */
export const NARROW_ROUTE: Pt[] = [
  { x: 0.1, y: 0.1 },
  { x: 0.5, y: 0.07 },
  { x: 0.82, y: 0.14 },
  { x: 0.95, y: 0.3 },
  { x: 0.96, y: 0.5 },
  { x: 0.9, y: 0.69 },
  { x: 0.62, y: 0.8 },
  { x: 0.28, y: 0.84 },
  { x: 0.14, y: 0.9 },
  { x: 0.42, y: 0.94 },
  { x: 0.76, y: 0.9 },
]

function catmullRom(points: Pt[], perSegment = 24): Pt[] {
  const p = [points[0], ...points, points[points.length - 1]]
  const out: Pt[] = []
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]]
    for (let j = 0; j < perSegment; j++) {
      const t = j / perSegment
      const t2 = t * t
      const t3 = t2 * t
      out.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      })
    }
  }
  out.push(points[points.length - 1])
  return out
}

/** Resample a polyline to even spacing and attach normals and curvature. */
function resample(line: Pt[], step: number): Sample[] {
  const cum = [0]
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y))
  const total = cum[cum.length - 1]
  const pts: Pt[] = []
  let j = 0
  for (let s = 0; s <= total; s += step) {
    while (j < cum.length - 2 && cum[j + 1] < s) j++
    const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1)
    pts.push({ x: line[j].x + (line[j + 1].x - line[j].x) * f, y: line[j].y + (line[j + 1].y - line[j].y) * f })
  }
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(pts.length - 1, i + 1)]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    let k = 0
    if (i > 0 && i < pts.length - 1) {
      const a1 = Math.atan2(p.y - a.y, p.x - a.x)
      const a2 = Math.atan2(b.y - p.y, b.x - p.x)
      let d = a2 - a1
      while (d > Math.PI) d -= 2 * Math.PI
      while (d < -Math.PI) d += 2 * Math.PI
      k = Math.abs(d) / step
    }
    return { ...p, s: i * step, nx: -dy / len, ny: dx / len, k }
  })
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Deterministic random numbers, so the splatter is the same on every visit. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Smoothed random values per sample: irregular, not a repeating wave. */
function roughness(n: number, r: () => number): number[] {
  const raw = Array.from({ length: n }, () => r() * 2 - 1)
  const raw2 = Array.from({ length: n }, () => r() * 2 - 1)
  const avg = (a: number[], i: number, k: number) => {
    let sum = 0
    let c = 0
    for (let j = Math.max(0, i - k); j <= Math.min(n - 1, i + k); j++) {
      sum += a[j]
      c++
    }
    return sum / c
  }
  // Broad dents, fine fibers, and the odd sharp bite where a bristle skipped.
  const bites = Array.from({ length: n }, () => (r() < 0.025 ? -(0.8 + r() * 1.4) : 0))
  return raw.map((_, i) => {
    const bite = bites.slice(Math.max(0, i - 2), i + 3).reduce((m, b) => Math.min(m, b), 0)
    return Math.max(-1.6, Math.min(1, 2.6 * avg(raw2, i, 5) + 0.5 * avg(raw, i, 1) + bite))
  })
}

const f = (n: number) => n.toFixed(1)

/** Outline a run of samples with separate half-widths on each side. */
function outline(samples: Sample[], left: number[], right: number[], offset = 0): string {
  if (samples.length < 2) return ''
  const l: string[] = []
  const r: string[] = []
  samples.forEach((p, i) => {
    const cx = p.x + p.nx * offset
    const cy = p.y + p.ny * offset
    l.push(`${f(cx + p.nx * left[i])} ${f(cy + p.ny * left[i])}`)
    r.push(`${f(cx - p.nx * right[i])} ${f(cy - p.ny * right[i])}`)
  })
  return `M ${l.join(' L ')} L ${r.reverse().join(' L ')} Z`
}

function ellipse(x: number, y: number, rx: number, ry: number, rotDeg: number): string {
  // Two arcs make a closed ellipse; the rotation is applied to the arc itself.
  const a = (rotDeg * Math.PI) / 180
  const dx = Math.cos(a) * rx
  const dy = Math.sin(a) * rx
  return `M ${f(x - dx)} ${f(y - dy)} A ${f(rx)} ${f(ry)} ${f(rotDeg)} 1 0 ${f(x + dx)} ${f(y + dy)} A ${f(rx)} ${f(ry)} ${f(rotDeg)} 1 0 ${f(x - dx)} ${f(y - dy)} Z`
}

type Drop = { x: number; y: number; rx: number; ry: number; rot: number; s: number }
type Streak = { from: number; to: number; off: number; w: number }

export type BrushPrep = {
  samples: Sample[]
  widths: number[]
  L: number
  brush: number
  /** Index where the solid body ends and only dry strands remain. */
  bodyEnd: number
  drops: Drop[]
  /** Edge roughness per sample, one array per side. */
  edgeL: number[]
  edgeR: number[]
  /** Dry streaks: sample index ranges where bare paper shows through. */
  streaks: Streak[]
}

export type BrushFrame = {
  /** Ink: body, pooled blot, strands and splatter. */
  ink: string
  /** Dry streaks inside the body, painted in the paper color. */
  dry: string
  /** Where the brush is right now. */
  tip: Pt
}

/**
 * @param route  points as fractions of width/height
 * @param width  canvas width in px
 * @param height canvas height in px
 * @param brush  base brush width in px
 */
export function prepareBrush(route: Pt[], width: number, height: number, brush: number, seed = 11): BrushPrep {
  const pts = route.map((p) => ({ x: p.x * width, y: p.y * height }))
  const samples = resample(catmullRom(pts), 3)
  const L = samples[samples.length - 1].s || 1

  let widths = samples.map(({ s, k, nx, ny }) => {
    const t = s / L
    // The brush is held at an angle, so its width depends on the direction of
    // travel: broad moving down-left, a thin hairline moving down-right.
    const dir = 0.32 + 1.0 * Math.abs(Math.sin(Math.atan2(-nx, ny) - Math.PI / 4))
    const press = 1 + 0.75 * Math.exp(-((t / 0.035) ** 2)) // brush pressed down at the start
    const turn = 1 + Math.min(0.55, k * 38) // slower, wetter on turns
    const wobble = 1 + 0.16 * Math.sin(s / 41) + 0.1 * Math.sin(s / 97 + 1.3) + 0.08 * Math.sin(s / 13 + 0.4)
    const lift = 1 - smoothstep(0.82, 0.93, t) // brush lifting off into dry strands
    return brush * dir * press * turn * wobble * Math.max(0, lift)
  })
  // Only lightly smoothed, so the pressure changes stay abrupt.
  widths = widths.map((_, i) => {
    let sum = 0
    let n = 0
    for (let j = Math.max(0, i - 2); j <= Math.min(widths.length - 1, i + 2); j++) {
      sum += widths[j]
      n++
    }
    return sum / n
  })
  const found = widths.findIndex((w, i) => i > 10 && w < 0.4)
  const bodyEnd = found > 0 ? found : samples.length

  // Splatter.
  const r = rng(seed)
  const drops: Drop[] = []
  const s0 = samples[0]
  // Spray around the first touch of the brush.
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2
    const d = widths[0] * (0.75 + r() * 1.9)
    const size = 0.6 + r() ** 2 * 3.4
    drops.push({ x: s0.x + Math.cos(a) * d, y: s0.y + Math.sin(a) * d, rx: size * (1 + r()), ry: size, rot: (a * 180) / Math.PI, s: 0 })
  }
  // Droplets thrown off along the stroke, mostly on turns.
  for (let tries = 0; tries < 400 && drops.length < 60; tries++) {
    const i = Math.floor(r() * bodyEnd)
    const p = samples[i]
    if (r() > 0.04 + p.k * 90) continue
    const side = r() < 0.5 ? -1 : 1
    const off = side * (widths[i] * 0.5 + brush * (0.3 + r() * 1.6))
    const size = 0.5 + r() ** 3 * 2.8
    const rot = (Math.atan2(-p.nx, p.ny) * 180) / Math.PI
    drops.push({ x: p.x + p.nx * off, y: p.y + p.ny * off, rx: size * (1 + r() * 2.2), ry: size, rot, s: p.s })
  }
  // A flick of ink past the end as the brush lifts.
  const e = samples[samples.length - 1]
  const tx = e.ny
  const ty = -e.nx
  for (let i = 0; i < 9; i++) {
    const d = brush * (0.6 + i * 0.55 + r() * 0.5)
    const spread = (r() - 0.5) * brush * 0.9
    const size = Math.max(0.5, 2.4 - i * 0.22) * (0.6 + r() * 0.6)
    drops.push({ x: e.x + tx * d + e.nx * spread, y: e.y + ty * d + e.ny * spread, rx: size * 1.8, ry: size, rot: (Math.atan2(ty, tx) * 180) / Math.PI, s: L })
  }

  // Dry streaks: a few long, uneven hairlines where the bristles ran dry.
  const streaks: Streak[] = []
  for (let tries = 0; tries < 400 && streaks.length < 22; tries++) {
    const from = Math.floor(bodyEnd * (0.1 + Math.sqrt(r()) * 0.8)) // more as the ink runs out
    const len = Math.floor((15 + r() * 70) * (1 + r()))
    const to = Math.min(bodyEnd - 1, from + len)
    const mid = Math.floor((from + to) / 2)
    if (widths[mid] < brush * 0.6) continue // only where there is enough ink body
    streaks.push({ from, to, off: (r() - 0.5) * 0.8, w: 0.03 + r() ** 2 * 0.14 })
  }

  return { samples, widths, L, brush, bodyEnd, drops, edgeL: roughness(samples.length, r), edgeR: roughness(samples.length, r), streaks }
}

/** The stroke drawn up to `progress` (0–1) of its length. */
export function renderBrush(prep: BrushPrep, progress: number): BrushFrame {
  const { samples, widths, L, brush, bodyEnd, drops, edgeL, edgeR, streaks } = prep
  const headS = Math.max(0, Math.min(1, progress)) * L
  const done = progress >= 0.999
  if (headS <= 0) return { ink: '', dry: '', tip: samples[0] }

  const last = samples.findIndex((p) => p.s > headS)
  const count = last === -1 ? samples.length : last
  const tipLen = brush * 2.2
  const parts: string[] = []
  const dry: string[] = []

  // Body, with a ragged tip where the brush currently is.
  const n = Math.min(count, bodyEnd)
  if (n > 1) {
    const body = samples.slice(0, n)
    const left: number[] = []
    const right: number[] = []
    body.forEach((p, i) => {
      const toHead = headS - p.s
      // Keep the opening press full; only the moving tip narrows.
      const atTip = done ? 0 : (1 - smoothstep(0, tipLen, toHead)) * smoothstep(0, tipLen * 1.5, p.s)
      const w = widths[i] * (1 - 0.3 * atTip) // a little narrower at the tip
      const jag = 0.1 + 0.4 * atTip // and much rougher there
      left.push((w / 2) * Math.max(0.15, 1 + jag * edgeL[i]))
      right.push((w / 2) * Math.max(0.15, 1 + jag * edgeR[i]))
    })
    parts.push(outline(body, left, right))

    // Dry streaks: bare paper showing through where the brush ran out of ink.
    for (const st of streaks) {
      const to = Math.min(st.to, n - 1)
      if (to - st.from < 5) continue
      const run: Sample[] = []
      const half: number[] = []
      const cut = to < st.to // the brush is partway through this streak
      for (let i = st.from; i <= to; i++) {
        const p = samples[i]
        const u = (i - st.from) / (st.to - st.from) // taper in and out
        const fade = cut ? smoothstep(0, 8, to - i) : 1 // and toward the brush tip
        const off = st.off * widths[i] + edgeL[i] * widths[i] * 0.04
        run.push({ ...p, x: p.x + p.nx * off, y: p.y + p.ny * off })
        half.push(widths[i] * st.w * Math.sin(Math.PI * u) * fade * (0.7 + 0.3 * edgeR[i]))
      }
      dry.push(outline(run, half, half))
    }
  }

  // Ink pooled where the brush first touched the paper.
  const s0 = samples[0]
  const r0 = widths[0] * 0.62
  parts.push(ellipse(s0.x, s0.y, r0, r0 * 0.9, 0))

  // Flying white: the dry brush splits into thin broken strands at the end.
  const strands = [
    { off: -0.32, w: 0.22, seed: 0.7 },
    { off: -0.08, w: 0.3, seed: 2.1 },
    { off: 0.18, w: 0.24, seed: 4.4 },
    { off: 0.4, w: 0.14, seed: 5.9 },
  ]
  for (const st of strands) {
    let run: Sample[] = []
    let runW: number[] = []
    const flush = () => {
      if (run.length > 3) {
        // taper both ends to a point, like the tip of a single bristle clump
        const tapered = runW.map((w, j) => w * Math.sqrt(Math.sin((Math.PI * (j + 0.5)) / runW.length)))
        parts.push(outline(run, tapered, tapered, st.off * brush * 1.4))
      }
      run = []
      runW = []
    }
    for (let i = 0; i < count; i++) {
      const p = samples[i]
      const t = p.s / L
      if (t < 0.8) continue
      const gap = Math.sin(p.s / 9 + st.seed) + Math.sin(p.s / 23 + st.seed * 2)
      const fade = 1 - smoothstep(0.9, 1, t)
      const w = brush * st.w * (0.6 + 0.4 * Math.sin(p.s / 15 + st.seed)) * fade * smoothstep(0.8, 0.85, t)
      if (gap > -0.6 + t * 0.9 || w < 0.3) flush()
      else {
        run.push(p)
        runW.push(w / 2)
      }
    }
    flush()
  }

  // Splatter that the brush has already passed.
  for (const d of drops) if (d.s <= headS && (d.s < L || done)) parts.push(ellipse(d.x, d.y, d.rx, d.ry, d.rot))

  return { ink: parts.join(' '), dry: dry.join(' '), tip: samples[count - 1] }
}

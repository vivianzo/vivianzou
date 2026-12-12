import { ribbonPath, sampleCurve, indexAt, type Pt, type Samples } from './ribbon'

/**
 * The red thread: one ribbon through the whole page.
 *
 * Each section adds control points to one centerline in page coordinates (see SECTIONS).
 * The ribbon is drawn from its start up to where the centerline first dips below a line
 * 75% down the viewport, so it unfurls as you scroll; the hero's part is always drawn, and
 * draws itself in on load. Several <svg> layers can show different stretches of it, so it can
 * pass behind one thing and in front of another (the hero's hills).
 */

type Rect = { left: number; top: number; width: number; height: number }

/** Named points along the thread, for layers to start or stop at. */
export type Mark = 'start' | 'heroFront' | 'heroEnd' | 'end'

type Section = {
  id: string
  /** Control points in page coordinates, given the section's box and the thread so far. */
  build: (box: Rect, prev: Pt[]) => { points: Pt[]; marks?: Partial<Record<Mark, number>> }
}

// ---- the hero: traced from the Final board, in the mountain art's own pixels, so the ribbon
// stays put relative to the hills at any screen size (see .mountains: center bottom / cover)

const ART = { w: 1792, h: 386 }
// [x, y, relative width]
const HERO = {
  sky: [[1803.2, -434.5, 0.26], [1763.4, -421.0, 0.43], [1723.4, -407.5, 0.49], [1683.5, -393.6, 0.42], [1643.9, -379.4, 0.3], [1604.5, -364.4, 0.42], [1565.8, -347.9, 0.58], [1527.8, -329.5, 0.73], [1490.1, -310.8, 0.85], [1452.3, -291.9, 0.9], [1415.1, -272.0, 0.87], [1379.0, -250.2, 0.78], [1345.5, -224.7, 0.59], [1319.2, -192.4, 0.29], [1319.9, -152.6, 0.46], [1344.9, -119.0, 0.7], [1374.7, -89.3, 0.83], [1405.0, -59.8, 0.87], [1432.5, -28.0, 0.83], [1445.7, 10.9, 0.85], [1427.4, 48.1, 1.0], [1397.3, 77.7, 1.01], [1362.7, 101.7, 1.08]],
  hills: [[1414.6, 73.7, 0.33], [1391.5, 89.6, 0.44], [1367.7, 104.3, 0.54], [1343.2, 117.9, 0.65], [1318.1, 130.4, 0.73], [1292.4, 141.6, 0.8], [1266.2, 151.6, 0.87], [1239.3, 159.8, 0.91], [1211.7, 165.3, 0.95], [1183.8, 166.3, 0.99], [1155.8, 163.7, 0.99], [1128.3, 158.5, 0.96], [1100.9, 151.8, 0.91], [1073.9, 144.3, 0.84], [1047.0, 136.4, 0.77], [1020.1, 128.5, 0.7], [993.3, 120.6, 0.7], [965.6, 115.6, 0.73], [937.6, 114.1, 0.75], [909.8, 117.9, 0.78], [883.0, 126.1, 0.82], [857.2, 137.1, 0.85], [832.5, 150.5, 0.85]],
  front: [[842.6, 121.5, 0.57], [829.6, 136.4, 1.12], [809.0, 149.7, 1.05], [789.2, 164.6, 0.97], [770.7, 180.7, 0.86], [753.7, 198.4, 0.72], [738.6, 217.7, 0.54], [726.9, 239.1, 0.33], [723.6, 262.6, 0.37], [733.3, 285.0, 0.58], [747.8, 304.9, 0.73], [764.0, 323.4, 0.84], [780.5, 341.8, 0.89], [796.3, 360.7, 0.88], [810.1, 381.1, 0.81], [818.3, 404.1, 0.69], [816.3, 428.5, 0.6], [808.1, 451.8, 0.5], [796.1, 473.2, 0.43], [782.8, 494.0, 0.47], [768.8, 514.2, 0.5], [754.2, 534.0, 0.48], [739.3, 553.8, 0.42]],
} as const

/** How much lower the ribbon enters than on the board: eased out over its first stretch. */
const SKY_DROP = 260

/**
 * Work on a narrow screen, where each project's words sit under its picture: the ribbon keeps
 * to the side margins, and crosses over only just above each row's divider, clear of the text.
 */
function stackedWork(b: Rect, knots: { x: number; y: number; right: boolean }[]): Pt[] {
  const rows = [...document.querySelectorAll('#work .project')].map((el) => el.getBoundingClientRect().top + scrollY)
  const g = 14
  const side = (k: { right: boolean }) => (k.right ? b.left + b.width - g : b.left + g)
  // down the left margin from the hero, then each crossing just above a row's divider
  let at = { x: b.left + g, y: b.top + 120, right: false }
  const points: Pt[] = [{ ...at, w: 0.8 }]
  knots.forEach((k, i) => {
    const border = rows[i]
    if (border !== undefined && side(at) !== side(k)) {
      points.push({ x: side(at), y: border - 40, w: 0.85 })
      points.push({ x: side(k), y: border + 6, w: 0.85 })
    }
    points.push({ x: k.x, y: k.y, w: 0.6 })
    at = k
  })
  // and out down the same margin
  points.push({ x: side(at), y: b.top + b.height - 60, w: 0.8 })
  return points
}

const SECTIONS: Section[] = [
  {
    id: 'home',
    build: () => {
      const m = document.querySelector('.mountains')?.getBoundingClientRect()
      if (!m) return { points: [] }
      const k = Math.max(m.width / ART.w, m.height / ART.h)
      const ox = m.left + scrollX + (m.width - ART.w * k) / 2
      const oy = m.bottom + scrollY - ART.h * k
      const map = (p: readonly number[]) => ({ x: ox + p[0] * k, y: oy + p[1] * k, w: p[2] })
      // the sky stretch enters lower, settling onto the traced line by the curl
      const lower = (p: readonly number[], i: number, all: readonly (readonly number[])[]) => {
        const t = i / (all.length - 1)
        return [p[0], p[1] + SKY_DROP * (1 - t) ** 1.6, p[2]]
      }
      // where the traced pieces meet (out of sight behind the hills), skip a few points so the
      // ribbon turns smoothly instead of kinking
      const sky = HERO.sky.slice(0, -2).map(lower).map(map)
      const hills = HERO.hills.slice(4, -1).map(map)
      const front = HERO.front.slice(2).map(map)
      return { points: [...sky, ...hills, ...front], marks: { heroFront: sky.length + hills.length, heroEnd: sky.length + hills.length + front.length - 1 } }
    },
  },
  {
    id: 'work',
    // past 作品, then through the knot of each project's bow, swinging out to the left edge
    // whenever it crosses from a bow on the left to one on the right
    build: (b, prev) => {
      const centre = (el: Element) => {
        const r = el.getBoundingClientRect()
        return { x: r.left + scrollX + r.width / 2, y: r.top + scrollY + r.height / 2 }
      }
      // each knot, and which edge of its picture the bow is tied to
      const knots = [...document.querySelectorAll('#work .project__bow')].flatMap((el) => {
        const knot = el.querySelector('.bow__knot')
        return knot ? [{ ...centre(knot), right: el.getAttribute('data-side') === 'right' }] : []
      })
      if (matchMedia('(max-width: 860px)').matches) return { points: stackedWork(b, knots) }
      const mark = document.querySelector('#work .work__mark')?.getBoundingClientRect()
      const edge = b.left + Math.max(24, b.width * 0.025)
      // the hero leaves it falling down and to the left: let it fall a little further, then turn
      // it in a wide arc up toward 作品, rather than doubling back
      const from = prev[prev.length - 1] ?? { x: b.left + b.width * 0.45, y: b.top }
      const points: Pt[] = [
        { x: from.x - b.width * 0.025, y: from.y + 90, w: 0.75 },
        { x: from.x + b.width * 0.06, y: from.y + 190, w: 0.85 },
      ]
      if (mark && mark.width) points.push({ x: mark.right + scrollX + 24, y: mark.top + scrollY + mark.height * 0.55, w: 1 })
      // out past the right edge and back in under the first project's words, to its bow
      if (knots[0]?.right) {
        // in the margin beyond the text column, however wide that margin is
        const inner = document.querySelector('#work .work__list')?.getBoundingClientRect()
        const textRight = inner ? inner.right + scrollX : b.left + b.width * 0.9
        points.push({ x: textRight + (b.left + b.width - textRight) * 0.55, y: knots[0].y - 110, w: 1 })
        points.push({ x: knots[0].x + b.width * 0.2, y: knots[0].y + 20, w: 0.85 })
      }
      knots.forEach((k, i) => {
        points.push({ x: k.x, y: k.y, w: 0.6 })
        const next = knots[i + 1]
        if (!next) return
        if (!k.right && next.right) {
          points.push({ x: edge, y: k.y + (next.y - k.y) * 0.45, w: 0.95 })
          points.push({ x: k.x + (next.x - k.x) * 0.5, y: next.y - 20, w: 0.9 })
        } else {
          points.push({ x: k.x + (next.x - k.x) * 0.45, y: k.y + (next.y - k.y) * 0.55, w: 0.95 })
        }
      })
      const last = knots[knots.length - 1]
      if (last) points.push(!last.right ? { x: edge, y: last.y + 220, w: 0.9 } : { x: last.x - 150, y: last.y + 180, w: 0.9 })
      points.push({ x: b.left + b.width * 0.3, y: b.top + b.height - 40, w: 0.8 })
      return { points }
    },
  },
  // About and Contact: a simple path for now; each section's own ticket shapes it
  {
    id: 'about',
    build: (b) => ({
      points: [
        { x: b.left + b.width * 0.22, y: b.top + b.height * 0.35, w: 0.95 },
        { x: b.left + b.width * 0.7, y: b.top + b.height * 0.72, w: 0.6 },
        { x: b.left + b.width * 0.42, y: b.top + b.height * 0.98, w: 0.9 },
      ],
    }),
  },
  {
    id: 'contact',
    build: (b) => {
      // ends in a small loop: tied off
      const cx = b.left + b.width * 0.6
      const cy = b.top + b.height * 0.42
      const r = Math.min(60, b.width * 0.06)
      return {
        points: [
          { x: b.left + b.width * 0.3, y: b.top + b.height * 0.22 },
          { x: cx - r * 1.6, y: cy + r * 0.4 },
          { x: cx, y: cy + r },
          { x: cx + r, y: cy },
          { x: cx, y: cy - r },
          { x: cx - r * 0.7, y: cy + r * 0.2 },
          { x: cx + r * 0.4, y: cy + r * 2.2 },
        ],
      }
    },
  },
]

// ---- state

type Layer = { el: SVGSVGElement; from: Mark; to: Mark; ox: number; oy: number; h: number; path: SVGPathElement }

const layers = new Set<Layer>()
let curve: Samples | null = null
let marks: Record<Mark, number> = { start: 0, heroFront: 0, heroEnd: 0, end: 0 }
let drawn = 0
let target = 0
let raf = 0
let last = 0
let reduced = false
let width = 24

function layout() {
  const points: Pt[] = []
  const at: Partial<Record<Mark, number>> = {}
  for (const sec of SECTIONS) {
    const el = document.getElementById(sec.id)
    if (!el) continue
    const r = el.getBoundingClientRect()
    const { points: p, marks: m } = sec.build({ left: r.left + scrollX, top: r.top + scrollY, width: r.width, height: r.height }, points)
    for (const [k, i] of Object.entries(m ?? {})) at[k as Mark] = points.length + i
    points.push(...p)
  }
  if (points.length < 2) {
    // nothing to thread through (sections missing): draw nothing
    curve = null
    for (const l of layers) l.path.removeAttribute('d')
    return
  }
  const c = (curve = sampleCurve(points))
  const sAt = (i: number | undefined) => (i === undefined ? 0 : c.s[c.at[i]])
  marks = { start: 0, heroFront: sAt(at.heroFront), heroEnd: sAt(at.heroEnd), end: c.length }
  width = 26 * Math.min(1.15, Math.max(0.65, innerWidth / 1440))
  for (const l of layers) place(l)
  aim()
  if (reduced) drawn = target
  draw()
}

function place(l: Layer) {
  const r = l.el.getBoundingClientRect()
  l.ox = r.left + scrollX
  l.oy = r.top + scrollY
  l.h = r.height
  // anchor the dye texture to the page, so it runs on unbroken from one layer to the next
  l.el.style.setProperty('--ox', `${l.ox}px`)
  l.el.style.setProperty('--oy', `${l.oy}px`)
}

/** How far the ribbon should be drawn: up to where it first passes the line 75% down the screen. */
function aim() {
  if (!curve) return
  if (reduced) {
    target = curve.length
    return
  }
  const line = scrollY + innerHeight * 0.75
  let i = indexAt(curve, marks.heroEnd)
  while (i < curve.y.length - 1 && curve.y[i] < line) i++
  target = Math.max(marks.heroEnd, curve.s[i])
}

function draw() {
  if (!curve) return
  for (const l of layers) {
    const from = marks[l.from]
    const to = Math.min(marks[l.to], drawn)
    l.path.setAttribute('d', ribbonPath(curve, from, to, drawn, width, l.ox, l.oy, l.h))
  }
}

function frame(now: number) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
  last = now
  // ease toward the target, but no faster than a hand could draw it
  const d = target - drawn
  const step = d * (1 - Math.exp(-dt / 0.35))
  const max = 2600 * dt
  drawn += Math.max(-max, Math.min(max, step))
  if (Math.abs(target - drawn) < 0.5) drawn = target
  draw()
  raf = drawn === target ? 0 : requestAnimationFrame(frame)
}

function kick() {
  if (!curve) return
  aim()
  if (reduced) {
    if (drawn !== target) {
      drawn = target
      draw()
    }
    return
  }
  if (!raf && drawn !== target) {
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
}

// ---- wiring: starts with the first layer, stops with the last

let observer: ResizeObserver | null = null
let motion: MediaQueryList | null = null
let pending = 0
const relayout = () => {
  cancelAnimationFrame(pending)
  pending = requestAnimationFrame(() => {
    // a late callback (fonts loading) after the last layer went away: nothing to do
    if (!layers.size) return
    layout()
    kick()
  })
}
const onMotion = () => {
  reduced = !!motion?.matches
  relayout()
}

function start() {
  motion = matchMedia('(prefers-reduced-motion: reduce)')
  reduced = motion.matches
  motion.addEventListener('change', onMotion)
  addEventListener('scroll', kick, { passive: true })
  addEventListener('resize', relayout)
  observer = new ResizeObserver(relayout)
  observer.observe(document.body)
  document.fonts?.ready.then(relayout)
  relayout()
}

function stop() {
  motion?.removeEventListener('change', onMotion)
  removeEventListener('scroll', kick)
  removeEventListener('resize', relayout)
  observer?.disconnect()
  cancelAnimationFrame(raf)
  cancelAnimationFrame(pending)
  raf = 0
  curve = null
  drawn = 0
}

/** Show the stretch of the thread between two marks in this <svg> (which covers its container). */
export function addLayer(el: SVGSVGElement, from: Mark, to: Mark) {
  const path = el.querySelector('path')
  if (!path) return () => {}
  const l: Layer = { el, from, to, ox: 0, oy: 0, h: 0, path }
  layers.add(l)
  if (layers.size === 1) start()
  else relayout()
  return () => {
    layers.delete(l)
    if (!layers.size) stop()
  }
}

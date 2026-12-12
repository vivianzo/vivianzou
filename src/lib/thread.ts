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
  build: (box: Rect, prev: Pt[]) => { points: Pt[]; marks?: Partial<Record<Mark, number>>; hangs?: Hang[] }
}

/** Something hung on the thread at one of its points: marked data-hung once the thread is drawn past it. */
type Hang = { el: Element; at: number }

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

/** A project row, as the Work route needs it (page coordinates). */
type Row = {
  bottom: number
  thumb: { left: number; right: number; top: number; bottom: number }
  info: { left: number; right: number }
  /** The top of its knot's cord: the thread passes through here, 30px above the divider. */
  knot: { x: number; y: number; el: Element }
}

function rows(): Row[] {
  const page = (r: DOMRect) => ({ left: r.left + scrollX, right: r.right + scrollX, top: r.top + scrollY, bottom: r.bottom + scrollY })
  return [...document.querySelectorAll('#work .project')].flatMap((el) => {
    const thumb = el.querySelector('.project__media')
    const info = el.querySelector('.project__info')
    const knot = el.querySelector<HTMLElement>('.project__knot')
    if (!thumb || !info || !knot) return []
    const r = page(el.getBoundingClientRect())
    const t = page(thumb.getBoundingClientRect())
    // from its offsets, which ignore its sway: centred on its left edge (translate -50%)
    const knotAt = { x: t.left + knot.offsetLeft, y: t.top + knot.offsetTop, el: knot }
    return [{ bottom: r.bottom, thumb: t, info: page(info.getBoundingClientRect()), knot: knotAt }]
  })
}

/**
 * Work on a narrow screen, where each project's words sit under its picture: the ribbon keeps
 * to the side margins, and crosses over just above each row's divider, through its knot.
 */
function stackedWork(b: Rect, rs: Row[]): { points: Pt[]; hangs: Hang[] } {
  const g = 14
  const side = [b.left + g, b.left + b.width - g]
  let at = 0
  const points: Pt[] = [{ x: side[at], y: b.top + 120, w: 0.8 }]
  const hangs: Hang[] = []
  for (const r of rs) {
    // the last line of the row above ends 10px over the knot: keep below it
    points.push({ x: side[at], y: r.knot.y - 4, w: 0.45 })
    hangs.push({ el: r.knot.el, at: points.length })
    points.push({ x: r.knot.x, y: r.knot.y, w: 0.9 })
    at = 1 - at
    points.push({ x: side[at], y: r.knot.y + 12, w: 0.45 })
  }
  points.push({ x: side[at], y: b.top + b.height - 60, w: 0.8 })
  return { points, hangs }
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
      // and it ends in the hills, heading down and to the right: Work turns it from there (the
      // traced line's last wobble, under the art, made a kink in that turn). heroEnd is carried
      // on past the hero's bottom edge in layout()
      const front = HERO.front.slice(2, 13).map(map)
      return { points: [...sky, ...hills, ...front], marks: { heroFront: sky.length + hills.length, heroEnd: sky.length + hills.length + front.length - 1 } }
    },
  },
  {
    id: 'work',
    // behind 作, then through the knot over each project, in a cycle of three rows (Final board,
    // Work): right to left above the row, down the left margin; into the next row's top-left
    // corner and behind its picture; then left to right above the next, and down the right
    // margin. It twists narrow at the turns and opens out along the straights, like silk
    build: (b, prev) => {
      const rs = rows()
      if (matchMedia('(max-width: 860px)').matches) return stackedWork(b, rs)
      const right = b.left + b.width
      const list = document.querySelector('#work .work__list')?.getBoundingClientRect()
      const textRight = list ? list.right + scrollX : right - b.width * 0.12
      const thumbLeft = rs[0]?.thumb.left ?? b.left + b.width * 0.12
      const leftM = thumbLeft - Math.min(88, (thumbLeft - b.left) * 0.6)
      const rightM = textRight + Math.min(75, (right - textRight) * 0.6)
      // the hero leaves it heading down just under the hills: turn it right at once, and let it run
      // down in one long easy slope to the top of 作
      const from = prev[prev.length - 1] ?? { x: b.left + b.width * 0.45, y: b.top }
      // (never lower than 110px above the first row's line, however far the hills hang down)
      const floor = rs[0] ? rs[0].knot.y - 110 : Infinity
      const points: Pt[] = [{ x: from.x + b.width * 0.045, y: Math.min(from.y + 110, floor - 60), w: 0.85 }]
      // behind 作, then wide down the right side past the seal, under, and back up to the left onto
      // the first row's line, joining it well before the words
      const c = document.querySelector('#work .work__mark .t-calligraphy')?.getBoundingClientRect()
      let rejoin: number | null = null
      if (c && c.width) {
        const cl = c.left + scrollX
        const cr = c.right + scrollX
        const y = (f: number) => c.top + scrollY + c.height * f
        const top = Math.min(y(0.06), floor)
        points.push({ x: from.x + (cl - from.x) * 0.5, y: points[0].y + (top - points[0].y) * 0.6, w: 1.05 })
        points.push({ x: cl - 40, y: top, w: 0.9 })
        // across 作 and round its right, on screen however little margin there is past it
        points.push({ x: Math.min(cr + 55, right - 30), y: y(0.22), w: 0.75 })
        points.push({ x: Math.min(cr + 85, right - 16), y: y(0.75), w: 0.4 })
        if (rs[0]) {
          const k = rs[0].knot
          // under the seal, then up and to the left, above the words
          points.push({ x: cl + c.width * 0.55, y: Math.max(y(1.5), k.y + 160), w: 0.5 })
          points.push({ x: cl - 120, y: k.y + 45, w: 0.95 })
          rejoin = cl - 300
        }
      }
      const hangs: Hang[] = []
      const hang = (k: Row['knot'], w: number) => {
        hangs.push({ el: k.el, at: points.length })
        points.push({ x: k.x, y: k.y, w })
      }
      rs.forEach((r, i) => {
        const { knot: k, thumb: t, info } = r
        const mid = info.left + (info.right - info.left) * 0.55
        const kind = i % 3
        if (kind === 0) {
          // in from the right, along above the row, out over the left margin
          if (i > 0) points.push({ x: rightM, y: k.y - 80, w: 0.8 })
          // (the first row is joined from 作品's dip, further left)
          // (kept well right of the knot, so the line never doubles back at it on narrow screens)
          if (i === 0 && rejoin !== null) points.push({ x: Math.max(Math.min(mid, rejoin), k.x + 80), y: k.y, w: 1.1 })
          else {
            points.push({ x: info.right, y: k.y - 6, w: 0.5 })
            points.push({ x: mid, y: k.y, w: 1.1 })
          }
          hang(k, 0.85)
          points.push({ x: t.left + 70, y: k.y + 12, w: 1 })
          points.push({ x: leftM + 12, y: k.y + 110, w: 0.4 })
        } else if (kind === 1) {
          // down the left margin, in at the corner, and behind the picture
          points.push({ x: leftM, y: k.y - 86, w: 0.9 })
          hang(k, 0.6)
          points.push({ x: t.left + (t.right - t.left) * 0.3, y: t.top + (t.bottom - t.top) * 0.35, w: 1 })
          points.push({ x: t.left + (t.right - t.left) * 0.6, y: t.bottom - 10, w: 0.9 })
        } else {
          // out from behind the last picture, along above this row, and down the right margin
          hang(k, 0.7)
          points.push({ x: mid, y: k.y + 4, w: 1.1 })
          points.push({ x: info.right + 10, y: k.y + 28, w: 0.6 })
          points.push({ x: rightM, y: k.y + 120, w: 0.35 })
        }
      })
      const last = rs[rs.length - 1]
      const kind = (rs.length - 1) % 3
      if (last && kind === 0) points.push({ x: leftM, y: last.bottom - 60, w: 0.9 })
      if (last && kind === 1) points.push({ x: last.thumb.left + (last.thumb.right - last.thumb.left) * 0.7, y: last.bottom + 40, w: 0.8 })
      if (last && kind === 2) points.push({ x: rightM, y: last.bottom, w: 0.9 })
      points.push({ x: b.left + b.width * (kind === 2 ? 0.6 : 0.3), y: b.top + b.height - 40, w: 0.8 })
      return { points, hangs }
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
/** Hung things, and how far along the thread each hangs (arc length). */
let hung: { el: Element; s: number; on?: boolean }[] = []

function layout() {
  const points: Pt[] = []
  const at: Partial<Record<Mark, number>> = {}
  const hangs: Hang[] = []
  for (const sec of SECTIONS) {
    const el = document.getElementById(sec.id)
    if (!el) continue
    const r = el.getBoundingClientRect()
    const { points: p, marks: m, hangs: hs } = sec.build({ left: r.left + scrollX, top: r.top + scrollY, width: r.width, height: r.height }, points)
    for (const [k, i] of Object.entries(m ?? {})) at[k as Mark] = points.length + i
    for (const h of hs ?? []) hangs.push({ el: h.el, at: points.length + h.at })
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
  hung = hangs.map((h) => ({ el: h.el, s: sAt(h.at) }))
  width = 26 * Math.min(1.15, Math.max(0.65, innerWidth / 1440))
  marks = { start: 0, heroFront: sAt(at.heroFront), heroEnd: sAt(at.heroEnd), end: c.length }
  // the hero's layer must reach past the hero's bottom edge (the next layer draws only below
  // it), wherever the traced line stops: carry heroEnd on to there
  const hero = document.getElementById('home')?.getBoundingClientRect()
  if (hero) {
    const edge = hero.bottom + scrollY + width
    let i = indexAt(c, marks.heroEnd)
    while (i < c.y.length - 1 && c.y[i] < edge) i++
    marks.heroEnd = c.s[i]
  }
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
  // hang each thing once the thread's head is past it; take it down if the thread draws back
  for (const h of hung) {
    const on = drawn >= h.s
    if (on !== h.on) h.el.toggleAttribute('data-hung', (h.on = on))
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
  for (const h of hung) h.el.removeAttribute('data-hung')
  hung = []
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

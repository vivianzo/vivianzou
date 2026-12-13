import { arriveBundle, leaveBundle, measureBundle } from './bundle'
import { MOUNTAIN_ART, HERO, SKY_DROP } from './heroTrace'
import type { Pt } from './ribbon'

/**
 * Where the red thread goes, section by section: each builds its stretch of the centerline in
 * page coordinates, from the section's box and the elements in it (thread.ts draws it).
 */

type Rect = { left: number; top: number; width: number; height: number }

/** Named points along the thread, for layers to start or stop at. */
export type Mark = 'start' | 'heroFront' | 'heroEnd' | 'aboutIn' | 'aboutOut' | 'end'

type Section = {
  id: string
  /** Control points in page coordinates, given the section's box and the thread so far. */
  build: (box: Rect, prev: Pt[]) => { points: Pt[]; marks?: Partial<Record<Mark, number>>; hangs?: Hang[]; spans?: Span[] }
}

/** Something hung on the thread at one of its points: marked data-hung once the thread is drawn past it. */
export type Hang = { el: Element; at: number }

/** A stretch between two of the points, and something told how far along it the thread is drawn (0 to 1). */
export type Span = { from: number; to: number; set: (p: number) => void }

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

export const SECTIONS: Section[] = [
  {
    id: 'home',
    build: () => {
      const m = document.querySelector('.mountains')?.getBoundingClientRect()
      if (!m) return { points: [] }
      const k = Math.max(m.width / MOUNTAIN_ART.w, m.height / MOUNTAIN_ART.h)
      const ox = m.left + scrollX + (m.width - MOUNTAIN_ART.w * k) / 2
      const oy = m.bottom + scrollY - MOUNTAIN_ART.h * k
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
      // and back left, partway: About takes it from there, sweeping down into the margin
      points.push({ x: leftM + Math.min(300, (b.left + b.width - leftM) * 0.22), y: b.top + b.height - 40, w: 0.8 })
      return { points, hangs }
    },
  },
  {
    id: 'about',
    // About draws its own stretch of the thread, on its stage (bundle.ts). Here, the page's thread
    // goes to the stage's top edge, then on unseen (between the aboutIn and aboutOut marks, which
    // the page's layers skip) down to the bundle and on to the stage's bottom edge. Its head's way
    // down that unseen stretch says how far the thread has come in to the bundle, and on past it,
    // so those ease, go back if you scroll up, and are done at once under reduced motion, like
    // the rest of the thread
    build: (b, prev) => {
      const from = prev[prev.length - 1]
      const stage = measureBundle(from ? { x: from.x - b.left, y: from.y - b.top } : { x: b.width * 0.3, y: 0 })
      if (!stage) return { points: [] }
      const x0 = b.left + stage.inX
      const x1 = b.left + stage.outX
      // (bent as About's own stretch bends, so the two meet without a kink)
      const bend = { x: b.left + stage.bend.x, y: b.top + stage.bend.y, w: 0.8 }
      const bottom = b.top + b.height
      const bundle = Math.min(bottom - 2, Math.max(bend.y + 1, b.top + stage.bundleY))
      return {
        points: [
          { x: x0, y: b.top, w: 0.8 },
          bend,
          { x: bend.x, y: bundle, w: 0.8 },
          { x: x1, y: bottom, w: 0.8 },
          { x: x1, y: bottom + 70, w: 0.8 },
        ],
        marks: { aboutIn: 0, aboutOut: 3 },
        spans: [
          { from: 0, to: 2, set: arriveBundle },
          { from: 2, to: 3, set: leaveBundle },
        ],
      }
    },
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

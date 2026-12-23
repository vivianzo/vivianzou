import { relayoutThread } from './thread'
import { indexAt, polyline, ribbonPath, ribbonWidth, sampleCurve, type Pt, type Samples } from './ribbon'

/**
 * About's stretch of the red thread: the photos tied in a bundle, which comes undone when clicked;
 * the thread becomes a line, and brings the photos out along it to hang (Figma ideation,
 * Iteration 7, which works backwards from the line).
 *
 * It is one stretch of thread in two shapes. Tied: it comes down to the bundle, crosses in front,
 * winds round behind, crosses back in front, and both ends meet in a bow. Hanging: it runs along
 * each row of photos in turn, like a clothesline. Each shape is one smooth curve, cut into the
 * same five pieces, and each piece of the one is resampled to as many points as its match in the
 * other: unwinding is each point sliding from where it was tied to where it hangs. As it does,
 * the photos ride the line out from the bundle, the furthest first, and each is clipped on where
 * it stops.
 *
 * The page's thread (thread.ts) stops at the stage's top edge and picks up again from its bottom
 * edge; this draws the part between, in the stage's own coordinates. The page's thread, passing
 * unseen down the stage, says how far it has come in to the bundle and on down past it, so those
 * draw on as you scroll; the untie itself plays when the bundle is clicked. Each piece is its own
 * path, multiplied over the ones under it, so where the thread crosses itself it shows darker.
 */

type Line = { x: Float32Array; y: Float32Array; w: Float32Array }
type Rider = {
  el: HTMLElement
  pin: HTMLElement | null
  /** Its peg (where its top centre hangs), and how far along the line that is. */
  px: number
  py: number
  s: number
  /** From its peg to its place in the stack. */
  dx: number
  dy: number
  /** Its height: tied it's drawn bigger, from its top, so it moves up by part of that to stay centred. */
  h: number
  /** Its tilt in the stack, and hanging. */
  r0: number
  r1: number
  /** When (in the untie's progress) it sets off along the line. */
  go: number
}

/** The pieces, in order along the thread. */
const PIECES = ['approach', 'first', 'round', 'second', 'tail'] as const
/** The passes over the bundle: in front of the photos while tied, behind them once it's a line. */
const PASSES = [['first', 1], ['second', 3], ['tail', 4]] as const

/** Tied, the photos are drawn up a little bigger, so the bundle holds its own beside the words. */
const STACK = 1.25
/** The bow's size, against the one in the storyboard (which was tied round bigger photos). */
const BOW_SIZE = 0.72

/**
 * The bow, drawn for a ribbon 16px wide with its knot at (0, 0): two loops and a loose end (the
 * other end runs on as the thread). From the storyboard's first frame.
 */
const BOW = [
  { name: 'loop-left', pts: [[0, 0], [-30, -42], [-78, -50], [-92, -16], [-58, 8], [0, 0]], w: 1 },
  { name: 'loop-right', pts: [[0, 0], [34, -46], [82, -46], [94, -10], [56, 10], [0, 0]], w: 1 },
  { name: 'end', pts: [[0, 0], [-20, 50], [-48, 108], [-36, 150]], w: 1 },
  { name: 'knot', pts: [[-9, -13], [9, 13]], w: 1.35 },
] as const satisfies readonly { name: string; pts: readonly (readonly [number, number])[]; w: number }[]

/** The paths About draws the thread into (a <path data-piece="…"> each): behind the photos, and in front. */
export const BEHIND = ['approach', 'round', ...PASSES.map(([n]) => `${n}-behind`)]
export const IN_FRONT = [...PASSES.map(([n]) => n), ...BOW.map((b) => `bow-${b.name}`)]

/**
 * The pace, all in the untie's progress (0 to 1): the bow is pulled, then the thread unravels
 * into the line while the photos ride out on it, the two together. It unravels from the bow: the
 * thread lets go there first, and that runs out along it both ways, each point taking UNRAVEL to
 * get from where it was tied to where it hangs.
 */
/** By when the bow is pulled out. */
const BOW_PULLED = 0.12
/** When the thread first lets go (at the bow; the furthest of it lets go last, to be done at 1). */
const UNWIND_FROM = 0.06
/** How long each point of it takes to get from tied to hanging. */
const UNRAVEL = 0.2
/** When the first photo sets off, and how long each takes to ride out to its peg. */
const RIDE_FROM = 0.1
const RIDE_FOR = 0.4
/** How long the untie takes, start to end. */
const UNTIE_MS = 3000
/**
 * The thread's end, on from the bow (tied) or the last row (hanging) down to where Contact takes
 * it: only a loose end of it shows until you scroll on past the bundle, then it draws on down.
 */
const LOOSE_END = 70
/**
 * Where and how it leaves the stage for Contact: near the left, heading down and to the left,
 * so it runs on at a slant into the left side of Contact's first loop (and left of where the
 * hanging photos' line ends, so that comes round to it bending one way, not in an S); or, on
 * narrower screens (where Contact's words sit at the top left), over on the right, heading down
 * and a little right. `dx`, `dy` is the run before its last point; it carries on that way past the
 * stage's bottom edge, where it's cut off (see About.css).
 */
export function leaving(width: number) {
  const c = document.querySelector('#contact')?.getBoundingClientRect()
  // (`next` is Contact's first point, from its top left, as routes.ts places it: About's line runs
  // on to it too, unseen, so the two lines curve alike across the edge)
  if (matchMedia('(max-width: 860px)').matches) return { x: width * 0.84, dx: -12, dy: 50, next: { x: (c?.width ?? width) * 0.88, y: 110 } }
  const x = exitAt ?? width * 0.09
  // (left of where Contact's first loop comes down, 119px across its board, scaled as routes.ts
  // scales it, it heads straight down, so it bends only one way on into it, tied or hanging)
  const s = c ? Math.min(c.width / 1440, c.height / 900) : Math.min(1, width / 1440)
  return { x, dx: x < 119 * s - 10 ? 0 : 18, dy: 50, next: { x: 119 * s, y: 216 * s } }
}
/** Where it leaves on wide screens when the last row ends on the left (see measureBundle()). */
let exitAt: number | null = null
/**
 * From `a` round to `b` in one arc: setting off straight down from `a` and arriving heading as
 * `out` says (see leaving()). Points along a cubic curve, its first control point below `a`, its
 * second back along that heading from `b`.
 */
function sweepTo(a: { x: number; y: number }, b: { x: number; y: number }, out: { dx: number; dy: number }): Pt[] {
  const reach = Math.hypot(b.x - a.x, b.y - a.y) * 0.4
  const n = Math.hypot(out.dx, out.dy)
  const c1 = { x: a.x, y: a.y + Math.min(reach, (b.y - a.y) * 0.6) }
  // (coming in from the far side of `b`, it overshoots only a little, so it doesn't bulge)
  const ux = out.dx / n
  const back = (a.x - b.x) * ux < 0 ? Math.min(reach, 12 / Math.max(Math.abs(ux), 0.01)) : reach
  const c2 = { x: b.x + ux * back, y: b.y - (out.dy / n) * back }
  return [0.2, 0.4, 0.6, 0.8, 0.92, 1].map((t) => {
    const u = 1 - t
    return {
      x: u ** 3 * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * b.x,
      y: u ** 3 * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * b.y,
      w: t < 1 ? 0.75 - t * 0.05 : 0.65,
    }
  })
}

/** Its <svg>s reach this far up over the stage's top edge, so where it comes in isn't cut off. */
const OVERHANG = 80

type Geometry = {
  h: number
  tied: Line
  hang: Line
  /** Where each piece starts and ends (indices into the lines). */
  cuts: number[]
  /** When each point lets go, in the untie's progress: those nearest the bow first. */
  lets: Float32Array
  /** The line, hanging, for the photos to ride along. */
  rail: Samples
  knot: { x: number; y: number }
  photos: Rider[]
  paths: Map<string, SVGPathElement>
  /** The length of its last step, on past the stage's bottom edge. */
  lastStep: number
  /** Its last points, from just above the bottom edge on into Contact: the page's thread runs through these. */
  exit: Pt[]
}

let g: Geometry | null = null
/**
 * How far the thread has come down into the stage to the bundle (0 to 1), how far on down past it
 * (and through its step past the stage's bottom edge),
 * and how far the bundle has come undone.
 */
let arrived = 1
let left = 1
let past = 1
let undone = 0
let untying = 0
/** Where along the line the photos are picked up from the stack. */
let pickAt = 0
/** What the thread and the photos were last drawn for, so they're only drawn again if moved. */
let drawnFor = ''
let placedFor = -1
/** The thread, part way unwound, for the untie's progress it was worked out for. */
let line: { p: number; c: Samples } | null = null

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** A point on a sampled line, `s` along it. */
function pointAt(c: Samples, s: number) {
  const i = Math.max(1, indexAt(c, s))
  const f = c.s[i] > c.s[i - 1] ? clamp01((s - c.s[i - 1]) / (c.s[i] - c.s[i - 1])) : 1
  return { x: c.x[i - 1] + (c.x[i] - c.x[i - 1]) * f, y: c.y[i - 1] + (c.y[i] - c.y[i - 1]) * f, w: c.w[i - 1] + (c.w[i] - c.w[i - 1]) * f }
}

/**
 * One smooth curve through the points, cut at the given control points into pieces, each piece
 * resampled evenly to the given number of points (the pieces share their end points).
 */
function resample(points: Pt[], cuts: number[], counts: number[]): Line {
  const c = sampleCurve(points)
  const total = counts.reduce((a, n) => a + n - 1, 1)
  const out: Line = { x: new Float32Array(total), y: new Float32Array(total), w: new Float32Array(total) }
  let o = 0
  counts.forEach((n, k) => {
    const a = c.s[c.at[cuts[k]]]
    const b = c.s[c.at[cuts[k + 1]]]
    for (let j = k ? 1 : 0; j < n; j++) {
      const p = pointAt(c, a + ((b - a) * j) / (n - 1))
      out.x[o] = p.x
      out.y[o] = p.y
      out.w[o++] = p.w
    }
  })
  return out
}

/** The arc length of each piece of a curve through the points, cut at the given control points. */
function pieceLengths(points: Pt[], cuts: number[]) {
  const c = sampleCurve(points)
  return cuts.slice(1).map((e, k) => c.s[c.at[e]] - c.s[c.at[cuts[k]]])
}

/**
 * Measure the stage and work out both shapes. `enter` is the page thread's last point before the
 * stage (stage coordinates: just above its top edge). Returns where the thread enters the stage
 * and its first bend, where it leaves, and the top of the bundle; or null if About isn't on the
 * page (or has nothing to thread).
 */
export function measureBundle(enter: { x: number; y: number }): { inX: number; bend: Pt; bundleY: number; exit: Pt[] } | null {
  const stage = document.querySelector<HTMLElement>('#about .about__stage')
  const pegs = [...document.querySelectorAll<HTMLElement>('#about .about__peg')]
  const paths = new Map([...document.querySelectorAll<SVGPathElement>('#about [data-piece]')].map((p) => [p.dataset.piece!, p]))
  if (!stage || !pegs.length) return drop()
  const sr = stage.getBoundingClientRect()
  const W = stage.clientWidth
  const boxes = pegs.map((el) => {
    const r = el.getBoundingClientRect()
    return { el, x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height }
  })
  const area = boxes.reduce((a, b) => ({ l: Math.min(a.l, b.x), t: Math.min(a.t, b.y), r: Math.max(a.r, b.x + b.w), b: Math.max(a.b, b.y + b.h) }), { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity })

  // ---- hanging: along each row in turn, left to right, then back right to left, and so on
  const rows: (typeof boxes)[] = []
  for (const b of boxes) {
    const row = rows[rows.length - 1]
    if (row && Math.abs(row[0].y - b.y) < 12) row.push(b)
    else rows.push([b])
  }
  // (one row has nothing to wind back along: then there's nothing to tie or untie, and the
  // photos just hang there, unthreaded)
  if (rows.length < 2) {
    for (const b of boxes) {
      b.el.querySelector<HTMLElement>('.about__photo')?.style.removeProperty('transform')
      b.el.querySelector<HTMLElement>('.about__pin')?.style.removeProperty('opacity')
    }
    stage.style.removeProperty('--tied-h')
    stage.classList.add('is-untied')
    return drop(paths)
  }
  // ---- tied: the photos stacked in the middle of where they hang, the thread round them (on
  // narrow screens, where they hang in many rows, near the top instead, just under the words,
  // rather than out in the middle of all that room)
  const hw = (Math.max(...boxes.map((b) => b.w)) / 2) * STACK + 12
  const hh = (Math.max(...boxes.map((b) => b.h)) / 2) * STACK + 10
  const cx = (area.l + area.r) / 2
  const narrow = matchMedia('(max-width: 860px)').matches
  const cy = narrow ? Math.min((area.t + area.b) / 2, area.t + hh + 40) : (area.t + area.b) / 2
  // (there, while tied, the stage ends just under the bundle: see About.css)
  const lineEl = document.querySelector<HTMLElement>('#about .about__line')
  const tiedH = narrow && lineEl ? `${Math.ceil(cy + hh + 40 - (lineEl.getBoundingClientRect().top - sr.top))}px` : ''
  if (stage.style.getPropertyValue('--tied-h') !== tiedH) stage.style.setProperty('--tied-h', tiedH)
  stage.classList.toggle('is-untied', undone > 0 || untying > 0)
  // (not rounded, so its bottom edge is exactly where Contact's top is)
  const H = stage.getBoundingClientRect().height
  const button = document.querySelector<HTMLElement>('#about .about__untie')
  // it leaves under the photos, for Contact (on wide screens, under the last row's end if that's
  // further left)
  const last = rows[rows.length - 1]
  // (it comes down DROP past the row's end, on screen)
  const DROP = 30
  const dropAt = (endX: number, away: number) => (away < 0 ? Math.max(16, endX - DROP) : Math.min(W - 16, endX + DROP))
  exitAt = !narrow && rows.length % 2 === 0 ? Math.max(W * 0.06, Math.min(W * 0.09, dropAt(Math.min(...last.map((b) => b.x)) - 50, -1) - 16)) : null
  const out = leaving(W)
  const outX = out.x
  // (tied or hanging, it ends the same way: in to `pre`, a step above the bottom edge, then on
  // straight through the edge and a step past it, toward Contact's first point. Those four points
  // alone shape the curve across the edge, so it's the same curve, whichever way it hangs and
  // part way through untying, and the page's thread, which runs through them too)
  const pre = { x: outX + out.dx, y: H - out.dy, w: 0.65 }
  const edge = { x: outX, y: H, w: 0.65 }
  // it comes in partway across and sweeps down and left into the margin, clear of the heading
  // (the margin as Work's: a little left of the container). It crosses the top edge on the line
  // from where Work left it to its first bend, so the page's thread and this meet without a kink
  const head = document.querySelector('#about .about__head')?.getBoundingClientRect()
  const headL = head ? head.left - sr.left : 24
  const fx = Math.min(W - 40, Math.max(24, enter.x))
  // (and clear of the heading's first letter where the margin's narrow: a little off the screen's
  // edge, if need be, as the stage clips at the sides)
  const margin = Math.max(-4, Math.min(fx, headL - Math.min(88, Math.max(headL * 0.6, 22))))
  // (the first bend is BEND of the sweep left, 40px down: the line to it from `enter` crosses
  // the top edge at inX)
  const BEND = 0.45
  const sweep = (fx - margin) / (1 + (BEND * Math.max(0, -enter.y)) / 40)
  const inX = margin + sweep
  const entry: Pt[] = [
    { x: inX, y: 0, w: 0.8 },
    { x: inX - sweep * BEND, y: 40, w: 0.85 },
    { x: margin + sweep * 0.1, y: 130, w: 0.85 },
    { x: margin, y: 220, w: 0.8 },
  ]
  const hang: Pt[] = entry.map((q) => ({ ...q }))
  const hangCuts = [0]
  const pegAt = new Map<Element, number>()
  rows.forEach((row, r) => {
    const ltr = r % 2 === 0
    const inOrder = ltr ? row : [...row].reverse()
    const dir = ltr ? 1 : -1
    const y = row[0].y + 6
    const firstPeg = inOrder[0]
    const start = { x: firstPeg.x + (ltr ? 0 : firstPeg.w) - dir * 50, y, w: 0.7 }
    if (r === 0) {
      // down the margin, easing into the first row
      hang.push({ x: margin + (start.x - margin) * 0.15, y: Math.min(y - 20, Math.max(y - 70, 260)), w: 0.75 })
      hangCuts.push(hang.length)
    } else {
      // round the end, in a loose curve, to the next row (the last row is the fourth piece)
      const prev = hang[hang.length - 1]
      const side = (dir < 0 ? Math.max(prev.x, start.x) : Math.min(prev.x, start.x)) - dir * 40
      const gap = y - prev.y
      hang.push({ x: side, y: prev.y + gap * 0.3, w: 0.45 })
      hang.push({ x: side, y: prev.y + gap * 0.7, w: 0.45 })
      if (r === rows.length - 1) hangCuts.push(hang.length)
    }
    hang.push(start)
    inOrder.forEach((b, i) => {
      if (i > 0) {
        // the line sags a little between pegs
        const a = inOrder[i - 1]
        hang.push({ x: (a.x + a.w / 2 + b.x + b.w / 2) / 2, y: y + 12, w: 0.75 })
      }
      pegAt.set(b.el, hang.length)
      hang.push({ x: b.x + b.w / 2, y, w: 0.7 })
    })
    const last = inOrder[inOrder.length - 1]
    hang.push({ x: last.x + (ltr ? last.w : 0) + dir * 50, y, w: 0.65 })
    if (r === 0) hangCuts.push(hang.length - 1)
  })
  hangCuts.push(hang.length - 1)
  // then on round the end of the last row and down under the photos
  const end = hang[hang.length - 1]
  const away = (rows.length - 1) % 2 === 0 ? 1 : -1
  const dropX = dropAt(end.x, away)
  hang.push({ x: dropX, y: end.y + 40, w: 0.6 })
  hang.push({ x: dropX, y: area.b - 10, w: 0.6 })
  // and round to where it leaves in one arc (narrowing to Contact's width where they meet)
  hang.push(...sweepTo(hang[hang.length - 1], pre, out), { ...edge }, { x: outX - out.dx, y: H + out.dy, w: 0.65 })
  // the cuts: approach | first row | the turns (and any rows between) | last row | tail
  hangCuts.push(hang.length - 1)
  // (and on, unseen, to Contact's first point: see leaving())
  const next = { x: out.next.x, y: H + out.next.y, w: 0.65 }
  hang.push({ ...next })
  // and it keeps clear of 关于 and its seal, where they come down beside the photos
  const mark = document.querySelector('#about .about__mark')?.getBoundingClientRect()
  if (mark && mark.width) {
    const l = mark.left - sr.left - 20
    const [t, b] = [mark.top - sr.top - 30, mark.bottom - sr.top + 30]
    const onPeg = new Set(pegAt.values())
    hang.forEach((q, i) => {
      if (!onPeg.has(i) && q.y > t && q.y < b && q.x > l) q.x = l
    })
  }

  const words = document.querySelector('#about .about__intro')?.getBoundingClientRect()
  // ---- tied: the thread round the stack
  const k = { x: cx + hw * 0.2, y: cy - hh * 0.14 }
  // the bow is drawn for a 16px ribbon: scale it to this one
  const s = ((ribbonWidth() * 0.7) / 16) * BOW_SIZE
  const tied: Pt[] = [
    // in, down the margin, and over to the bundle's left side (this stretch is drawn behind the
    // photos)
    ...entry.map((q) => ({ ...q })),
    // (under the words, not across them)
    ...(words ? [{ x: margin + 6, y: Math.max(words.bottom - sr.top + 30, 240), w: 0.8 }] : []),
    { x: margin + (cx - hw - margin) * 0.45, y: cy - hh - 30, w: 0.75 },
    { x: cx - hw - 8, y: cy - hh * 0.42, w: 0.6 },
    // out over the front, a little downhill
    { x: cx, y: cy - hh * 0.22, w: 0.75 },
    { x: cx + hw + 8, y: cy - hh * 0.02, w: 0.6 },
    // round the right side and back behind, round the left side
    { x: cx + hw + 24, y: cy + hh * 0.16, w: 0.35 },
    { x: cx + hw * 0.3, y: cy + hh * 0.36, w: 0.7 },
    { x: cx - hw - 22, y: cy + hh * 0.44, w: 0.35 },
    { x: cx - hw - 8, y: cy + hh * 0.6, w: 0.6 },
    // back over the front, crossing the first pass, up to the bow
    { x: cx - hw * 0.35, y: cy + hh * 0.24, w: 0.75 },
    { x: k.x, y: k.y, w: 0.7 },
    // and from the bow, its other end runs on down to where the thread leaves
    { x: k.x + 26 * s, y: k.y + 56 * s, w: 0.7 },
    { x: k.x + 16 * s, y: k.y + 118 * s, w: 0.7 },
    { x: k.x + 40 * s, y: k.y + 176 * s, w: 0.75 },
    // then over to where it leaves in one wide sweep, not a corner, arriving as it leaves
    ...sweepTo({ x: k.x + 40 * s, y: k.y + 176 * s }, pre, out),
    { ...edge },
    { x: outX - out.dx, y: H + out.dy, w: 0.65 },
    { ...next },
  ]
  const o = words ? 1 : 0
  const e = entry.length - 2
  // (it goes behind and comes back out at the far points of the turns, clear of the photos, so
  // where it changes over doesn't show)
  const tiedCuts = [0, 3 + e + o, 6 + e + o, 8 + e + o, 11 + e + o, tied.length - 2]

  // as many points in each piece of the one as in its match in the other
  const lt = pieceLengths(tied, tiedCuts)
  const lh = pieceLengths(hang, hangCuts)
  const counts = PIECES.map((_, i) => Math.max(8, Math.min(600, Math.round(Math.max(lt[i], lh[i]) / 5))))
  const cuts = counts.reduce((a, n) => [...a, a[a.length - 1] + n - 1], [0])
  const rail = sampleCurve(hang)

  // each photo's place in the stack (a slightly different offset and tilt for each, so it looks
  // gathered by hand)
  const JX = [-14, 10, -6, 16, -18, 8, 4, -10, 12, -2]
  const JY = [6, -8, 10, -4, 2, -10, 8, -2, -6, 4]
  const R0 = [-8, 5, -3, 7, -6, 3, -2, 6, -4, 2]
  // it's picked up where the line passes nearest the top of the stack
  let pick = 0
  let best = Infinity
  for (let i = 0; i < rail.x.length; i++) {
    const d = Math.hypot(rail.x[i] - cx, rail.y[i] - (cy - hh * 0.6))
    if (d < best) [best, pick] = [d, rail.s[i]]
  }
  const photos: Rider[] = boxes.map((b, i) => {
    const at = rail.s[rail.at[pegAt.get(b.el)!]]
    return {
      el: b.el.querySelector<HTMLElement>('.about__photo') ?? b.el,
      pin: b.el.querySelector<HTMLElement>('.about__pin'),
      px: b.x + b.w / 2,
      py: b.y + 6,
      s: at,
      h: b.h,
      dx: cx + JX[i % JX.length] - (b.x + b.w / 2),
      dy: cy + JY[i % JY.length] - (b.y + b.h / 2),
      r0: R0[i % R0.length],
      r1: i % 2 ? 1.5 : -1.5,
      go: RIDE_FROM,
    }
  })
  // and when it rides out: the furthest along the line first, so none passes another, one after
  // another, so the last is clipped on just as the untie ends
  const gap = (1 - RIDE_FOR - RIDE_FROM) / Math.max(1, photos.length - 1)
  ;[...photos].sort((a, b) => Math.abs(b.s - pick) - Math.abs(a.s - pick)).forEach((ph, i) => (ph.go = RIDE_FROM + i * gap))

  // the thread lets go at the bow first, and that runs out along it both ways
  const hung = resample(hang, hangCuts, counts)
  const n = hung.x.length
  const bowAt = cuts[4]
  const far = Math.max(bowAt, n - 1 - bowAt)
  const lets = Float32Array.from({ length: n }, (_, j) => UNWIND_FROM + (1 - UNWIND_FROM - UNRAVEL) * (Math.abs(j - bowAt) / far) ** 0.8)
  // its end as it is now, tied or hanging (relayoutThread() lays the page out again once it's untied)
  const now = undone > 0 || untying > 0 ? hang : tied
  const exit = now.slice(-5)
  const tail = sampleCurve(exit)
  const lastStep = tail.s[tail.at[3]] - tail.s[tail.at[2]]
  g = { h: H, tied: resample(tied, tiedCuts, counts), hang: hung, cuts, lets, rail, knot: k, photos, paths, lastStep, exit }
  pickAt = pick
  drawnFor = ''
  placedFor = -1
  line = null
  // its <svg>s: up over the stage's top edge, and their dye lined up with the page thread's
  for (const svg of stage.querySelectorAll<SVGSVGElement>('.about__thread')) {
    Object.assign(svg.style, { top: `${-OVERHANG}px`, height: `calc(100% + ${OVERHANG}px)` })
    svg.style.setProperty('--ox', `${sr.left + scrollX}px`)
    svg.style.setProperty('--oy', `${sr.top + scrollY - OVERHANG}px`)
  }
  // the bundle can be clicked to untie it: over the stack
  if (button) {
    Object.assign(button.style, { left: `${cx - hw}px`, top: `${cy - hh}px`, width: `${hw * 2}px`, height: `${hh * 2}px` })
    button.hidden = undone > 0
  }
  render()
  return { inX, bend: entry[1], bundleY: cy - hh, exit }
}

/** The thread has come this far (0 to 1) down from the stage's top edge to the bundle. */
export function arriveBundle(p: number) {
  arrived = p
  render()
}

/** The thread has come this far (0 to 1) on down from the bundle to the stage's bottom edge. */
export function leaveBundle(p: number) {
  left = p
  render()
}

/** And this far (0 to 1) through the one step on past that edge, where its tip crosses into Contact. */
export function passBundle(p: number) {
  past = p
  render()
}

/** Untie the bundle: the bow is pulled, the thread unravels into the line, and the photos ride out. */
export function untieBundle() {
  if (undone > 0 || untying) return
  document.querySelector<HTMLElement>('#about .about__untie')?.setAttribute('hidden', '')
  // (the stage makes room for the rows)
  document.querySelector('#about .about__stage')?.classList.add('is-untied')
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // (drawn once it's laid out for the stage's new height)
    undone = 1
    relayoutThread()
    return
  }
  const t0 = performance.now()
  const step = (now: number) => {
    // (reduced motion switched on partway: finish at once)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    undone = still ? 1 : Math.min(1, (now - t0) / UNTIE_MS)
    render()
    untying = undone < 1 ? requestAnimationFrame(step) : 0
    // (and the page's thread takes its end from the line hanging now: see measureBundle())
    if (!untying) relayoutThread()
  }
  untying = requestAnimationFrame(step)
}

function render() {
  if (!g) return
  // (the thread is drawn again only if it has moved)
  const key = `${undone.toFixed(4)} ${arrived.toFixed(4)} ${left.toFixed(4)} ${past.toFixed(4)}`
  if (key !== drawnFor) {
    drawnFor = key
    drawThread(undone)
  }
  if (placedFor !== undone) {
    placedFor = undone
    placePhotos(undone)
  }
}

function drawThread(p: number) {
  if (!g) return
  const W = ribbonWidth()
  const bow = smooth(0, BOW_PULLED, p)
  const m = smooth(UNWIND_FROM, 1, p)
  const lets = g.lets
  const set = (name: string, d: string, opacity = 1) => {
    const el = g!.paths.get(name)
    if (!el) return
    const v = opacity > 0.001 ? d : ''
    if (el.getAttribute('d') !== v) el.setAttribute('d', v)
    el.style.opacity = opacity < 0.999 ? String(opacity) : ''
  }
  // the thread now: every point part way from tied to hanging, as one line, so the pieces meet
  // edge to edge with no notch (worked out again only when the untie has moved on)
  if (line?.p !== p) {
    const { tied: a, hang: b } = g
    const n = a.x.length
    const x = new Float32Array(n)
    const y = new Float32Array(n)
    const w = new Float32Array(n)
    for (let j = 0; j < n; j++) {
      const f = smooth(lets[j], lets[j] + UNRAVEL, p)
      x[j] = a.x[j] + (b.x[j] - a.x[j]) * f
      y[j] = a.y[j] + (b.y[j] - a.y[j]) * f
      w[j] = a.w[j] + (b.w[j] - a.w[j]) * f
    }
    line = { p, c: polyline(x, y, w) }
  }
  const c = line.c
  const s = (i: number) => c.s[g!.cuts[i]]
  const piece = (i: number, head = c.length + 1000) => ribbonPath(c, s(i), Math.min(head, s(i + 1)), head, W, 0, -OVERHANG, g!.h + OVERHANG)
  // the approach draws itself in as you scroll down to the bundle
  set('approach', piece(0, arrived >= 1 ? undefined : s(1) * arrived))
  set('round', piece(2))
  // tied, the passes over the bundle are in front of the photos; as it unwinds they go behind,
  // and the photos hang in front of the line, clipped to it
  const behind = smooth(0.35, 0.65, m)
  for (const [name, i] of PASSES) {
    // (its end draws on down to Contact as you scroll on past the bundle)
    // (and once it's all drawn, it runs on at full width into the page's thread)
    // (its tip reaches the bottom edge as the page's thread does, then crosses it with that
    // thread's, the step past the edge, so the two tips draw as one across the edge)
    const edge = s(5) - g!.lastStep
    const d =
      name === 'tail' && (left < 1 || past < 1)
        ? piece(i, left < 1 ? s(4) + LOOSE_END + Math.max(0, edge - s(4) - LOOSE_END) * left : edge + (s(5) - edge) * past)
        : piece(i)
    set(name, d, 1 - behind)
    set(name + '-behind', d, behind)
  }
  const k = ((W * 0.7) / 16) * BOW_SIZE * (1 - 0.85 * bow)
  for (const part of BOW) {
    const pts = part.pts.map(([px, py]) => ({ x: g!.knot.x + px * k, y: g!.knot.y + py * k, w: 0.7 * part.w }))
    set('bow-' + part.name, bow < 1 ? ribbonPath(sampleCurve(pts), 0, Infinity, Infinity, W, 0, -OVERHANG, g!.h + OVERHANG) : '', 1 - bow)
  }
}

/** The photos: in the stack, then picked up onto the line, carried along it, and clipped on. */
function placePhotos(p: number) {
  if (!g) return
  for (const ph of g.photos) {
    const t = clamp01((p - ph.go) / RIDE_FOR)
    let tx: number
    let ty: number
    let r: number
    let scale = 1
    if (t <= 0) {
      tx = ph.dx
      ty = ph.dy
      r = ph.r0
      scale = STACK
    } else {
      // picked up (the first fifth), then along the line, slowing as it comes to its peg
      const up = smooth(0, 0.2, t)
      const along = smooth(0.12, 1, t)
      const on = pointAt(g.rail, pickAt + (ph.s - pickAt) * along)
      const ride = { x: on.x - ph.px, y: on.y - ph.py }
      tx = ph.dx + (ride.x - ph.dx) * up
      ty = ph.dy + (ride.y - ph.dy) * up
      scale = STACK + (1 - STACK) * up
      // it swings back a little as it's carried, and settles as it stops
      const swing = Math.sin(Math.PI * along) * 7 * Math.sign(pickAt - ph.s)
      r = ph.r0 + (ph.r1 - ph.r0) * up + swing
    }
    ty -= ((scale - 1) * ph.h) / 2
    ph.el.toggleAttribute('data-hung', t >= 1)
    ph.el.style.transform = t < 1 ? `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${scale.toFixed(3)})` : `rotate(${ph.r1}deg)`
    if (ph.pin) ph.pin.style.opacity = String(smooth(0.85, 1, t))
  }
}

/** Forget the stage, and clear what was drawn on it (and the button: there's nothing to untie). */
function drop(paths = g?.paths) {
  for (const el of paths?.values() ?? []) el.removeAttribute('d')
  document.querySelector<HTMLElement>('#about .about__untie')?.setAttribute('hidden', '')
  g = null
  exitAt = null
  drawnFor = ''
  line = null
  return null
}

/** Forget the stage, and start over tied (About went away). */
export function dropBundle() {
  cancelAnimationFrame(untying)
  untying = 0
  arrived = left = past = 1
  undone = 0
  drop()
}

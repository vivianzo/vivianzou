import { ribbonPath, ribbonWidth, sampleCurve, indexAt, type Pt, type Samples } from './ribbon'
import { SECTIONS, type Hang, type Mark, type Span } from './routes'

/**
 * The red thread: one ribbon through the whole page.
 *
 * Each section adds control points to one centerline in page coordinates (see routes.ts).
 * The ribbon is drawn from its start up to where the centerline first dips below a line
 * 75% down the viewport, so it unfurls as you scroll; the hero's part is always drawn, and
 * draws itself in on load. Several <svg> layers can show different stretches of it, so it can
 * pass behind one thing and in front of another (the hero's hills).
 */

// ---- state

/** (`key`: what its path was last built for, so a stretch that hasn't changed isn't built again) */
type Layer = { el: SVGSVGElement; from: Mark; to: Mark; ox: number; oy: number; h: number; path: SVGPathElement; key?: string }

/** px of scroll before the page's bottom over which the line it's drawn to moves on down (see aim()). */
const LAST_STRETCH = 300
const layers = new Set<Layer>()
let curve: Samples | null = null
let marks: Record<Mark, number> = { start: 0, heroFront: 0, heroEnd: 0, aboutIn: 0, aboutOut: 0, end: 0 }
let drawn = 0
let target = 0
let raf = 0
let last = 0
let reduced = false
let width = 24
/** Hung things, and how far along the thread each hangs (arc length). */
let hung: { el: Element; s: number; on?: boolean }[] = []
/** Stretches whose progress something follows (arc lengths), and the progress it was last told. */
let spans: { s0: number; s1: number; set: (p: number) => void; p?: number }[] = []

function layout() {
  const points: Pt[] = []
  const at: Partial<Record<Mark, number>> = {}
  const hangs: Hang[] = []
  const follow: Span[] = []
  for (const sec of SECTIONS) {
    const el = document.getElementById(sec.id)
    if (!el) continue
    const r = el.getBoundingClientRect()
    const { points: p, marks: m, hangs: hs, spans: ss } = sec.build({ left: r.left + scrollX, top: r.top + scrollY, width: r.width, height: r.height }, points)
    for (const [k, i] of Object.entries(m ?? {})) at[k as Mark] = points.length + i
    for (const h of hs ?? []) hangs.push({ el: h.el, at: points.length + h.at })
    for (const sp of ss ?? []) follow.push({ from: points.length + sp.from, to: points.length + sp.to, set: sp.set })
    points.push(...p)
  }
  if (points.length < 2) {
    // nothing to thread through (sections missing): draw nothing
    curve = null
    spans = []
    for (const l of layers) {
      l.path.removeAttribute('d')
      l.key = undefined
    }
    return
  }
  const c = (curve = sampleCurve(points))
  // (a new curve: every layer's path is built afresh)
  for (const l of layers) l.key = undefined
  const sAt = (i: number | undefined) => (i === undefined ? 0 : c.s[c.at[i]])
  hung = hangs.map((h) => ({ el: h.el, s: sAt(h.at) }))
  // (told their progress afresh on the next draw, since what follows them was measured anew)
  spans = follow.map((sp) => ({ s0: sAt(sp.from), s1: sAt(sp.to), set: sp.set }))
  width = ribbonWidth()
  // About draws its own stretch of the thread (lib/thread/bundle.ts): the page's layers skip it.
  // Without About, it all runs on
  const about = at.aboutIn !== undefined && at.aboutOut !== undefined
  marks = {
    start: 0,
    heroFront: sAt(at.heroFront),
    heroEnd: sAt(at.heroEnd),
    aboutIn: about ? sAt(at.aboutIn) : c.length,
    aboutOut: about ? sAt(at.aboutOut) : c.length,
    end: c.length,
  }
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

/**
 * How far the ribbon should be drawn: up to where it first passes the line 75% down the screen.
 * Over the last stretch of scrolling that line moves on down, past the bottom of the screen, so
 * its end (which may sit below the 75% line) is drawn by the time the page is scrolled to the
 * bottom, and doesn't jump back for a little scroll up there.
 */
function aim() {
  if (!curve) return
  if (reduced) {
    target = curve.length
    return
  }
  const toBottom = document.documentElement.scrollHeight - (scrollY + innerHeight)
  const last = Math.min(1, Math.max(0, 1 - toBottom / LAST_STRETCH))
  const line = scrollY + innerHeight * (0.75 + 0.3 * last)
  let i = indexAt(curve, marks.heroEnd)
  while (i < curve.y.length - 1 && curve.y[i] < line) i++
  target = Math.max(marks.heroEnd, curve.s[i])
}

function draw() {
  if (!curve) return
  for (const l of layers) {
    const from = marks[l.from]
    const to = Math.min(marks[l.to], drawn)
    // (a layer the head has passed the end of runs on at full width into the next: only the
    // head itself tapers)
    const head = drawn > marks[l.to] ? Infinity : drawn
    // (a layer the head hasn't reached, or has passed the end of, is the same as last frame:
    // most layers, most frames)
    const key = to <= from ? '' : `${from} ${to} ${head} ${width} ${l.ox} ${l.oy} ${l.h}`
    if (key === l.key) continue
    l.key = key
    l.path.setAttribute('d', key ? ribbonPath(curve, from, to, head, width, l.ox, l.oy, l.h) : '')
  }
  // hang each thing once the thread's head is past it; take it down if the thread draws back
  for (const h of hung) {
    const on = drawn >= h.s
    if (on !== h.on) h.el.toggleAttribute('data-hung', (h.on = on))
  }
  // and tell whatever follows a stretch how far along it the head is, 0 to 1
  for (const sp of spans) {
    const p = sp.s1 > sp.s0 ? Math.min(1, Math.max(0, (drawn - sp.s0) / (sp.s1 - sp.s0))) : drawn >= sp.s0 ? 1 : 0
    if (p !== sp.p) sp.set((sp.p = p))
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
  // (and again for a font that comes in later: the calligraphy loads after the first paint)
  document.fonts?.addEventListener('loadingdone', relayout)
  relayout()
}

function stop() {
  motion?.removeEventListener('change', onMotion)
  removeEventListener('scroll', kick)
  removeEventListener('resize', relayout)
  observer?.disconnect()
  document.fonts?.removeEventListener('loadingdone', relayout)
  cancelAnimationFrame(raf)
  cancelAnimationFrame(pending)
  raf = 0
  curve = null
  drawn = 0
  for (const h of hung) h.el.removeAttribute('data-hung')
  hung = []
  spans = []
}

/** Lay the thread out again (something it goes round was added, without changing the page's size). */
export function relayoutThread() {
  if (layers.size) relayout()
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

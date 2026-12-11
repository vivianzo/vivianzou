import type { BrushPrep } from './brush'

/** Uncovered around the ink as well, so its rough edge and bleed show, in px. */
const MARGIN = 8

/**
 * Uncovers a finished, textured stroke as the brush moves along it.
 *
 * The stroke is only ever drawn forward, so the mask only grows: each frame
 * adds just the bit of path the brush covered since the last one, plus any
 * splatter it passed. Nothing is rebuilt, so every frame costs about the same.
 */
export class StrokeReveal {
  private readonly mask: HTMLCanvasElement
  private readonly m: CanvasRenderingContext2D
  private readonly drops: BrushPrep['drops']
  /** Index of the last sample uncovered so far. */
  private last = 0
  private nextDrop = 0
  /** How far along the stroke has been uncovered, in px. */
  head = 0

  constructor(
    private readonly prep: BrushPrep,
    private readonly finished: HTMLCanvasElement,
    dpr: number,
  ) {
    this.mask = document.createElement('canvas')
    this.mask.width = finished.width
    this.mask.height = finished.height
    const m = this.mask.getContext('2d')
    if (!m) throw new Error('2D canvas is not available')
    this.m = m
    m.setTransform(dpr, 0, 0, dpr, 0, 0)
    m.lineJoin = 'round'
    m.lineCap = 'butt'
    // The flick of ink past the end only appears once the stroke is finished.
    this.drops = prep.drops.filter((d) => d.s < prep.L).sort((a, b) => a.s - b.s)
  }

  /** Start again from nothing. */
  reset() {
    this.m.save()
    this.m.setTransform(1, 0, 0, 1, 0, 0)
    this.m.clearRect(0, 0, this.mask.width, this.mask.height)
    this.m.restore()
    this.last = 0
    this.nextDrop = 0
    this.head = 0
  }

  /** Uncover the stroke up to `headS` px along it. */
  advance(headS: number) {
    const { samples, widths, brush } = this.prep
    const m = this.m
    if (this.head === 0 && headS > 0) {
      // where the brush first pressed down
      const s0 = samples[0]
      m.beginPath()
      m.arc(s0.x, s0.y, widths[0] * 0.62 + MARGIN, 0, Math.PI * 2)
      m.fill()
    }
    this.head = headS

    let end = this.last
    while (end + 1 < samples.length && samples[end + 1].s <= headS) end++
    if (end > this.last) {
      // Start a couple of samples back so this piece joins the last one without a seam.
      const from = Math.max(0, this.last - 2)
      let w = 0
      for (let i = from; i <= end; i++) w = Math.max(w, widths[i])
      // At least as wide as the dry strands at the end fan out.
      m.lineWidth = Math.max(w, brush * 1.3) + MARGIN * 2
      m.beginPath()
      m.moveTo(samples[from].x, samples[from].y)
      for (let i = from + 1; i <= end; i++) m.lineTo(samples[i].x, samples[i].y)
      m.stroke()
      this.ragged(end, m.lineWidth / 2)
      this.last = end
    }

    while (this.nextDrop < this.drops.length && this.drops[this.nextDrop].s <= headS) {
      const d = this.drops[this.nextDrop++]
      m.beginPath()
      m.arc(d.x, d.y, Math.max(d.rx, d.ry) + 3, 0, Math.PI * 2)
      m.fill()
    }
  }

  /** A ragged front at the brush, where some bristles reach further than others. */
  private ragged(i: number, half: number) {
    const p = this.prep.samples[i]
    const reach = this.prep.brush * 0.7
    // along the stroke, and across it
    const [tx, ty] = [p.ny, -p.nx]
    const m = this.m
    m.beginPath()
    m.moveTo(p.x - p.nx * half, p.y - p.ny * half)
    for (let k = 0; k <= 6; k++) {
      const u = -1 + k / 3
      const f = Math.random() * reach
      m.lineTo(p.x + p.nx * u * half + tx * f, p.y + p.ny * u * half + ty * f)
    }
    m.lineTo(p.x + p.nx * half, p.y + p.ny * half)
    m.closePath()
    m.fill()
  }

  /** Draw the stroke so far onto `ctx`, a canvas the same size as the texture. */
  paint(ctx: CanvasRenderingContext2D) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'copy'
    ctx.drawImage(this.mask, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.drawImage(this.finished, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
  }
}

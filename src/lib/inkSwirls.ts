/**
 * Ink swirls on paper that you can stir like wet watercolor.
 *
 * One small "water" simulation, then the ink is drawn through it:
 *  1. Velocity: a low-res field of how the water moves. Each frame the pointer's motion is
 *     brushed in along the whole segment it travelled (so slow moves don't step), the field
 *     carries itself along (so motion curls and keeps going), and it calms down.
 *  2. Displacement: how far the ink has been carried, per ink layer. The dark strokes ride
 *     the water; the wash and the pale haze follow them with a lag, so the layers separate.
 *     Everything slowly drifts back, so the painting always returns (the loop keeps running
 *     after a stir until it has, even once the flow has stopped).
 *  3. Drawing: one draw per swirl. The shader splits the ink by density into those three
 *     layers, moves each by its displacement plus a slow flow, and lets disturbed ink bleed
 *     and bloom.
 * A still pointer adds nothing; whatever was moving eases out. The flow drifts for a few
 * seconds once the swirls come into view, then eases to a stop and the loop rests until the
 * pointer moves again (so nothing moves on its own for more than five seconds: WCAG 2.2.2).
 */

/** A painting's name, as keyed in the options' `images`. */
export type InkImage = string

export type Swirl = {
  image: InkImage
  /** x, y, width, height in CSS px, from the canvas's size. */
  rect: (w: number, h: number, aspect: number) => [number, number, number, number]
  /** Strength of the slow ambient flow, as a fraction of the swirl's size. */
  flow: number
  opacity: number
  /** Extra softness (mip bias), for swirls that sit further back. */
  blur: number
  /** How much this swirl moves with the water: depth, from far (0.3) to near (1.5). */
  carried: number
  /** Which of the colours to paint it in (see `inkColors`); the first by default. */
  tone?: number
}

type RGB = [number, number, number]

/** On tall, narrow screens the swirls keep their size and are cropped at the sides. */
const cropped =
  (rect: Swirl['rect']): Swirl['rect'] =>
  (w, h, k) => {
    const v = Math.max(w, h * 1.25)
    const [x, y, rw, rh] = rect(v, h, k)
    return [x + (w - v) / 2, y, rw, rh]
  }

/** The hero's, back to front. */
export const SWIRLS: Swirl[] = ([
  { image: 'swirl', rect: (w, h, k) => [0.08 * w, -0.06 * h, 0.38 * w, 0.38 * w * k], flow: 0.04, opacity: 0.2, blur: 2, carried: 0.3 },
  { image: 'wisp', rect: (w, h, k) => [0.6 * w, 0.28 * h, 0.36 * w, 0.36 * w * k], flow: 0.04, opacity: 0.18, blur: 1.8, carried: 0.35 },
  { image: 'wisp', rect: (w, h, k) => [-0.08 * w, 0.02 * h, 0.62 * w, 0.62 * w * k], flow: 0.05, opacity: 0.4, blur: 0.6, carried: 0.75 },
  { image: 'wisp', rect: (w, h, k) => [0.42 * w, 0.5 * h, 0.42 * w, 0.42 * w * k], flow: 0.05, opacity: 0.3, blur: 0.8, carried: 0.65 },
  { image: 'swirl', rect: (w, h, k) => [0.44 * w, -0.04 * h, 0.66 * w, 0.66 * w * k], flow: 0.07, opacity: 0.62, blur: 0, carried: 1 },
  { image: 'wisp', rect: (w, h, k) => [0.3 * w, 0.55 * h, 0.9 * w, 0.9 * w * k], flow: 0.06, opacity: 0.13, blur: 0.3, carried: 1.5 },
] satisfies Swirl[]).map((sw) => ({ ...sw, rect: cropped(sw.rect) }))

/** How the water and ink feel. */
export const TUNE = {
  /** px: how wide the pointer stirs (fast strokes stir up to 1.5× wider). */
  radius: 110,
  /** s: how quickly water under the pointer takes on its speed. */
  grip: 0.06,
  /** s: water keeps moving after the pointer stops, fading over this long. */
  flowFade: 0.8,
  /** How far each layer is carried: dark strokes, wash, haze. */
  carry: [0.32, 0.27, 0.2] as const,
  /** s: how far the wash and the haze trail the dark strokes. */
  lag: [0, 0.25, 0.6] as const,
  /** s: how long each layer takes to drift back. */
  settle: [2.8, 3.6, 4.8] as const,
  /** px: the most any ink moves (approached softly, so it never creases). */
  maxShift: 130,
  /** px/s: fast swipes push no harder than this (approached softly). */
  maxSpeed: 1800,
}

// canvas px per CSS px: half the screen's pixels, between 0.6 and 1 (the art has no finer detail)
const renderScale = () => Math.min(1, Math.max(0.6, devicePixelRatio * 0.5))
const MIN_SCALE = 0.3
const SIM_CELL = 8 // CSS px per simulation cell
const IDLE_AFTER = 6000 // ms without stirring before dropping to 30fps
const SETTLE_AFTER = 3000 // ms without stirring (or since coming into view) before the flow eases to a stop
const SETTLE_EASE = 0.35 // s: how quickly the flow eases to a stop, or back up when stirred
const RETURN_AFTER = 4 * Math.max(...TUNE.settle) * 1000 // ms after a stir until stirred ink is all but back (e^-4)

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
`
const FULL_VS = `${HEAD}out vec2 vUv;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }`

// 1. velocity: carry itself with a little viscosity, calm down, take on the pointer's motion
const VELOCITY_FS = `${HEAD}in vec2 vUv; out vec4 o;
uniform sampler2D V; uniform vec2 view; uniform float dt, fade, grip, radius, stirring; uniform vec2 a, b, mvel;
float seg(vec2 p) { vec2 ab = b - a; float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0); return length(p - a - ab * t); }
void main() {
  vec2 px = vUv * view;
  vec2 v = texture(V, vUv).xy;
  vec2 back = (px - v * dt) / view, e = 1.0 / vec2(textureSize(V, 0));
  vec2 nb = (texture(V, back + vec2(e.x, 0)).xy + texture(V, back - vec2(e.x, 0)).xy + texture(V, back + vec2(0, e.y)).xy + texture(V, back - vec2(0, e.y)).xy) * 0.25;
  v = mix(texture(V, back).xy, nb, 0.35) * exp(-dt / fade);
  if (stirring > 0.5) { float d = seg(px); v = mix(v, mvel, exp(-d * d / (radius * radius)) * grip); }
  o = vec4(v, 0.0, 1.0);
}`

// 2. displacement per ink layer, plus the ambient flow (computed here once, at low res)
const DISPLACE_FS = `${HEAD}in vec2 vUv; layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oB;
uniform sampler2D V, A, B; uniform vec2 view; uniform float dt, t, maxShift; uniform vec3 carry, decay, follow;
${NOISE}
vec2 cap(vec2 d) { float l = length(d); return l < 1e-4 ? d : d * (maxShift * tanh(l / maxShift) / l); }
void main() {
  vec2 px = vUv * view;
  vec2 v = texture(V, vUv).xy;
  vec2 back = (px - v * dt) / view, e = 1.0 / vec2(textureSize(A, 0));
  vec4 a = texture(A, back), b = texture(B, back);
  vec4 an = (texture(A, back + vec2(e.x, 0)) + texture(A, back - vec2(e.x, 0)) + texture(A, back + vec2(0, e.y)) + texture(A, back - vec2(0, e.y))) * 0.25;
  vec4 bn = (texture(B, back + vec2(e.x, 0)) + texture(B, back - vec2(e.x, 0)) + texture(B, back + vec2(0, e.y)) + texture(B, back - vec2(0, e.y))) * 0.25;
  a = mix(a, an, 0.3); b.xy = mix(b.xy, bn.xy, 0.3); // spread steep edges so the ink never folds
  vec2 core = cap(a.xy * decay.x + v * dt * carry.x);
  vec2 wash = cap(mix(a.zw * decay.y, core * (carry.y / carry.x), follow.y));
  vec2 haze = cap(mix(b.xy * decay.z, core * (carry.z / carry.x), follow.z));
  vec2 s = px / view.x * 3.0;
  vec2 q = vec2(fbm(s + vec2(0.0, t * 0.035)), fbm(s + vec2(5.2, -t * 0.03)));
  vec2 r = vec2(fbm(s + q * 2.0 + vec2(1.7, 9.2) + t * 0.02), fbm(s + q * 2.0 + vec2(8.3, 2.8) - t * 0.025)) - 0.5;
  oA = vec4(core, wash); oB = vec4(haze, r);
}`

// 3. one swirl, drawn through the displacement. The image is ink on white: ink = 1 - luminance.
const SWIRL_VS = `${HEAD}uniform vec2 res; uniform vec4 quad; uniform float scale;
void main() { vec2 p = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)); vec2 px = (quad.xy + p * quad.zw) * scale;
  gl_Position = vec4(px.x / res.x * 2.0 - 1.0, 1.0 - px.y / res.y * 2.0, 0.0, 1.0); }`
const SWIRL_FS = `${HEAD}out vec4 color;
uniform sampler2D ink, A, B; uniform vec2 res, view; uniform vec4 rect; uniform vec3 inkColor;
uniform float scale, flow, opacity, blur, carried;
void main() {
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / scale;
  vec4 a = texture(A, px / view), b = texture(B, px / view);
  vec2 disp[3] = vec2[3](a.xy, a.zw, b.xy);
  float flowK[3] = float[3](1.0, 1.2, 1.4);
  float wet = smoothstep(3.0, 60.0, length(a.xy) * carried);
  float alpha = 0.0;
  for (int i = 0; i < 3; i++) {
    vec2 uv = (px - disp[i] * carried - rect.xy) / rect.zw + b.zw * flow * flowK[i];
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) continue;
    float c = 1.0 - texture(ink, uv, blur + wet * 2.2).r;     // disturbed ink bleeds
    c = mix(c, smoothstep(0.0, 0.7, c) * 0.9, wet * 0.7);      // and blooms
    float haze = 1.0 - smoothstep(0.08, 0.5, c), core = smoothstep(0.4, 0.88, c);
    float w = i == 0 ? core : i == 1 ? 1.0 - haze - core : haze;
    float edge = smoothstep(0.0, 0.12, uv.x) * smoothstep(1.0, 0.88, uv.x) * smoothstep(0.0, 0.12, uv.y) * smoothstep(1.0, 0.88, uv.y);
    alpha += c * w * edge;
  }
  alpha = min(alpha, 1.0) * opacity;
  color = vec4(inkColor * alpha, alpha);
}`

type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer }

type GLState = {
  vel: Program
  disp: Program
  draw: Program
  ink: Record<InkImage, WebGLTexture>
  /** False when the browser can't render to float textures: then the swirls are drawn still. */
  canSim: boolean
  sim: null | { w: number; h: number; V: WebGLTexture[]; A: WebGLTexture[]; B: WebGLTexture[]; fV: WebGLFramebuffer[]; fD: WebGLFramebuffer[]; i: number }
  zero: WebGLTexture
}

type InkSwirlsOptions = {
  /** The paintings: dark ink on white paper. */
  images: Record<InkImage, HTMLImageElement>
  /** Where each is laid, back to front. */
  swirls: Swirl[]
  /** The colours to paint in, RGB 0–1: the first is the ink, unless a swirl picks another. */
  inkColors: RGB[]
  /** Multiplies every swirl's opacity: 1 on paper, lower on dark where the ink is a faint smoke. */
  inkStrength: number
  reducedMotion: boolean
  /** Called if the GPU can't be set up again after a lost context. */
  onFail?: () => void
}

export class InkSwirls {
  private gl: WebGL2RenderingContext
  private s: GLState | null = null
  private raf = 0
  private running = false
  private visible = true
  private lost = false
  private scale = renderScale()
  /** The highest scale to climb back to, just under one that ran slow (so it doesn't flicker). */
  private ceiling = 1
  private dpr: MediaQueryList | null = null
  private cssW = 1
  private cssH = 1
  /** s: the flow's own clock, which slows to a stop while the swirls rest. */
  private clock = 0
  /** How fast the flow's clock runs: 1 while drifting, easing to 0 to rest. */
  private pace = 1
  /** When the swirls last woke (came into view, or were stirred from rest). */
  private wake = 0
  /** Stopped after settling (not paused off screen): the pointer moving wakes them. */
  private resting = false
  private last = 0
  private lastDraw = 0
  private lastMove = -Infinity
  private slow = 0
  private fast = 0
  /** Estimated display refresh interval, ms (learns 60/120Hz, or a throttled 30fps). */
  private refresh = 0
  private warm = false
  private pointer: { x: number; y: number } | null = null
  private prev: { x: number; y: number } | null = null
  private mvel = { x: 0, y: 0 }

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: InkSwirlsOptions,
  ) {
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, alpha: true, powerPreference: 'low-power' })
    if (!gl) throw new Error('WebGL2 unavailable')
    this.gl = gl
    this.s = this.build()
    canvas.addEventListener('webglcontextlost', this.onLost)
    canvas.addEventListener('webglcontextrestored', this.onRestored)
    addEventListener('pointermove', this.onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', this.onLeave)
    this.watchDpr()
  }

  /** Match the canvas's CSS size. Call when it changes. */
  resize(w: number, h: number) {
    this.cssW = Math.max(1, w)
    this.cssH = Math.max(1, h)
    this.scale = Math.min(this.scale, renderScale())
    const cw = Math.round(this.cssW * this.scale)
    const ch = Math.round(this.cssH * this.scale)
    // assigning the size clears the canvas, even to the same value: only when it changes,
    // and then redraw straight away so no blank frame is shown
    if (this.canvas.width === cw && this.canvas.height === ch && this.s?.sim) return
    if (this.canvas.width !== cw) this.canvas.width = cw
    if (this.canvas.height !== ch) this.canvas.height = ch
    if (this.s && !this.lost) {
      this.makeSim(this.s)
      // (a fresh sim at rest draws as it was: the flow where its clock stopped)
      this.render(this.opts.reducedMotion || (!this.running && !this.resting))
    }
  }

  /** Pause while scrolled out of view. */
  setVisible(v: boolean) {
    this.visible = v
    if (v) this.start()
    else this.stop()
  }

  /** Recolor the ink (e.g. for a theme change). */
  setInk(colors: RGB[], strength: number) {
    this.opts.inkColors = colors
    this.opts.inkStrength = strength
    // (at rest, the ink stays where it settled rather than going back to its first pose)
    if (!this.running) this.resting && this.s?.sim && !this.lost ? this.render() : this.renderStill()
  }

  setReducedMotion(r: boolean) {
    this.opts.reducedMotion = r
    if (r) {
      this.stop()
      this.resting = false
      this.renderStill()
    } else this.start()
  }

  start() {
    if (this.running || !this.visible || this.lost || this.opts.reducedMotion) return
    // no float render targets: nothing can move, so draw once instead of looping
    if (this.s && !this.s.canSim) return this.renderStill()
    this.running = true
    this.resting = false
    this.wake = performance.now()
    this.prev = null
    this.warm = false
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.frame)
  }

  stop() {
    this.running = false
    this.prev = null
    cancelAnimationFrame(this.raf)
  }

  destroy() {
    this.stop()
    removeEventListener('pointermove', this.onMove)
    this.dpr?.removeEventListener('change', this.onDpr)
    document.documentElement.removeEventListener('pointerleave', this.onLeave)
    this.canvas.removeEventListener('webglcontextlost', this.onLost)
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored)
    this.release()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  // ---- input: keep only where the pointer is; each frame stirs along the segment it moved

  private onMove = (e: PointerEvent) => {
    this.pointer = { x: e.clientX, y: e.clientY }
    if (this.resting && this.visible) this.start()
  }

  // the window moved to a screen with a different pixel ratio
  private watchDpr() {
    this.dpr?.removeEventListener('change', this.onDpr)
    this.dpr = matchMedia(`(resolution: ${devicePixelRatio}dppx)`)
    this.dpr.addEventListener('change', this.onDpr)
  }

  private onDpr = () => {
    this.watchDpr()
    this.scale = Math.min(renderScale(), this.ceiling)
    this.resize(this.cssW, this.cssH)
  }

  private onLeave = () => {
    this.pointer = null
    this.prev = null
  }

  // ---- GPU resources

  private onLost = (e: Event) => {
    e.preventDefault()
    this.lost = true
    this.stop()
    this.s = null
  }

  private onRestored = () => {
    this.lost = false
    try {
      this.s = this.build()
    } catch {
      this.opts.onFail?.()
      return
    }
    this.resize(this.cssW, this.cssH)
    this.start()
  }

  private compile(vsSrc: string, fsSrc: string): Program {
    const gl = this.gl
    const shader = (type: number, src: string) => {
      const o = gl.createShader(type)!
      gl.shaderSource(o, src)
      gl.compileShader(o)
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o) ?? 'shader')
      return o
    }
    const vs = shader(gl.VERTEX_SHADER, vsSrc)
    const fs = shader(gl.FRAGMENT_SHADER, fsSrc)
    const p = gl.createProgram()!
    gl.attachShader(p, vs)
    gl.attachShader(p, fs)
    gl.linkProgram(p)
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'link')
    const u: Program['u'] = {}
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i)!.name.replace('[0]', '')
      u[name] = gl.getUniformLocation(p, name)
    }
    return { p, u }
  }

  private build(): GLState {
    const gl = this.gl
    const ink = {} as Record<InkImage, WebGLTexture>
    for (const k of Object.keys(this.opts.images)) {
      const t = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.opts.images[k])
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      ink[k] = t
    }
    const canSim = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
    const s: GLState = {
      vel: this.compile(FULL_VS, VELOCITY_FS),
      disp: this.compile(FULL_VS, DISPLACE_FS),
      draw: this.compile(SWIRL_VS, SWIRL_FS),
      ink,
      canSim,
      sim: null,
      zero: this.floatTex(1, 1),
    }
    return s
  }

  private floatTex(w: number, h: number) {
    const gl = this.gl
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }

  private target(...ts: WebGLTexture[]): WebGLFramebuffer {
    const gl = this.gl
    const f = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0))
    gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    return f
  }

  /** (Re)create the simulation at the canvas's size. Skipped when float targets aren't available. */
  private makeSim(s: GLState) {
    const gl = this.gl
    const w = Math.max(8, Math.ceil(this.cssW / SIM_CELL))
    const h = Math.max(8, Math.ceil(this.cssH / SIM_CELL))
    if (!s.canSim || (s.sim && s.sim.w === w && s.sim.h === h)) return
    this.releaseSim(s)
    const V = [this.floatTex(w, h), this.floatTex(w, h)]
    const A = [this.floatTex(w, h), this.floatTex(w, h)]
    const B = [this.floatTex(w, h), this.floatTex(w, h)]
    s.sim = { w, h, V, A, B, fV: [this.target(V[0]), this.target(V[1])], fD: [this.target(A[0], B[0]), this.target(A[1], B[1])], i: 0 }
    // the extension can be there and a driver still refuse these targets: fall back to still
    const ok = [...s.sim.fV, ...s.sim.fD].every((f) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f)
      return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (!ok && !gl.isContextLost()) {
      this.releaseSim(s)
      s.canSim = false
      this.stop()
    }
  }

  private releaseSim(s: GLState) {
    const gl = this.gl
    if (!s.sim) return
    for (const t of [...s.sim.V, ...s.sim.A, ...s.sim.B]) gl.deleteTexture(t)
    for (const f of [...s.sim.fV, ...s.sim.fD]) gl.deleteFramebuffer(f)
    s.sim = null
  }

  private release() {
    const gl = this.gl
    const s = this.s
    if (!s || gl.isContextLost()) return
    this.releaseSim(s)
    for (const p of [s.vel, s.disp, s.draw]) gl.deleteProgram(p.p)
    for (const t of [...Object.values(s.ink), s.zero]) gl.deleteTexture(t)
    this.s = null
  }

  // ---- frame

  private frame = (now: number) => {
    if (!this.running) return
    this.raf = requestAnimationFrame(this.frame)
    const interval = now - this.last
    const dt = Math.min(0.05, interval / 1000)
    this.last = now
    if (dt <= 0 || !this.s) return
    this.adapt(interval)
    // after a long gap (hidden tab, hitch) the old position would make a phantom streak
    if (interval > 100) this.prev = null

    // the pointer's motion this frame (in window coordinates, so scrolling isn't stirring),
    // brushed in along its segment in canvas coordinates, and a smoothed velocity that
    // eases to zero when it stops
    const p = this.pointer
    let stir: null | [number, number, number, number] = null
    const k = 1 - Math.exp(-dt / 0.05)
    if (p && this.prev) {
      const dx = p.x - this.prev.x
      const dy = p.y - this.prev.y
      this.mvel.x += (dx / dt - this.mvel.x) * k
      this.mvel.y += (dy / dt - this.mvel.y) * k
      if (dx * dx + dy * dy > 0.04) {
        const box = this.canvas.getBoundingClientRect()
        stir = [this.prev.x - box.left, this.prev.y - box.top, p.x - box.left, p.y - box.top]
        this.lastMove = now
      }
    } else {
      this.mvel.x -= this.mvel.x * k
      this.mvel.y -= this.mvel.y * k
    }
    this.prev = p

    // nothing stirred for a while: the slow drift alone looks the same at 30fps
    const idle = now - this.lastMove > IDLE_AFTER
    if (idle && now - this.lastDraw < 32) return
    const step = idle ? Math.min(0.05, (now - this.lastDraw) / 1000) : dt
    // (eased by the clock on the wall, so a slow display doesn't stretch it out)
    const wall = Math.min(0.25, (now - (this.lastDraw || now)) / 1000)
    this.lastDraw = now
    // the flow eases to a stop a little after the last stir, and back up when stirred again
    const quiet = now - Math.max(this.lastMove, this.wake) > SETTLE_AFTER
    this.pace += ((quiet ? 0 : 1) - this.pace) * (1 - Math.exp(-wall / SETTLE_EASE))
    this.clock += step * this.pace
    this.simulate(step, this.clock, stir)
    this.render()
    // rest once the flow has stopped and any stirred ink has drifted back
    if (quiet && this.pace < 0.01 && now - this.lastMove > RETURN_AFTER) {
      this.stop()
      this.resting = true
    }
  }

  /** If frames keep running long (slow GPU, huge screen), draw fewer pixels; recover when it's easy. */
  private adapt(interval: number) {
    if (document.hidden || interval > 250) return
    // the first frame after starting includes the pause before it
    if (!this.warm) {
      this.warm = true
      return
    }
    // learn the refresh interval: quick to drop to a faster rate, slow to accept a slower one,
    // so a run of long frames reads as slow rather than as the new normal
    if (!this.refresh) this.refresh = interval
    this.refresh += (interval - this.refresh) * (interval < this.refresh ? 0.1 : 0.002)
    if (interval > this.refresh * 1.6) {
      this.slow++
      this.fast = 0
    } else {
      this.fast++
      this.slow = 0
    }
    if (this.slow > 20 && this.scale > MIN_SCALE) {
      this.ceiling = Math.max(MIN_SCALE, Math.round(this.scale * 10 - 1) / 10)
      // (from above the old fixed 0.6, straight back to it)
      this.scale = this.scale > 0.6 ? 0.6 : this.ceiling
      this.slow = 0
      this.resize(this.cssW, this.cssH)
    } else if (this.fast > 600 && this.scale < Math.min(renderScale(), this.ceiling)) {
      this.scale = Math.min(renderScale(), this.ceiling, Math.round(this.scale * 10 + 1) / 10)
      this.fast = 0
      this.resize(this.cssW, this.cssH)
    }
  }

  private simulate(dt: number, t: number, stir: null | [number, number, number, number]) {
    const gl = this.gl
    const s = this.s!
    const sim = s.sim
    if (!sim) return
    const i = sim.i
    const j = 1 - i
    gl.disable(gl.BLEND)
    gl.viewport(0, 0, sim.w, sim.h)

    const speed = Math.hypot(this.mvel.x, this.mvel.y)
    const soft = speed > 1 ? (TUNE.maxSpeed * Math.tanh(speed / TUNE.maxSpeed)) / speed : 1
    const { vel, disp } = s
    gl.useProgram(vel.p)
    gl.bindFramebuffer(gl.FRAMEBUFFER, sim.fV[j])
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, sim.V[i])
    gl.uniform1i(vel.u.V, 0)
    gl.uniform2f(vel.u.view, this.cssW, this.cssH)
    gl.uniform1f(vel.u.dt, dt)
    gl.uniform1f(vel.u.fade, TUNE.flowFade)
    gl.uniform1f(vel.u.grip, 1 - Math.exp(-dt / TUNE.grip))
    gl.uniform1f(vel.u.radius, TUNE.radius * (1 + 0.5 * Math.min(1, speed / TUNE.maxSpeed)))
    gl.uniform1f(vel.u.stirring, stir ? 1 : 0)
    gl.uniform2f(vel.u.a, stir?.[0] ?? 0, stir?.[1] ?? 0)
    gl.uniform2f(vel.u.b, stir?.[2] ?? 0, stir?.[3] ?? 0)
    gl.uniform2f(vel.u.mvel, this.mvel.x * soft, this.mvel.y * soft)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.useProgram(disp.p)
    gl.bindFramebuffer(gl.FRAMEBUFFER, sim.fD[j])
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, sim.V[j])
    gl.uniform1i(disp.u.V, 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, sim.A[i])
    gl.uniform1i(disp.u.A, 1)
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, sim.B[i])
    gl.uniform1i(disp.u.B, 2)
    gl.uniform2f(disp.u.view, this.cssW, this.cssH)
    gl.uniform1f(disp.u.dt, dt)
    gl.uniform1f(disp.u.t, t)
    gl.uniform1f(disp.u.maxShift, TUNE.maxShift)
    gl.uniform3f(disp.u.carry, ...TUNE.carry)
    gl.uniform3f(disp.u.decay, ...(TUNE.settle.map((x) => Math.exp(-dt / x)) as [number, number, number]))
    gl.uniform3f(disp.u.follow, ...(TUNE.lag.map((x) => (x ? 1 - Math.exp(-dt / x) : 1)) as [number, number, number]))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    sim.i = j
  }

  /** Draw once, without motion: for reduced motion, and to fill the canvas right after a resize. */
  private renderStill() {
    if (!this.s || this.lost) return
    this.render(true)
  }

  private render(still = false) {
    const gl = this.gl
    const s = this.s!
    const sim = still ? null : s.sim
    const W = this.cssW
    const H = this.cssH
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const { draw } = s
    gl.useProgram(draw.p)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, sim ? sim.A[sim.i] : s.zero)
    gl.uniform1i(draw.u.A, 1)
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, sim ? sim.B[sim.i] : s.zero)
    gl.uniform1i(draw.u.B, 2)
    gl.uniform2f(draw.u.res, this.canvas.width, this.canvas.height)
    gl.uniform2f(draw.u.view, W, H)
    gl.uniform1f(draw.u.scale, this.scale)
    gl.activeTexture(gl.TEXTURE0)
    gl.uniform1i(draw.u.ink, 0)
    for (const sw of this.opts.swirls) {
      const img = this.opts.images[sw.image]
      const r = sw.rect(W, H, img.naturalHeight / img.naturalWidth)
      const pad = TUNE.maxShift * sw.carried + 40
      gl.bindTexture(gl.TEXTURE_2D, s.ink[sw.image])
      gl.uniform4f(draw.u.rect, ...r)
      gl.uniform4f(draw.u.quad, r[0] - pad, r[1] - pad, r[2] + 2 * pad, r[3] + 2 * pad)
      gl.uniform1f(draw.u.flow, still ? 0 : sw.flow)
      gl.uniform3f(draw.u.inkColor, ...(this.opts.inkColors[sw.tone ?? 0] ?? this.opts.inkColors[0]))
      gl.uniform1f(draw.u.opacity, sw.opacity * this.opts.inkStrength)
      gl.uniform1f(draw.u.blur, sw.blur)
      gl.uniform1f(draw.u.carried, sw.carried)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
  }
}

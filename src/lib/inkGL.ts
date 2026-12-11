/**
 * Draws the finished, textured stroke on the GPU, showing each pixel once the
 * brush has reached it (from the arrival-time map). A frame is one uniform and
 * one draw call, so the edge glides smoothly by fractions of a pixel and there
 * is no work on the CPU while it animates.
 */

const VERTEX = `#version 300 es
void main() {
  // one triangle that covers the whole canvas
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D ink;
uniform sampler2D arrival;
uniform vec2 size;
uniform float head;
uniform float soft;
out vec4 color;
void main() {
  vec2 uv = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
  float s = texture(arrival, uv).r;
  // fully shown a little behind the brush, fading in across a soft edge
  float shown = clamp((head - s) / soft + 0.5, 0.0, 1.0);
  color = texture(ink, uv) * shown;
}`

export class InkReveal {
  private readonly gl: WebGL2RenderingContext
  private readonly program: WebGLProgram
  private readonly inkTex: WebGLTexture
  private readonly arrivalTex: WebGLTexture
  private readonly headLoc: WebGLUniformLocation | null
  private readonly sizeLoc: WebGLUniformLocation | null

  /** Null if the browser has no WebGL 2. */
  static create(canvas: HTMLCanvasElement): InkReveal | null {
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false })
    return gl ? new InkReveal(gl) : null
  }

  private constructor(gl: WebGL2RenderingContext) {
    this.gl = gl
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
      return s
    }
    const program = gl.createProgram()!
    const vs = shader(gl.VERTEX_SHADER, VERTEX)
    const fs = shader(gl.FRAGMENT_SHADER, FRAGMENT)
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    // The linked program keeps what it needs.
    gl.detachShader(program, vs)
    gl.detachShader(program, fs)
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'program')
    this.program = program
    gl.useProgram(program)
    gl.uniform1i(gl.getUniformLocation(program, 'ink'), 0)
    gl.uniform1i(gl.getUniformLocation(program, 'arrival'), 1)
    gl.uniform1f(gl.getUniformLocation(program, 'soft'), 2.5)
    this.headLoc = gl.getUniformLocation(program, 'head')
    this.sizeLoc = gl.getUniformLocation(program, 'size')
    this.inkTex = gl.createTexture()!
    this.arrivalTex = gl.createTexture()!
    gl.clearColor(0, 0, 0, 0)
  }

  /**
   * Load the finished stroke (at device pixels) and its arrival-time map (at CSS
   * pixels, `w` × `h`), and draw it with the brush at `head`. Resolves once the GPU has actually finished with them:
   * uploads run later on the GPU, so starting the animation straight away would
   * make its first frames wait for them.
   */
  load(finished: TexImageSource, arrival: Float32Array, w: number, h: number, head: number): Promise<void> {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.inkTex)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, finished)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    params(gl, gl.LINEAR)

    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.arrivalTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, arrival)
    // Smooth between pixels where the GPU can filter float textures.
    params(gl, gl.getExtension('OES_texture_float_linear') ? gl.LINEAR : gl.NEAREST)

    // Draw where the brush is now (so a reload after a resize doesn't flash), then
    // wait, without blocking, for the GPU to get past it.
    this.draw(head)
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    return new Promise((resolve) => {
      const check = () => {
        if (!fence || gl.isContextLost() || gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) {
          if (fence) gl.deleteSync(fence)
          resolve()
        } else requestAnimationFrame(check)
      }
      requestAnimationFrame(check)
    })
  }

  /** Draw the stroke with the brush `head` px along it. */
  draw(head: number) {
    const gl = this.gl
    const { width, height } = gl.canvas
    gl.viewport(0, 0, width, height)
    gl.useProgram(this.program)
    gl.uniform2f(this.sizeLoc, width, height)
    gl.uniform1f(this.headLoc, head)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  dispose() {
    this.gl.deleteTexture(this.inkTex)
    this.gl.deleteTexture(this.arrivalTex)
    this.gl.deleteProgram(this.program)
  }
}

function params(gl: WebGL2RenderingContext, filter: number) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
}

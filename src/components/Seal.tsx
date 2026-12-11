const SIZE = 60

type Shape = 'square' | 'round' | 'tall'

export type Stamp = {
  /** Read out by screen readers. */
  label: string
  shape: Shape
  /**
   * carved: the motif is cut away, so it shows the paper through red (白文).
   * raised: the motif stands up, so it prints red on the paper (朱文).
   */
  style: 'carved' | 'raised'
  /** A character, or the plum blossom drawing. */
  motif: string | 'blossom'
}

export const STAMPS: Stamp[] = [
  { label: 'Zou (邹), my last name', shape: 'square', style: 'carved', motif: '邹' },
  { label: 'a plum blossom', shape: 'round', style: 'carved', motif: 'blossom' },
  { label: 'ink (墨)', shape: 'square', style: 'raised', motif: '墨' },
  { label: 'code (码)', shape: 'tall', style: 'raised', motif: '码' },
]

/** Deterministic jitter, so each seal's chipped edge is the same on every visit. */
function jitter(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x) - 0.5
}

/** A slightly crooked, chipped rectangle, like a worn stone seal. */
function chippedRect(x0: number, y0: number, x1: number, y1: number, amount: number, seed: number) {
  const corners = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ]
  const steps = 9
  const pts: string[] = []
  for (let c = 0; c < 4; c++) {
    const [ax, ay] = corners[c]
    const [bx, by] = corners[(c + 1) % 4]
    // outward normal of this edge
    const nx = by === ay ? 0 : Math.sign(by - ay)
    const ny = bx === ax ? 0 : -Math.sign(bx - ax)
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      const j = jitter(seed + c * steps + k) * amount * (k === 0 ? 1.6 : 1) // corners chip more
      pts.push(`${(ax + (bx - ax) * t + nx * j).toFixed(1)},${(ay + (by - ay) * t + ny * j).toFixed(1)}`)
    }
  }
  return `M${pts.join('L')}Z`
}

/** A slightly lumpy circle. */
function chippedCircle(r: number, amount: number, seed: number) {
  const steps = 40
  const pts: string[] = []
  for (let k = 0; k < steps; k++) {
    const a = (k / steps) * Math.PI * 2
    const rr = r + jitter(seed + k) * amount
    pts.push(`${(SIZE / 2 + Math.cos(a) * rr).toFixed(1)},${(SIZE / 2 + Math.sin(a) * rr).toFixed(1)}`)
  }
  return `M${pts.join('L')}Z`
}

function outlines(shape: Shape) {
  if (shape === 'round') return { outer: chippedCircle(30, 2.4, 3), inner: chippedCircle(24.5, 1.2, 70) }
  if (shape === 'tall') return { outer: chippedRect(8, 0, 52, 60, 2.2, 9), inner: chippedRect(12.5, 4.5, 47.5, 55.5, 1.2, 40) }
  return { outer: chippedRect(0, 0, SIZE, SIZE, 2.4, 1), inner: chippedRect(5, 5, 55, 55, 1.4, 50) }
}

const OUTLINES = Object.fromEntries((['square', 'round', 'tall'] as Shape[]).map((s) => [s, outlines(s)])) as Record<Shape, ReturnType<typeof outlines>>

/** A plum blossom (梅花): five round petals, with a center and stamens left in red. */
function Blossom({ petal, center }: { petal: string; center: string }) {
  const c = SIZE / 2
  const petals = [7.4, 7.0, 7.6, 6.8, 7.2].map((r, i) => {
    const a = ((-90 + i * 72 - 8) * Math.PI) / 180
    return { x: c + Math.cos(a) * 11.2, y: c + Math.sin(a) * 11.2, r, a }
  })
  return (
    <g>
      {petals.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={petal} />
      ))}
      <circle cx={c} cy={c} r={7.5} fill={petal} />
      {petals.map((p, i) => {
        const x = c + Math.cos(p.a) * 9
        const y = c + Math.sin(p.a) * 9
        return (
          <g key={i}>
            <line x1={c} y1={c} x2={x} y2={y} stroke={center} strokeWidth={0.9} />
            <circle cx={x} cy={y} r={1.2} fill={center} />
          </g>
        )
      })}
      <circle cx={c} cy={c} r={3} fill={center} />
    </g>
  )
}

/**
 * A vermilion seal in the old style: a carved stone stamp pressed unevenly,
 * so the edges are chipped and paper shows through where the paste was thin.
 * Drawn at 0,0 and SIZE × SIZE.
 */
export default function Seal({ stamp }: { stamp: Stamp }) {
  const { outer, inner } = OUTLINES[stamp.shape]
  const red = 'var(--color-seal)'
  const paper = 'var(--color-bg-page)'
  const carved = stamp.style === 'carved'
  const motifColor = carved ? paper : red
  return (
    <g filter="url(#seal-wear)">
      {carved ? (
        <>
          <path d={outer} fill={red} />
          <path d={inner} fill="none" stroke={paper} strokeWidth={2.6} />
        </>
      ) : (
        <path d={outer} fill="none" stroke={red} strokeWidth={3.6} />
      )}
      {stamp.motif === 'blossom' ? (
        <Blossom petal={motifColor} center={carved ? red : paper} />
      ) : (
        <text
          x={SIZE / 2}
          y={SIZE / 2 + 12.5}
          textAnchor="middle"
          fontFamily="'Noto Serif SC', 'Songti SC', serif"
          fontWeight={900}
          fontSize={stamp.shape === 'tall' ? 32 : 36}
          fill={motifColor}
        >
          {stamp.motif}
        </text>
      )}
    </g>
  )
}

export const SEAL_SIZE = SIZE

/** Filter for the seal: uneven paste and a rough, bitten edge. Put inside <defs>. */
export function SealFilter() {
  return (
    <filter id="seal-wear" x="-15%" y="-15%" width="130%" height="130%">
      {/* speckles where the paste didn't take */}
      <feTurbulence type="fractalNoise" baseFrequency="0.32" numOctaves="3" seed="4" result="grain" />
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -6 0 0 0 4.3" result="speckle" />
      <feComposite in="SourceGraphic" in2="speckle" operator="in" result="pressed" />
      {/* a rough edge, like stone pressed into paper */}
      <feTurbulence type="fractalNoise" baseFrequency="0.18" numOctaves="2" seed="9" result="edge" />
      <feDisplacementMap in="pressed" in2="edge" scale="2.5" />
    </filter>
  )
}

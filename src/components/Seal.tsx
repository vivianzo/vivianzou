/** The character carved into the seal: Zou (邹). */
export const SEAL_GLYPH = '邹'

const SIZE = 60

/** Deterministic jitter, so the seal's chipped edge is the same on every visit. */
function jitter(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x) - 0.5
}

/** A slightly crooked, chipped square, like a worn stone seal. */
function chippedSquare(size: number, inset: number, amount: number, seed: number) {
  const pts: string[] = []
  const a = inset
  const b = size - inset
  const corners = [
    [a, a],
    [b, a],
    [b, b],
    [a, b],
  ]
  const steps = 9
  for (let c = 0; c < 4; c++) {
    const [x0, y0] = corners[c]
    const [x1, y1] = corners[(c + 1) % 4]
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      const j = jitter(seed + c * steps + k) * amount * (k === 0 ? 1.6 : 1) // corners chip more
      // push the point in or out, perpendicular to the edge
      const nx = y1 - y0 === 0 ? 0 : Math.sign(y1 - y0) * -1
      const ny = x1 - x0 === 0 ? 0 : Math.sign(x1 - x0)
      pts.push(`${(x0 + (x1 - x0) * t + nx * j).toFixed(1)},${(y0 + (y1 - y0) * t + ny * j).toFixed(1)}`)
    }
  }
  return `M${pts.join('L')}Z`
}

const OUTER = chippedSquare(SIZE, 0, 2.4, 1)
const INNER = chippedSquare(SIZE, 5, 1.4, 50)

/**
 * A vermilion seal in the old style: a carved stone stamp pressed unevenly,
 * so the edges are chipped and paper shows through where the paste was thin.
 * Drawn at 0,0 and SIZE × SIZE.
 */
export default function Seal() {
  return (
    <g filter="url(#seal-wear)">
      <path d={OUTER} fill="var(--color-seal)" />
      {/* the carved-out border and character show the paper through */}
      <path d={INNER} fill="none" stroke="var(--color-bg-page)" strokeWidth={2.6} />
      <text
        x={SIZE / 2}
        y={SIZE / 2 + 12.5}
        textAnchor="middle"
        fontFamily="'Noto Serif SC', 'Songti SC', serif"
        fontWeight={900}
        fontSize={36}
        fill="var(--color-bg-page)"
      >
        {SEAL_GLYPH}
      </text>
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

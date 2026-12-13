import './KnotClip.css'

/** One loop of the knot, at the top; the others are it turned a quarter at a time. */
const LOOP = 'M13.4 11.2C10.9 7.4 12.6 3.4 16 3.4C19.4 3.4 21.1 7.4 18.6 11.2'

/**
 * A little Chinese knot that clips something to the red thread (the About photos): the Work
 * knots pared down to four loops round a woven middle, with no cord or tassel. Drawn in the
 * thread's colour.
 */
export default function KnotClip({ size = 24 }: { size?: number }) {
  return (
    <svg className="knot-clip" width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden focusable="false">
      <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {[0, 90, 180, 270].map((a) => (
          <path key={a} d={LOOP} transform={a ? `rotate(${a} 16 16)` : undefined} />
        ))}
        <path d="M16 10.2L21.8 16L16 21.8L10.2 16Z" />
        <path d="M13.1 13.1L18.9 18.9M18.9 13.1L13.1 18.9" strokeWidth="1.8" />
      </g>
    </svg>
  )
}

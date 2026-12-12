import { KNOT_ART, type KnotKind } from './knotArt'
import './Knot.css'

export type { KnotKind }

/**
 * A Chinese knot, hung from the red thread (art in knotArt.ts), drawn at `scale` times the
 * board's size (the board hangs them at about 0.6). Stroked in currentColor, so CSS sets the
 * colour; hidden until the thread marks its holder data-hung (see Knot.css).
 */
export default function Knot({ kind, scale }: { kind: KnotKind; scale: number }) {
  const a = KNOT_ART[kind]
  return (
    <svg className="knot" width={a.w * scale} height={a.h * scale} viewBox={`0 0 ${a.w} ${a.h}`} fill="none" aria-hidden focusable="false">
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        {a.strokes.map(([d, w], i) => (
          <path key={i} d={d} strokeWidth={w} />
        ))}
      </g>
      <g fill="currentColor">
        {a.fills.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  )
}

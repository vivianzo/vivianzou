import { useEffect, useRef } from 'react'
import { addLayer, type Mark } from '../../lib/thread'
import './Thread.css'

/**
 * Shows the stretch of the red thread between two marks, over its positioned parent.
 * Put one behind something and another in front of it to weave the ribbon through.
 */
export default function Thread({ from, to }: { from: Mark; to: Mark }) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => (ref.current ? addLayer(ref.current, from, to) : undefined), [from, to])
  return (
    <svg ref={ref} className="thread" aria-hidden>
      <path className="thread__ribbon" />
    </svg>
  )
}

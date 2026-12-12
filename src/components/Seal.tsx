import { useId } from 'react'

/** The blossom seal (from the Figma "Blossom mark"): carved stone with a grainy, slightly uneven print. */
export default function Seal({ size = 48 }: { size?: number }) {
  // unique per instance, so two seals on the page don't share (or lose) the filter
  const filter = 'seal-print-' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <g filter={`url(#${filter})`}>
        <path d="M0 -1.2L5.36 0.56L10.64 0.24L16 0.56L21.36 0.08L26.64 0.96L32 0.8L37.36 0.64L42.64 0.88L47.2 0L47.68 5.36L48.56 10.64L47.2 16L48.72 21.36L47.36 26.64L48.64 32L48.8 37.36L47.12 42.64L48 48.96L42.64 47.6L37.36 48.72L32 48.24L26.64 47.36L21.36 48.56L16 47.92L10.64 47.84L5.36 48H-1.36L-0.88 42.64L-0.4 37.36L0.24 32L-0.88 26.64L-0.24 21.36L0.48 16L-0.88 10.64L0.96 5.36L0 -1.2Z" fill="var(--vermilion)" />
        <path d="M4 3.2L8.48 4L12.88 3.44L17.36 3.76L21.76 4.48L26.24 3.68L30.64 3.52L35.12 3.92H39.52L43.36 4L44 8.48L43.76 12.88L44.4 17.36L43.6 21.76L43.84 26.24L43.76 30.64L43.52 35.12L43.84 39.52L44 44.64L39.52 44L35.12 43.52L30.64 43.76L26.24 43.6L21.76 44.56L17.36 44.4L12.88 43.76L8.48 44.24L4.32 44L4.48 39.52L4.4 35.12L3.84 30.64L4.48 26.24L4.4 21.76L4.56 17.36L3.44 12.88L3.52 8.48L4 3.2Z" stroke="var(--sand-sand)" strokeWidth="2.08" />
        <g fill="var(--sand-sand)">
          <circle cx="22.75" cy="15.13" r="5.92" />
          <circle cx="32.06" cy="20.07" r="5.6" />
          <circle cx="30.22" cy="30.45" r="6.08" />
          <circle cx="19.79" cy="31.91" r="5.44" />
          <circle cx="15.18" cy="22.45" r="5.76" />
          <circle cx="24" cy="24" r="6" />
        </g>
        <g stroke="var(--vermilion)" strokeWidth="0.72">
          <path d="M24 24L23 16.87M24 24L30.47 20.84M24 24L29 29.18M24 24L20.62 30.36M24 24L16.91 22.75" />
        </g>
        <g fill="var(--vermilion)">
          <circle cx="23" cy="16.87" r="0.96" />
          <circle cx="30.47" cy="20.84" r="0.96" />
          <circle cx="29" cy="29.18" r="0.96" />
          <circle cx="20.62" cy="30.36" r="0.96" />
          <circle cx="16.91" cy="22.75" r="0.96" />
          <circle cx="24" cy="24" r="2.4" />
        </g>
      </g>
      <defs>
        {/* speckles of paper showing through the ink, then a slight wobble, as in the design */}
        <filter id={filter} x="-2.56" y="-2.4" width="52.56" height="52.56" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="3" stitchTiles="stitch" seed="0" />
          <feColorMatrix type="luminanceToAlpha" />
          <feComponentTransfer result="specks">
            <feFuncA type="discrete" tableValues="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0" />
          </feComponentTransfer>
          <feComposite in="specks" in2="SourceGraphic" operator="in" result="clipped" />
          <feFlood floodColor="#f5ebe0" />
          <feComposite in2="clipped" operator="in" result="paper" />
          <feMerge result="printed">
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="paper" />
          </feMerge>
          <feTurbulence type="fractalNoise" baseFrequency="0.83" numOctaves="3" seed="0" />
          <feDisplacementMap in="printed" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  )
}
